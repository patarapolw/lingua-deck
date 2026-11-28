import { DEFAULT_LIMITS, type DailyLimits } from '@/study/counts';

import type { Database } from './database';

/** A setting's value, or `fallback` when it is missing or not valid JSON. */
export async function readSetting<T>(db: Database, key: string, fallback: T): Promise<T> {
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', [key]);
  if (!row) return fallback;
  try {
    return JSON.parse(row.value) as T;
  } catch {
    return fallback;
  }
}

/** Each language's limits per 24 hours. */
export async function readLimits(db: Database): Promise<DailyLimits> {
  return {
    maxReviews: Number(await readSetting(db, 'maxReviewsPer24h', DEFAULT_LIMITS.maxReviews)),
    maxNewCards: Number(await readSetting(db, 'maxNewCardsPer24h', DEFAULT_LIMITS.maxNewCards)),
  };
}
