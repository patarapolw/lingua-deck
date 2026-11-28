import type { Database } from '@/data/database';

import { convertLegacy, type ConversionReport } from './legacy/convert';
import { readLegacyBackup } from './legacy/read';
import { replaceAppData } from './write';

export type RestoreSummary = {
  lessons: number;
  words: number;
  cards: number;
  sentences: number;
  discussions: number;
  activityDays: number;
  report: ConversionReport;
};

/** Replaces everything in the app with a lingua_srs backup file's contents. */
export async function restoreLegacyBackup(
  db: Database,
  json: string,
  now: number,
): Promise<RestoreSummary> {
  const { data, report } = convertLegacy(readLegacyBackup(json), now);
  await replaceAppData(db, data);
  return {
    lessons: data.lessons.length,
    words: data.words.length,
    cards: data.cards.length,
    sentences: data.sentences.length,
    discussions: data.discussions.length,
    activityDays: new Set(data.activityDays.map((a) => a.day)).size,
    report,
  };
}

/** Whether the app has any lessons yet, so a restore would replace something. */
export async function hasData(db: Database): Promise<boolean> {
  return (await db.getFirstAsync<{ n: number }>('SELECT count(*) AS n FROM lessons', []))!.n > 0;
}
