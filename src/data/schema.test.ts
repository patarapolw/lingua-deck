import { insertRows } from './database';
import { migrate, SCHEMA_VERSION } from './schema';

import { migratedDatabase, nodeDatabase } from '../../test/support/node-database';

describe('migrate', () => {
  it('creates the schema and records its version', async () => {
    const db = await migratedDatabase();
    const version = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version', []);
    expect(version?.user_version).toBe(SCHEMA_VERSION);

    const tables = await db.getAllAsync<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name",
      [],
    );
    expect(tables.map((t) => t.name)).toEqual(
      expect.arrayContaining([
        'lessons',
        'words',
        'lesson_words',
        'cards',
        'sentences',
        'review_log',
      ]),
    );
  });

  it('does nothing when the schema is current', async () => {
    const db = await migratedDatabase();
    await expect(migrate(db)).resolves.toBeUndefined();
  });

  it('refuses a database from a newer app version', async () => {
    const db = nodeDatabase();
    await db.execAsync(`PRAGMA user_version = ${SCHEMA_VERSION + 1}`);
    await expect(migrate(db)).rejects.toThrow('newer app version');
  });

  it('enforces foreign keys', async () => {
    const db = await migratedDatabase();
    await expect(
      db.runAsync(
        `INSERT INTO lesson_words (lesson_id, word_id, position, text) VALUES (?, ?, ?, ?)`,
        ['no-lesson', 'no-word', 0, 'x'],
      ),
    ).rejects.toThrow(/FOREIGN KEY/);
  });
});

describe('insertRows', () => {
  it('inserts more rows than fit in one statement', async () => {
    const db = await migratedDatabase();
    const rows = Array.from({ length: 1500 }, (_, i) => [`k${i}`, JSON.stringify(i)]);
    await insertRows(db, 'settings', ['key', 'value'], rows);

    const count = await db.getFirstAsync<{ n: number }>('SELECT count(*) AS n FROM settings', []);
    expect(count?.n).toBe(1500);
  });
});
