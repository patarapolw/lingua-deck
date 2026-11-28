/** A card's two sides: the studied language first, or the learner's own language first. */
export type Direction = 'targetToNative' | 'nativeToTarget';

export type Rating = 'again' | 'hard' | 'good' | 'easy';

export const RATINGS: readonly Rating[] = ['again', 'hard', 'good', 'easy'];

/** `new`: never reviewed. `learning`: rated Again and being re-learned. `review`: scheduled. */
export type CardStatus = 'new' | 'learning' | 'review';

/** What the scheduler reads and writes. Times are epoch milliseconds. */
export type Schedule = {
  status: CardStatus;
  intervalDays: number;
  repetitions: number;
  ease: number;
  dueAt: number;
  lastReviewedAt: number | null;
  lastRating: Rating | null;
  lapses: number;
  lastMistakeAt: number | null;
  /** The first review; null while the card is new. Drives the new-card limit. */
  introducedAt: number | null;
};

export type Card = Schedule & {
  id: string;
  wordId: string;
  direction: Direction;
  /** Whether this direction of the word is studied at all. */
  enabled: boolean;
  /** Set aside by the learner (a leech, say), keeping its progress. */
  suspended: boolean;
  frontHint: string;
  backNotes: string;
  mistakesClearedAt: number | null;
};

export const HOUR = 60 * 60 * 1000;
export const DAY = 24 * HOUR;

/** A new card's schedule. */
export function newSchedule(now: number): Schedule {
  return {
    status: 'new',
    intervalDays: 0,
    repetitions: 0,
    ease: 2.5,
    dueAt: now,
    lastReviewedAt: null,
    lastRating: null,
    lapses: 0,
    lastMistakeAt: null,
    introducedAt: null,
  };
}

/** Studied: its direction is enabled and it is not suspended. */
export const isActive = (card: Pick<Card, 'enabled' | 'suspended'>) =>
  card.enabled && !card.suspended;

/** Never reviewed. New cards are not "due": they have their own daily limit. */
export const isNewCard = (card: Card) => isActive(card) && card.status === 'new';

/** Already learned or being learned, and scheduled for `now` or earlier. */
export const isDue = (card: Card, now: number) =>
  isActive(card) && card.status !== 'new' && card.dueAt <= now;

/**
 * Last scheduled less than 24 h after its review (1 h after Again, 12 h after Hard). These are
 * being re-learned within the day, so they are exempt from the rolling 24-hour review limit.
 */
export function isShortInterval(card: Schedule): boolean {
  if (card.status === 'new' || card.lastReviewedAt === null) return false;
  return card.dueAt - card.lastReviewedAt < DAY;
}

/** Whole hours from `from` to `to`, rounded toward zero like Dart's `Duration.inHours`. */
const hoursBetween = (from: number, to: number) => Math.trunc((to - from) / HOUR);

/** Rated Again or being re-learned in the last 48 hours, since the learner last cleared mistakes. */
export function hasRecentMistake(card: Card, now: number): boolean {
  if (!isActive(card)) return false;
  const counts = (time: number) =>
    card.mistakesClearedAt === null || time > card.mistakesClearedAt;
  if (card.lastMistakeAt !== null && counts(card.lastMistakeAt)) {
    if (
      hoursBetween(card.lastMistakeAt, now) <= 48 &&
      (card.lastRating === 'again' || card.status === 'learning')
    ) {
      return true;
    }
  }
  if (card.status === 'learning' && card.lastReviewedAt !== null && counts(card.lastReviewedAt)) {
    if (hoursBetween(card.lastReviewedAt, now) <= 48) return true;
  }
  return false;
}
