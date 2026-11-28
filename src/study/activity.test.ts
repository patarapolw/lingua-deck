import { activityLevel, addDays, calendarWeeks, localDay, streak, weekStart } from './activity';

describe('days', () => {
  it('formats local days and steps across months and years', () => {
    expect(localDay(new Date(2026, 10, 28, 23, 30).getTime())).toBe('2026-11-28');
    expect(addDays('2026-11-30', 1)).toBe('2026-12-01');
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31');
  });

  it('starts weeks on Monday', () => {
    expect(weekStart('2026-11-28')).toBe('2026-11-23'); // a Saturday
    expect(weekStart('2026-11-23')).toBe('2026-11-23');
  });

  it('lays out the calendar oldest week first, ending this week', () => {
    const weeks = calendarWeeks('2026-11-28', 2);
    expect(weeks.map((w) => [w[0], w[6]])).toEqual([
      ['2026-11-16', '2026-11-22'],
      ['2026-11-23', '2026-11-29'],
    ]);
  });
});

describe('streak', () => {
  const days = new Map([
    ['2026-11-25', 3],
    ['2026-11-26', 1],
    ['2026-11-27', 5],
  ]);

  it('counts back from yesterday while today has no reviews yet', () => {
    expect(streak(days, '2026-11-28')).toBe(3);
  });

  it('includes today once it has reviews', () => {
    expect(streak(new Map([...days, ['2026-11-28', 2]]), '2026-11-28')).toBe(4);
  });

  it('is 0 after a missed day', () => {
    expect(streak(days, '2026-11-29')).toBe(0);
  });
});

describe('activityLevel', () => {
  it('splits the top into four shades', () => {
    expect([0, 1, 25, 26, 50, 75, 76, 100, 150].map((n) => activityLevel(n, 100))).toEqual([
      0, 1, 1, 2, 2, 3, 4, 4, 4,
    ]);
  });
});
