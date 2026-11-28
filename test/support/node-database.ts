import { DatabaseSync } from 'node:sqlite';

import type { Database, SqlValue } from '@/data/database';
import { migrate } from '@/data/schema';

/**
 * The app's `Database` on Node's built-in SQLite, so tests run the real SQL. Node's SQLite is
 * synchronous; wrapping it in promises matches expo-sqlite's async API.
 */
export function nodeDatabase(path = ':memory:'): Database & { close(): void } {
  const db = new DatabaseSync(path);
  return {
    async execAsync(source) {
      db.exec(source);
    },
    async runAsync(source, params: SqlValue[]) {
      const result = db.prepare(source).run(...params);
      return { changes: Number(result.changes), lastInsertRowId: Number(result.lastInsertRowid) };
    },
    async getAllAsync<T>(source: string, params: SqlValue[]) {
      return db.prepare(source).all(...params) as T[];
    },
    async getFirstAsync<T>(source: string, params: SqlValue[]) {
      return (db.prepare(source).get(...params) as T | undefined) ?? null;
    },
    async withTransactionAsync(task) {
      db.exec('BEGIN');
      try {
        await task();
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
    close() {
      db.close();
    },
  };
}

/** A fresh in-memory database at the current schema. */
export async function migratedDatabase() {
  const db = nodeDatabase();
  await migrate(db);
  return db;
}
