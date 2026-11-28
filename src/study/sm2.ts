import { DAY, HOUR, type Rating, type Schedule } from './card';

/*
 * The old app's scheduler (lingua_srs `SrsService`), ported unchanged so due dates match it.
 * It is SM-2 with these changes:
 * - Again comes back in 1 hour, and Hard always in 12 hours. Hard also keeps a hidden interval
 *   in days, which the next review grows from.
 * - Good is 1 day, then 6, then interval × ease, and always at least a day longer after that.
 * - Easy is 4 days, then 10, then interval × ease × 1.3, and always longer than Good (≥ 2 days).
 * - Ease drops 0.2 on Again and 0.15 on Hard (floor 1.3), rises 0.15 on Easy, and Good leaves it.
 * - The interval grows from the scheduled interval, not the time actually elapsed, so a card
 *   reviewed late gets no extra credit.
 */

/** How soon a card rated Again comes back. */
export const AGAIN_DELAY = HOUR;

/** How soon a card rated Hard comes back, whatever its hidden interval. */
export const HARD_DELAY = 12 * HOUR;

const EASE_FLOOR = 1.3;

/** Days until the next review if the card is rated Good now. */
export function goodInterval(card: Schedule): number {
  const repetitions = card.repetitions + 1;
  if (repetitions === 1) return 1;
  if (repetitions === 2) return 6;
  // Past the first two, grow by at least a day, or a 1 day card with a low ease stays at 1 day.
  return Math.max(card.intervalDays + 1, Math.round(card.intervalDays * card.ease));
}

/** Days until the next review if the card is rated Easy now: always longer than Good. */
export function easyInterval(card: Schedule): number {
  const repetitions = card.repetitions + 1;
  const raw =
    repetitions === 1
      ? 4
      : repetitions === 2
        ? 10
        : Math.round(card.intervalDays * card.ease * 1.3);
  return Math.max(Math.max(2, goodInterval(card) + 1), raw);
}

/**
 * The hidden interval in days a Hard review gives. Hard always comes back in [HARD_DELAY]; this
 * is what the next review grows from. It is shorter than Good, except when Good is 1 day.
 */
export function hardInterval(card: Schedule): number {
  const good = goodInterval(card);
  if (good <= 1) return 1;
  return Math.min(Math.max(1, Math.round(card.intervalDays * 1.2)), good - 1);
}

/** The card's schedule after it is rated `rating` at `now`. */
export function review(card: Schedule, rating: Rating, now: number): Schedule {
  const next: Schedule = {
    ...card,
    lastReviewedAt: now,
    lastRating: rating,
    introducedAt: card.status === 'new' ? now : card.introducedAt,
  };
  switch (rating) {
    case 'again':
      return {
        ...next,
        repetitions: 0,
        intervalDays: 0,
        ease: Math.max(EASE_FLOOR, card.ease - 0.2),
        status: 'learning',
        dueAt: now + AGAIN_DELAY,
        lapses: card.lapses + 1,
        lastMistakeAt: now,
      };
    case 'hard':
      return {
        ...next,
        intervalDays: hardInterval(card),
        repetitions: card.repetitions + 1,
        ease: Math.max(EASE_FLOOR, card.ease - 0.15),
        status: 'review',
        dueAt: now + HARD_DELAY,
      };
    case 'good': {
      const days = goodInterval(card);
      return {
        ...next,
        intervalDays: days,
        repetitions: card.repetitions + 1,
        status: 'review',
        dueAt: now + days * DAY,
      };
    }
    case 'easy': {
      const days = easyInterval(card);
      return {
        ...next,
        intervalDays: days,
        repetitions: card.repetitions + 1,
        ease: card.ease + 0.15,
        status: 'review',
        dueAt: now + days * DAY,
      };
    }
  }
}

/** How long until the card comes back if rated `rating` at `now`, without changing it. */
export const previewDelay = (card: Schedule, rating: Rating, now: number) =>
  review(card, rating, now).dueAt - now;

/** A delay as the rating buttons show it: `5m`, `12h`, `3d`, `2mo`, `1.5y`. */
export function formatDelay(ms: number): string {
  const minutes = Math.trunc(ms / 60000);
  if (minutes < 60) return `${Math.max(1, minutes)}m`;
  const hours = Math.trunc(ms / HOUR);
  if (hours < 24) return `${hours}h`;
  const days = Math.trunc(ms / DAY);
  if (days < 30) return `${days}d`;
  if (days < 365) return `${Math.round(days / 30)}mo`;
  return `${(days / 365).toFixed(1)}y`;
}
