// Ported from lingua_srs test/new_card_quota_test.dart.
import { remainingNewCards } from './new-card-quota';

const START = Date.UTC(2026, 0, 1, 8);
const at = (hours: number) => START + Math.round(hours * 60) * 60 * 1000;
const batch = (hours: number, count: number) => Array.from({ length: count }, () => at(hours));

describe('remainingNewCards', () => {
  it('the full limit is open with no history', () => {
    expect(remainingNewCards(10, [], START)).toBe(10);
  });

  it('each start in the last 16 hours uses one card', () => {
    const starts = batch(0, 4);
    expect(remainingNewCards(10, starts, at(1))).toBe(6);
    expect(remainingNewCards(10, starts, at(15.9))).toBe(6);
  });

  it('a full batch refills 16 hours later, not 24', () => {
    const starts = batch(0, 10);
    expect(remainingNewCards(10, starts, at(15.9))).toBe(0);
    expect(remainingNewCards(10, starts, at(16))).toBe(10);
  });

  it('a daily batch can move earlier without losing cards', () => {
    // Every day at 8:00 for a week, then at 6:00.
    const starts = Array.from({ length: 7 }, (_, day) => batch(day * 24, 10)).flat();
    expect(remainingNewCards(10, starts, at(7 * 24 - 2))).toBe(10);
  });

  it('batches every 16 hours slow down to the limit per day', () => {
    const starts: number[] = [];
    let hours = 0;
    // Full batches 16 hours apart use up the carried-over day...
    for (let i = 0; i < 4; i++) {
      const left = remainingNewCards(10, starts, at(hours));
      expect(left).toBe(10);
      starts.push(...batch(hours, left));
      hours += 16;
    }
    // ...after which a batch 16 hours later is only partly open.
    const left = remainingNewCards(10, starts, at(hours));
    expect(left).toBeGreaterThanOrEqual(1);
    expect(left).toBeLessThanOrEqual(9);
  });

  it('over many days the average stays at the limit', () => {
    // Whoever studies every 16 hours, taking every card offered, starts no more than the limit
    // per 24 hours, plus the full allowance (two days' worth) they began with.
    const starts: number[] = [];
    const days = 30;
    for (let hours = 0; hours < days * 24; hours += 16) {
      starts.push(...batch(hours, remainingNewCards(10, starts, at(hours))));
    }
    expect(starts.length).toBeLessThanOrEqual(10 * (days + 2));
    expect(starts.length).toBeGreaterThanOrEqual(10 * (days - 1));
  });

  it('a day off lets the next two batches come 16 hours apart', () => {
    // Nothing on day 2; day 3 at 8:00 and then 16 hours later.
    const starts = [...batch(0, 10), ...batch(48, 10)];
    expect(remainingNewCards(10, starts, at(48 + 16))).toBe(10);
  });

  it('cards started past the limit are not paid back for days', () => {
    const starts = batch(0, 50);
    expect(remainingNewCards(10, starts, at(15))).toBe(0);
    expect(remainingNewCards(10, starts, at(24))).toBe(10);
  });

  it('starts in the future are ignored, and old ones run out', () => {
    const starts = [...batch(-24 * 30, 10), at(5)];
    expect(remainingNewCards(10, starts, START)).toBe(10);
  });

  it('no limit (null) allows any number, and a limit of 0 none', () => {
    expect(remainingNewCards(null, batch(0, 50), at(1))).toBe(Number.POSITIVE_INFINITY);
    expect(remainingNewCards(0, [], START)).toBe(0);
  });
});
