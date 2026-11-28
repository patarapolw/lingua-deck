/**
 * The part of expo-sqlite's `SQLiteDatabase` the app uses. expo-sqlite's database satisfies it as
 * is; tests run the same SQL on Node's built-in SQLite through test/support/node-database.ts.
 */
export type SqlValue = string | number | null;

export type RunResult = {
  changes: number;
  lastInsertRowId: number;
};

export interface Database {
  /** Runs one or more statements without parameters (schema changes). Never pass user input. */
  execAsync(source: string): Promise<void>;
  runAsync(source: string, params: SqlValue[]): Promise<RunResult>;
  getAllAsync<T>(source: string, params: SqlValue[]): Promise<T[]>;
  getFirstAsync<T>(source: string, params: SqlValue[]): Promise<T | null>;
  /** Runs `task` in a transaction: all of its writes are kept, or none if it throws. */
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}

/** SQLite's limit on `?` parameters in one statement in old builds; newer builds allow more. */
const MAX_PARAMS = 999;

/**
 * Inserts rows with as few statements as possible: one multi-row INSERT per batch that fits
 * under SQLite's parameter limit. Thousands of single-row INSERTs are slow over expo-sqlite's
 * async bridge.
 */
export async function insertRows(
  db: Database,
  table: string,
  columns: readonly string[],
  rows: readonly SqlValue[][],
): Promise<void> {
  const perRow = `(${columns.map(() => '?').join(', ')})`;
  const batchSize = Math.max(1, Math.floor(MAX_PARAMS / columns.length));
  for (let start = 0; start < rows.length; start += batchSize) {
    const batch = rows.slice(start, start + batchSize);
    await db.runAsync(
      `INSERT INTO ${table} (${columns.join(', ')}) VALUES ${batch.map(() => perRow).join(', ')}`,
      batch.flat(),
    );
  }
}
