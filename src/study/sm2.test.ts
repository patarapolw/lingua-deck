// Ported from lingua_srs test/srs_intervals_test.dart. The UI status-label case waits for the
// study screen.
import { DAY, newSchedule, type Rating, type Schedule } from './card';
import { formatDelay, HARD_DELAY, previewDelay, review } from './sm2';

const NOW = Date.UTC(2026, 0, 1, 8);

function cardWith({
  interval = 0,
  repetitions = 0,
  ease = 2.5,
  status = 'review',
}: {
  interval?: number;
  repetitions?: number;
  ease?: number;
  status?: Schedule['status'];
} = {}): Schedule {
  return { ...newSchedule(NOW), intervalDays: interval, repetitions, ease, status };
}

/** The interval in days `rating` gives the card. */
const daysFor = (card: Schedule, rating: Rating) => review(card, rating, NOW).intervalDays;

const REPETITIONS = [0, 1, 2, 3, 4, 5, 6, 7];
const INTERVALS = [0, 1, 2, 3, 6, 15, 40, 200];

describe('Good vs Easy', () => {
  it('Easy is longer than Good after repeated Hard (interval 0)', () => {
    // Hard used to leave interval 0 with repetitions growing, which made Good and Easy both round
    // to the 1 day minimum.
    const card = cardWith({ interval: 0, repetitions: 3 });
    const good = daysFor(card, 'good');
    const easy = daysFor(card, 'easy');

    expect(good).toBe(1);
    expect(easy).toBeGreaterThan(good);
    expect(easy).toBeGreaterThanOrEqual(2);
  });

  it('Easy is longer than Good when both round to 3 days', () => {
    // 1 * 2.5 = 2.5 -> 3 and 1 * 2.5 * 1.3 = 3.25 -> 3.
    const card = cardWith({ interval: 1, repetitions: 2 });

    expect(daysFor(card, 'good')).toBe(3);
    expect(daysFor(card, 'easy')).toBe(4);
  });

  it('Easy is at worst 2 days and beats Good for any history', () => {
    for (const repetitions of REPETITIONS) {
      for (const interval of INTERVALS) {
        for (const ease of [1.3, 1.8, 2.5, 3.1]) {
          const card = cardWith({ interval, repetitions, ease });
          const good = daysFor(card, 'good');
          const easy = daysFor(card, 'easy');

          expect(good).toBeGreaterThanOrEqual(1);
          expect(easy).toBeGreaterThanOrEqual(2);
          expect(easy).toBeGreaterThan(good);
        }
      }
    }
  });

  it('the due date follows the interval', () => {
    const after = review(cardWith({ interval: 0, repetitions: 3 }), 'easy', NOW);

    expect(after.dueAt - (after.lastReviewedAt ?? 0)).toBe(after.intervalDays * DAY);
  });

  it('first reviews are unchanged: Good 1 d, Easy 4 d', () => {
    expect(review(newSchedule(NOW), 'good', NOW).intervalDays).toBe(1);
    expect(review(newSchedule(NOW), 'easy', NOW).intervalDays).toBe(4);
  });
});

describe('Good growth', () => {
  it('Good always leaves a 1 day card, even at the ease floor', () => {
    let card = cardWith({ interval: 1, repetitions: 5, ease: 1.3 });
    const intervals: number[] = [];
    for (let i = 0; i < 6; i++) {
      card = review(card, 'good', NOW);
      intervals.push(card.intervalDays);
    }

    expect(intervals[0]).toBe(2);
    expect(intervals).toEqual([...intervals].sort((a, b) => a - b));
    expect(new Set(intervals).size).toBe(intervals.length);
    expect(intervals[intervals.length - 1]).toBeGreaterThan(5);
  });

  it('Good is longer than the current interval after 2 repetitions', () => {
    for (const repetitions of REPETITIONS.slice(2)) {
      for (const interval of INTERVALS) {
        for (const ease of [1.3, 1.5, 2.5, 3.1]) {
          expect(daysFor(cardWith({ interval, repetitions, ease }), 'good')).toBeGreaterThan(
            interval,
          );
        }
      }
    }
  });

  it('mature intervals still follow interval * ease', () => {
    expect(daysFor(cardWith({ interval: 20, repetitions: 5, ease: 2.5 }), 'good')).toBe(50);
  });
});

describe('Hard', () => {
  it('is always shown as 12 h', () => {
    for (const interval of [0, 1, 6, 15, 90]) {
      const shown = previewDelay(cardWith({ interval, repetitions: 3 }), 'hard', NOW);

      expect(shown).toBe(HARD_DELAY);
      expect(formatDelay(shown)).toBe('12h');
    }
  });

  it('also comes back in 12 h on a mature card', () => {
    const after = review(cardWith({ interval: 30, repetitions: 5 }), 'hard', NOW);

    expect(after.dueAt - NOW).toBe(HARD_DELAY);
    expect(after.status).toBe('review');
  });

  it('keeps a hidden interval shorter than Good', () => {
    for (const repetitions of REPETITIONS) {
      for (const interval of INTERVALS) {
        const card = cardWith({ interval, repetitions });
        const good = daysFor(card, 'good');
        const hard = daysFor(card, 'hard');

        expect(hard).toBeGreaterThanOrEqual(1);
        if (good > 1) expect(hard).toBeLessThan(good);
        else expect(hard).toBe(1);
      }
    }
  });

  it('hidden interval grows by 1.2x on a mature card', () => {
    const after = review(cardWith({ interval: 6, repetitions: 2 }), 'hard', NOW);

    expect(after.intervalDays).toBe(7); // (6 * 1.2).round(), below Good's 15
    expect(after.repetitions).toBe(3);
    expect(after.ease).toBeCloseTo(2.35, 9);
  });

  it('a new card rated Hard has a hidden interval of 1 day', () => {
    const after = review(newSchedule(NOW), 'hard', NOW);

    expect(after.intervalDays).toBe(1);
    expect(after.dueAt - NOW).toBe(HARD_DELAY);
  });

  it('the next Good builds on the hidden interval', () => {
    const hard = review(cardWith({ interval: 10, repetitions: 4 }), 'hard', NOW);
    const good = review(hard, 'good', NOW);

    expect(good.intervalDays).toBe(Math.round(hard.intervalDays * hard.ease));
  });

  it('previewing leaves the card untouched', () => {
    const card = cardWith({ interval: 10, repetitions: 4 });
    const before = { ...card };

    previewDelay(card, 'hard', NOW);

    expect(card).toEqual(before);
  });
});

describe('Again', () => {
  it('comes back in an hour as a lapse, and lowers the ease', () => {
    const after = review(cardWith({ interval: 20, repetitions: 5 }), 'again', NOW);

    expect(after.dueAt - NOW).toBe(60 * 60 * 1000);
    expect(after).toMatchObject({ status: 'learning', intervalDays: 0, repetitions: 0, lapses: 1 });
    expect(after.ease).toBeCloseTo(2.3, 9);
    expect(after.lastMistakeAt).toBe(NOW);
  });

  it('never takes the ease below 1.3', () => {
    expect(review(cardWith({ ease: 1.35 }), 'again', NOW).ease).toBe(1.3);
  });
});

describe('introducedAt', () => {
  it('is set by the first review only', () => {
    const first = review(newSchedule(NOW), 'good', NOW);
    const second = review(first, 'good', NOW + DAY);

    expect(first.introducedAt).toBe(NOW);
    expect(second.introducedAt).toBe(NOW);
  });
});

describe('formatDelay', () => {
  it.each([
    [30 * 1000, '1m'],
    [59 * 60 * 1000, '59m'],
    [12 * 60 * 60 * 1000, '12h'],
    [3 * DAY, '3d'],
    [60 * DAY, '2mo'],
    [550 * DAY, '1.5y'],
  ])('%d ms is %s', (ms, text) => {
    expect(formatDelay(ms)).toBe(text);
  });
});
