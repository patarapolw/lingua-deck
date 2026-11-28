import type { Database } from '@/data/database';

import { DAY } from './card';
import { remainingNewCards } from './new-card-quota';

/** Due: seen cards scheduled for now or earlier. New: never reviewed. Only studied cards count. */
export type StudyCounts = { due: number; new: number };

/** Each language's limits, per 24 hours. Null is no limit; 0 allows none. */
export type DailyLimits = { maxReviews: number | null; maxNewCards: number | null };

/** The old app's defaults. */
export const DEFAULT_LIMITS: DailyLimits = { maxReviews: 100, maxNewCards: 10 };

const ACTIVE = 'c.enabled = 1 AND c.suspended = 0';
const COUNTS = `
  coalesce(sum(c.status <> 'new' AND c.due_at <= ?), 0) AS due,
  coalesce(sum(c.status = 'new'), 0) AS new`;

/** Due and new cards per lesson, as the lesson list shows them. Limits are not applied. */
export async function lessonCounts(db: Database, now: number): Promise<Map<string, StudyCounts>> {
  const rows = await db.getAllAsync<StudyCounts & { lessonId: string }>(
    `SELECT lw.lesson_id AS lessonId, ${COUNTS}
       FROM lesson_words lw JOIN cards c ON c.word_id = lw.word_id
      WHERE ${ACTIVE}
      GROUP BY lw.lesson_id`,
    [now],
  );
  return new Map(rows.map(({ lessonId, due, new: fresh }) => [lessonId, { due, new: fresh }]));
}

/** Due and new cards per language, each card once however many lessons have its word. */
export async function languageCounts(db: Database, now: number): Promise<Map<string, StudyCounts>> {
  const rows = await db.getAllAsync<StudyCounts & { language: string }>(
    `SELECT w.language AS language, ${COUNTS}
       FROM cards c JOIN words w ON w.id = c.word_id
      WHERE ${ACTIVE}
      GROUP BY w.language`,
    [now],
  );
  return new Map(rows.map(({ language, due, new: fresh }) => [language, { due, new: fresh }]));
}

/**
 * What is left of `language`'s limits at `now`. Every language has the limits to itself.
 * - Reviews: reviews in the last 24 hours, less first reviews of new cards (which count against
 *   the new-card limit instead).
 * - New cards: see [remainingNewCards]. Derived from the cards' first reviews, so undoing a first
 *   review gives the quota back.
 */
export async function remainingToday(
  db: Database,
  language: string,
  limits: DailyLimits,
  now: number,
): Promise<{ reviews: number; newCards: number }> {
  const since = now - DAY;
  const reviewed = await db.getFirstAsync<{ n: number }>(
    'SELECT count(*) AS n FROM review_log WHERE language = ? AND reviewed_at > ? AND reviewed_at <= ?',
    [language, since, now],
  );
  const starts = await db.getAllAsync<{ at: number }>(
    `SELECT c.introduced_at AS at FROM cards c JOIN words w ON w.id = c.word_id
      WHERE w.language = ? AND c.introduced_at IS NOT NULL`,
    [language],
  );
  const introducedRecently = starts.filter(({ at }) => at > since && at <= now).length;
  const seenReviews = Math.max(0, (reviewed?.n ?? 0) - introducedRecently);

  return {
    reviews:
      limits.maxReviews === null
        ? Number.POSITIVE_INFINITY
        : Math.max(0, limits.maxReviews - seenReviews),
    newCards: remainingNewCards(
      limits.maxNewCards,
      starts.map(({ at }) => at),
      now,
    ),
  };
}
