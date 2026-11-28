import type { Database } from '@/data/database';
import { readLimits } from '@/data/settings';

import { languageCounts, remainingToday, type DailyLimits } from './counts';

/** A local calendar day, `YYYY-MM-DD`, as activity is stored. */
export function localDay(time: number): string {
  const date = new Date(time);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** The local day `days` days after `day` (negative for before), across clock changes. */
export function addDays(day: string, days: number): string {
  const [year, month, date] = day.split('-').map(Number);
  return localDay(new Date(year, month - 1, date + days, 12).getTime());
}

/**
 * Days in a row with at least one review, up to today. While today has no reviews yet, the
 * streak runs up to yesterday, so it doesn't look broken before the day's study.
 */
export function streak(reviewsByDay: ReadonlyMap<string, number>, today: string): number {
  let day = today;
  if ((reviewsByDay.get(day) ?? 0) <= 0) day = addDays(day, -1);
  let count = 0;
  while ((reviewsByDay.get(day) ?? 0) > 0) {
    count++;
    day = addDays(day, -1);
  }
  return count;
}

/**
 * The number of reviews the calendar's darkest shade starts its last quarter at: the 24-hour
 * review limit, so a shade means the same share of a full day from one month to the next, or with
 * no limit (null), or a limit of 0, the busiest day shown. As lingua_srs `activityScaleTop`.
 */
export const activityScaleTop = (limit: number | null, busiest: number) =>
  limit !== null && limit > 0 ? limit : busiest;

/** The calendar's shade for a day, 0 (no reviews) to 4: quarters of `top`. Days past it get 4. */
export function activityLevel(reviews: number, top: number): number {
  if (reviews <= 0 || top <= 0) return 0;
  return Math.min(4, Math.max(1, Math.ceil((reviews * 4) / top)));
}

/**
 * The review counts that get shade `level` (1 to 4) on a scale ending at `top`, as
 * `[lowest, highest]`, or null when no count does (a quiet busiest day skips some shades).
 */
export function activityLevelRange(level: number, top: number): [number, number] | null {
  const lowest = Math.floor(((level - 1) * top) / 4) + 1;
  const highest = Math.floor((level * top) / 4);
  return lowest > highest ? null : [lowest, highest];
}

/**
 * The month label over each calendar week: the month of its Monday, shown on the first week of
 * that month in view and blank on the rest. `months` are the names, January first.
 */
export function monthLabels(
  weeks: readonly (readonly string[])[],
  months: readonly string[],
): string[] {
  return weeks.map((week, i) => {
    const month = Number(week[0].slice(5, 7));
    const previous = i > 0 ? Number(weeks[i - 1][0].slice(5, 7)) : null;
    return month === previous ? '' : months[month - 1];
  });
}

export type ActivitySummary = {
  language: string;
  today: string;
  due: number;
  new: number;
  reviewsLeft: number;
  newCardsLeft: number;
  limits: DailyLimits;
  /** The language's reviews per day, from every device. */
  reviewsByDay: Map<string, number>;
  streak: number;
  totalReviews: number;
};

/** What the Activity tab shows for `language`; null when there is no language yet. */
export async function loadActivity(
  db: Database,
  now: number,
  language: string | null,
): Promise<ActivitySummary | null> {
  if (!language) return null;
  const today = localDay(now);
  const days = await db.getAllAsync<{ day: string; reviews: number }>(
    'SELECT day, sum(reviews) AS reviews FROM activity_days WHERE language = ? GROUP BY day',
    [language],
  );
  const reviewsByDay = new Map(days.map((d) => [d.day, d.reviews]));
  const limits = await readLimits(db, language);
  const counts = (await languageCounts(db, now)).get(language) ?? { due: 0, new: 0 };
  const left = await remainingToday(db, language, limits, now);

  return {
    language,
    today,
    ...counts,
    reviewsLeft: left.reviews,
    newCardsLeft: left.newCards,
    limits,
    reviewsByDay,
    streak: streak(reviewsByDay, today),
    totalReviews: days.reduce((sum, d) => sum + d.reviews, 0),
  };
}

/** The Monday on or before `day`. Weeks in the calendar start on Monday. */
export function weekStart(day: string): string {
  const [year, month, date] = day.split('-').map(Number);
  const weekday = (new Date(year, month - 1, date, 12).getDay() + 6) % 7; // Monday 0
  return addDays(day, -weekday);
}

/** `weeks` columns of 7 days, oldest first, ending with the week of `today`. */
export function calendarWeeks(today: string, weeks: number): string[][] {
  const last = weekStart(today);
  return Array.from({ length: weeks }, (_, i) => {
    const start = addDays(last, (i - weeks + 1) * 7);
    return Array.from({ length: 7 }, (_, d) => addDays(start, d));
  });
}
