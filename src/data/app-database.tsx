import { SQLiteProvider, useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import type { ReactNode } from 'react';

import { DatabaseProvider } from './context';
import { migrate } from './schema';

const DATABASE_NAME = 'lingua-deck.db';

async function initDatabase(db: SQLiteDatabase) {
  await db.execAsync("PRAGMA journal_mode = 'wal'");
  await migrate(db);
}

function Provide({ children }: { children: ReactNode }) {
  return <DatabaseProvider db={useSQLiteContext()}>{children}</DatabaseProvider>;
}

/** The app's database, upgraded to the current schema before anything below renders. */
export function AppDatabaseProvider({ children }: { children: ReactNode }) {
  return (
    <SQLiteProvider databaseName={DATABASE_NAME} onInit={initDatabase}>
      <Provide>{children}</Provide>
    </SQLiteProvider>
  );
}
