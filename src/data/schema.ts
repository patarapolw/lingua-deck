import type { Database } from './database';
import v1 from './migrations/v1.sql';
import v2 from './migrations/v2.sql';
import v3 from './migrations/v3.sql';

/*
 * The app's tables, one migration per schema version, in src/data/migrations/. Times are
 * milliseconds since the epoch (UTC); calendar days are local `YYYY-MM-DD` strings, as the old app
 * grouped them. Languages are BCP 47 language subtags ('und' when unknown). JSON columns hold small
 * nested values that are never filtered on.
 */

/** Each entry upgrades the schema by one version. Never edit one that has shipped; add another. */
export const MIGRATIONS: readonly string[] = [v1, v2, v3];

export const SCHEMA_VERSION = MIGRATIONS.length;

/**
 * Brings the database up to [SCHEMA_VERSION], as in the expo-sqlite docs: the version is kept in
 * `PRAGMA user_version`, and each step runs in a transaction.
 */
export async function migrate(db: Database): Promise<void> {
  await db.execAsync('PRAGMA foreign_keys = ON');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version', []);
  let version = row?.user_version ?? 0;
  if (version > SCHEMA_VERSION) {
    throw new Error(`The database is from a newer app version (schema ${version}).`);
  }
  while (version < SCHEMA_VERSION) {
    const step = MIGRATIONS[version];
    const next = version + 1;
    await db.withTransactionAsync(async () => {
      await db.execAsync(step);
      await db.execAsync(`PRAGMA user_version = ${next}`);
    });
    version = next;
  }
}
