import { DAY, HOUR } from './card';

/*
 * How the daily new-card limit refills (lingua_srs `NewCardQuota`, ported unchanged).
 *
 * A plain rolling 24-hour window only refills a full day after a batch, so studying even an hour
 * earlier than the day before leaves part of the batch locked. Instead:
 * - A batch refills 16 hours after it was started: at most the limit can start in any 16 hours.
 * - On average, still at most the limit per 24 hours. An allowance grows by the limit every
 *   24 hours, holds at most [CARRY_OVER_DAYS] + 1 days' worth, and each new card started uses
 *   one. Starting early uses some of the carried-over day; a later or skipped session earns it
 *   back.
 * The allowance never goes below zero: cards started past the limit (two devices at once, say)
 * hold back the next batch but are not paid back over the following days.
 */

/** Every new card started in this span counts against the limit. */
export const REFILL_AFTER = 16 * HOUR;

/** Days of unused limit the allowance can carry over. */
export const CARRY_OVER_DAYS = 1;

/**
 * New cards that can be started at `now` under a limit of `limit` per day, given when new cards
 * were started (`startTimes`, any order). A limit of null means no limit; 0 allows none.
 */
export function remainingNewCards(
  limit: number | null,
  startTimes: Iterable<number>,
  now: number,
): number {
  if (limit === null) return Number.POSITIVE_INFINITY;
  if (limit <= 0) return 0;
  const starts = [...startTimes].filter((t) => t <= now).sort((a, b) => a - b);

  const recent = starts.filter((t) => now - t < REFILL_AFTER).length;
  const windowLeft = limit - recent;

  // The allowance in cards × milliseconds of a day, so it earns exactly `limit` per millisecond
  // and stays an integer.
  const period = DAY;
  const capacity = limit * (CARRY_OVER_DAYS + 1) * period;
  const fullAfter = (CARRY_OVER_DAYS + 1) * period;
  const earned = (from: number, to: number) => limit * Math.min(fullAfter, to - from);

  let allowance = capacity;
  let last = starts.length === 0 ? now : starts[0];
  for (const start of starts) {
    allowance = Math.min(capacity, allowance + earned(last, start));
    allowance = Math.max(0, allowance - period);
    last = start;
  }
  allowance = Math.min(capacity, allowance + earned(last, now));

  return Math.max(0, Math.min(windowLeft, Math.floor(allowance / period)));
}
