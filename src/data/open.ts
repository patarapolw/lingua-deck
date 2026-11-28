import { openDatabaseAsync } from 'expo-sqlite';

import type { Database } from './database';
import { migrate } from './schema';

const DATABASE_NAME = 'lingua-deck.db';

/** Opens the app's database, upgraded to the current schema. */
export async function openAppDatabase(): Promise<Database> {
  const db = await openDatabaseAsync(DATABASE_NAME);
  await db.execAsync("PRAGMA journal_mode = 'wal'");
  await migrate(db);
  return db;
}
