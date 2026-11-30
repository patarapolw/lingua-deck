import { backupKind, readBackup } from './format';
import { readAppData } from './read';
import { backupFileName, createBackup, restoreBackup } from './restore';

import { legacyBackupJson } from '../../test/fixtures/legacy';
import { migratedDatabase } from '../../test/support/node-database';

const NOW = Date.parse('2026-11-28T12:00:00.000Z');

/** A database holding the fixture's data, restored from the old app's backup. */
async function restored() {
  const db = await migratedDatabase();
  await restoreBackup(db, legacyBackupJson(), NOW);
  return db;
}

describe('backup and restore', () => {
  it('gives back exactly what was backed up', async () => {
    const original = await restored();
    const backup = await createBackup(original, NOW);

    const copy = await migratedDatabase();
    const summary = await restoreBackup(copy, backup, NOW);

    expect(await readAppData(copy)).toEqual(await readAppData(original));
    // And a second backup is the same file.
    expect(await createBackup(copy, NOW)).toBe(backup);
    expect(summary).toMatchObject({ lessons: 3, words: 4, cards: 8, discussions: 2 });
    expect(summary.report).toEqual({ skipped: {}, notes: [] });
  });

  it('keeps progress, settings and activity', async () => {
    const data = readBackup(await createBackup(await restored(), NOW));

    expect(data.cards.find((c) => c.id === 'c-bap-1')).toMatchObject({
      status: 'review',
      intervalDays: 6,
      ease: 2.36,
    });
    expect(data.languageSettings.ko).toMatchObject({ maxReviewsPer24h: 100 });
    expect(data.settings.activeLanguage).toBe('ko');
    expect(data.activityDays.length).toBeGreaterThan(0);
    expect(data.discussions.flatMap((d) => d.messages)).toHaveLength(5);
  });

  it('tells the two kinds of backup apart, and refuses anything else', async () => {
    expect(backupKind(await createBackup(await restored(), NOW))).toBe('lingua-deck');
    expect(backupKind(legacyBackupJson())).toBe('lingua_srs');
    expect(backupKind('{"hello": 1}')).toBeNull();

    await expect(restoreBackup(await migratedDatabase(), '{"hello": 1}', NOW)).rejects.toThrow(
      'neither a Lingua Deck backup nor a lingua_srs backup',
    );
  });

  it('restores the old spoiler spans of an earlier backup as <Spoiler> tags', async () => {
    const db = await restored();
    await db.runAsync(
      `UPDATE lesson_texts SET text = '- 밥 = <span class="md spoiler">rice</span>'`,
      [],
    );
    const backup = await createBackup(db, NOW);

    const copy = await migratedDatabase();
    await restoreBackup(copy, backup, NOW);
    expect((await readAppData(copy)).lessonTexts).toEqual([
      { lessonId: 'lesson-ko', text: '- 밥 = <Spoiler>rice</Spoiler>' },
    ]);
  });

  it('refuses a backup from a newer app version', () => {
    const newer = JSON.stringify({ format: 'lingua-deck-backup', version: 99, data: {} });
    expect(() => readBackup(newer)).toThrow('newer version of the app');
  });

  it('names the file by local date', () => {
    expect(backupFileName(new Date(2026, 10, 28, 23, 59).getTime())).toBe(
      'lingua-deck-backup-2026-11-28.json',
    );
  });
});
