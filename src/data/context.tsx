import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { AppState } from 'react-native';

import type { Database } from './database';
import { readSetting, writeSetting } from './settings';

/*
 * How screens reach the database and the language they show. The app provides expo-sqlite's
 * database (app-database.tsx); tests provide Node's SQLite with the same schema. Nothing here
 * imports expo-sqlite, so screens can be tested without it.
 */

type DataContext = {
  db: Database;
  /** Bumped by [useDataChanged]: everything loaded with [useQuery] loads again. */
  version: number;
  changed: () => void;
  /** Languages with lessons, in lesson order. */
  languages: string[];
  /** The language every tab shows: one at a time. Null while there are no lessons. */
  language: string | null;
  setLanguage: (language: string) => void;
  /** False until the languages have been read. */
  ready: boolean;
};

const Context = createContext<DataContext | null>(null);

const ACTIVE_LANGUAGE = 'activeLanguage';

async function loadLanguages(db: Database): Promise<{ languages: string[]; saved: string | null }> {
  const rows = await db.getAllAsync<{ language: string }>(
    'SELECT language FROM lessons GROUP BY language ORDER BY min(position)',
    [],
  );
  return {
    languages: rows.map((r) => r.language),
    saved: await readSetting<string | null>(db, ACTIVE_LANGUAGE, null),
  };
}

export function DatabaseProvider({ db, children }: { db: Database; children: ReactNode }) {
  const [version, setVersion] = useState(0);
  const [languages, setLanguages] = useState<string[]>([]);
  const [chosen, setChosen] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const changed = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    let current = true;
    loadLanguages(db).then(({ languages: found, saved }) => {
      if (!current) return;
      setLanguages(found);
      setChosen((previous) => previous ?? saved);
      setReady(true);
    });
    return () => {
      current = false;
    };
  }, [db, version]);

  const setLanguage = useCallback(
    (language: string) => {
      setChosen(language);
      void writeSetting(db, ACTIVE_LANGUAGE, language);
    },
    [db],
  );

  // A saved language with no lessons any more falls back to the first one.
  const language = chosen && languages.includes(chosen) ? chosen : (languages[0] ?? null);
  const value = useMemo(
    () => ({ db, version, changed, languages, language, setLanguage, ready }),
    [db, version, changed, languages, language, setLanguage, ready],
  );
  return <Context value={value}>{children}</Context>;
}

function useDataContext(): DataContext {
  const context = use(Context);
  if (!context) throw new Error('useDatabase needs a DatabaseProvider above it.');
  return context;
}

export const useDatabase = () => useDataContext().db;

/** Call the returned function after writing, so screens show the new data. */
export const useDataChanged = () => useDataContext().changed;

/** The language every tab shows, the languages there are, and how to pick one. */
export function useLanguage() {
  const { language, languages, setLanguage } = useDataContext();
  return { language, languages, setLanguage };
}

export type QueryState<T> = { data: T | undefined; error: Error | undefined };

/**
 * Loads `load(db, now, language)` for the language shown, and loads it again whenever data or
 * the language changes, or the app comes back to the foreground (due counts move with the
 * clock). Pass a function defined outside the component, so it doesn't change on every render.
 */
export function useQuery<T>(
  load: (db: Database, now: number, language: string | null) => Promise<T>,
): QueryState<T> {
  const { db, version, language, ready } = useDataContext();
  const [state, setState] = useState<QueryState<T>>({ data: undefined, error: undefined });
  const [foreground, setForeground] = useState(0);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (status) => {
      if (status === 'active') setForeground((n) => n + 1);
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!ready) return;
    let current = true;
    load(db, Date.now(), language).then(
      (data) => current && setState({ data, error: undefined }),
      (error: unknown) =>
        current &&
        setState((previous) => ({
          data: previous.data,
          error: error instanceof Error ? error : new Error(String(error)),
        })),
    );
    return () => {
      current = false;
    };
  }, [db, load, version, foreground, language, ready]);

  return state;
}
