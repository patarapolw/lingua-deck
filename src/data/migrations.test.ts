import { insertRows } from './database';
import { migrate, MIGRATIONS } from './schema';

import { nodeDatabase } from '../../test/support/node-database';

/** A database at schema `version`, as an older app version left it. */
async function databaseAt(version: number) {
  const db = nodeDatabase();
  await db.execAsync('PRAGMA foreign_keys = ON');
  for (const step of MIGRATIONS.slice(0, version)) await db.execAsync(step);
  await db.execAsync(`PRAGMA user_version = ${version}`);
  return db;
}

describe('v1 → v2: per-language settings', () => {
  it('gives every language the old global values, and splits suggested questions', async () => {
    const db = await databaseAt(1);
    await insertRows(
      db,
      'lessons',
      ['id', 'title', 'language', 'native_language', 'position'],
      [
        ['a', 'A', 'ko', 'en', 0],
        ['b', 'B', 'zh', 'en', 1],
        ['c', 'C', 'zh', 'en', 2],
      ],
    );
    const questions = {
      'ko:word:etymology': { language: 'ko', template: 'Etymology?', uses: 2 },
      'zh-cn:word:tones': { language: 'zh-cn', template: 'Tones?', uses: 1 },
    };
    await insertRows(
      db,
      'settings',
      ['key', 'value'],
      [
        ['maxReviewsPer24h', '100'],
        ['maxNewCardsPer24h', '10'],
        ['aiInstructions', JSON.stringify('Answer briefly.')],
        ['aiTypedQuestions', JSON.stringify(questions)],
        ['activeLanguage', JSON.stringify('ko')],
      ],
    );

    await migrate(db);

    const rows = await db.getAllAsync<{ language: string; key: string; value: string }>(
      'SELECT language, key, value FROM language_settings ORDER BY language, key',
      [],
    );
    expect(rows.map((r) => [r.language, r.key, JSON.parse(r.value)])).toEqual([
      ['ko', 'aiInstructions', 'Answer briefly.'],
      ['ko', 'aiTypedQuestions', { 'ko:word:etymology': questions['ko:word:etymology'] }],
      ['ko', 'maxNewCardsPer24h', 10],
      ['ko', 'maxReviewsPer24h', 100],
      ['zh', 'aiInstructions', 'Answer briefly.'],
      ['zh', 'aiTypedQuestions', { 'zh-cn:word:tones': questions['zh-cn:word:tones'] }],
      ['zh', 'maxNewCardsPer24h', 10],
      ['zh', 'maxReviewsPer24h', 100],
    ]);
    // Global settings stay; the moved ones are gone.
    const left = await db.getAllAsync<{ key: string }>('SELECT key FROM settings ORDER BY key', []);
    expect(left.map((r) => r.key)).toEqual(['activeLanguage']);
  });

  it('v2 → v3: turns the old 0, "no limit", into null', async () => {
    const db = await databaseAt(2);
    await insertRows(
      db,
      'language_settings',
      ['language', 'key', 'value'],
      [
        ['ko', 'maxReviewsPer24h', '0'],
        ['ko', 'maxNewCardsPer24h', '10'],
        ['ko', 'aiInstructions', JSON.stringify('0')],
      ],
    );

    await migrate(db);

    const rows = await db.getAllAsync<{ key: string; value: string }>(
      'SELECT key, value FROM language_settings ORDER BY key',
      [],
    );
    expect(rows).toEqual([
      { key: 'aiInstructions', value: '"0"' },
      { key: 'maxNewCardsPer24h', value: '10' },
      { key: 'maxReviewsPer24h', value: 'null' },
    ]);
  });

  it('works on an empty database', async () => {
    const db = await databaseAt(1);
    await expect(migrate(db)).resolves.toBeUndefined();
  });
});
