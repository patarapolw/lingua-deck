import type { Database } from '@/data/database';

import type { AppData } from './app-data';
import { backupKind, readBackup, writeBackup } from './format';
import { convertLegacy, type ConversionReport } from './legacy/convert';
import { readLegacyBackup } from './legacy/read';
import { readAppData } from './read';
import { replaceAppData } from './write';

export type RestoreSummary = {
  lessons: number;
  words: number;
  cards: number;
  sentences: number;
  discussions: number;
  activityDays: number;
  /** What the conversion found, for a lingua_srs backup; empty for the app's own. */
  report: Pick<ConversionReport, 'skipped' | 'notes'>;
};

const summarize = (data: AppData, report: RestoreSummary['report']): RestoreSummary => ({
  lessons: data.lessons.length,
  words: data.words.length,
  cards: data.cards.length,
  sentences: data.sentences.length,
  discussions: data.discussions.length,
  activityDays: new Set(data.activityDays.map((a) => a.day)).size,
  report,
});

/**
 * Replaces everything in the app with a backup file's contents: the app's own backup, or one
 * from lingua_srs, which is converted first.
 */
export async function restoreBackup(
  db: Database,
  json: string,
  now: number,
): Promise<RestoreSummary> {
  switch (backupKind(json)) {
    case 'lingua-deck': {
      const data = readBackup(json);
      await replaceAppData(db, data);
      return summarize(data, { skipped: {}, notes: [] });
    }
    case 'lingua_srs': {
      const { data, report } = convertLegacy(readLegacyBackup(json), now);
      await replaceAppData(db, data);
      return summarize(data, report);
    }
    default:
      throw new Error('This is neither a Lingua Deck backup nor a lingua_srs backup.');
  }
}

/** Everything in the app as a backup file's text. */
export async function createBackup(db: Database, now: number): Promise<string> {
  return writeBackup(await readAppData(db), now);
}

/** The backup file's name for `now`: lingua-deck-backup-2026-11-28.json. */
export function backupFileName(now: number): string {
  const date = new Date(now);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `lingua-deck-backup-${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}.json`;
}

/** Whether the app has any lessons yet, so a restore would replace something. */
export async function hasData(db: Database): Promise<boolean> {
  return (await db.getFirstAsync<{ n: number }>('SELECT count(*) AS n FROM lessons', []))!.n > 0;
}
