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
 * The calendar's shade for a day, 0 (no reviews) to 4. Shades split `top` reviews into four:
 * `top` is the 24-hour review limit, or the busiest day when that is higher or there is no limit,
 * so a shade means the same share of a full day from one month to the next.
 */
export function activityLevel(reviews: number, top: number): number {
  if (reviews <= 0 || top <= 0) return 0;
  return Math.min(4, Math.max(1, Math.ceil((reviews * 4) / top)));
}

export type LanguageToday = {
  language: string;
  due: number;
  new: number;
  reviewsLeft: number;
  newCardsLeft: number;
};

export type ActivitySummary = {
  today: string;
  /** Reviews per day, every language and device. */
  reviewsByDay: Map<string, number>;
  languages: LanguageToday[];
  limits: DailyLimits;
  streak: number;
  totalReviews: number;
};

/** What the Activity tab shows. */
export async function loadActivity(db: Database, now: number): Promise<ActivitySummary> {
  const today = localDay(now);
  const days = await db.getAllAsync<{ day: string; reviews: number }>(
    'SELECT day, sum(reviews) AS reviews FROM activity_days GROUP BY day',
    [],
  );
  const reviewsByDay = new Map(days.map((d) => [d.day, d.reviews]));
  const limits = await readLimits(db);

  const languages: LanguageToday[] = [];
  for (const [language, counts] of await languageCounts(db, now)) {
    const left = await remainingToday(db, language, limits, now);
    languages.push({
      language,
      ...counts,
      reviewsLeft: left.reviews,
      newCardsLeft: left.newCards,
    });
  }
  languages.sort((a, b) => b.due - a.due || a.language.localeCompare(b.language));

  return {
    today,
    reviewsByDay,
    languages,
    limits,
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
