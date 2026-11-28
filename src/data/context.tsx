import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import type { Database } from './database';

/*
 * How screens reach the database. The app provides expo-sqlite's database (app-database.tsx);
 * tests provide Node's SQLite with the same schema. Nothing here imports expo-sqlite, so screens
 * can be tested without it.
 */

type DataContext = {
  db: Database;
  /** Bumped by [useDataChanged]: everything loaded with [useQuery] loads again. */
  version: number;
  changed: () => void;
};

const Context = createContext<DataContext | null>(null);

export function DatabaseProvider({ db, children }: { db: Database; children: ReactNode }) {
  const [version, setVersion] = useState(0);
  const changed = useCallback(() => setVersion((v) => v + 1), []);
  const value = useMemo(() => ({ db, version, changed }), [db, version, changed]);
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

export type QueryState<T> = { data: T | undefined; error: Error | undefined };

/**
 * Loads `load(db, now)` and loads it again whenever data changes or the app comes back to the
 * foreground (due counts move with the clock). Pass a function defined outside the component,
 * so it doesn't change on every render.
 */
export function useQuery<T>(load: (db: Database, now: number) => Promise<T>): QueryState<T> {
  const { db, version } = useDataContext();
  const [state, setState] = useState<QueryState<T>>({ data: undefined, error: undefined });
  const [foreground, setForeground] = useState(0);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (status) => {
      if (status === 'active') setForeground((n) => n + 1);
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    let current = true;
    load(db, Date.now()).then(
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
  }, [db, load, version, foreground]);

  return state;
}
