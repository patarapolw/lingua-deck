import { Strings } from '@/constants/strings';

import { daysBefore, discussionListDate } from './discussion-dates';

// Local times, so the tests hold in any time zone.
const at = (month: number, day: number, hour = 12, minute = 0, year = 2026) =>
  new Date(year, month - 1, day, hour, minute).getTime();

const NOW = at(11, 30, 0, 10); // Nov 30, 00:10
const when = Strings.discussions.when;

describe('daysBefore', () => {
  it('counts calendar days, not 24-hour periods', () => {
    expect(daysBefore(at(11, 30, 0, 0), NOW)).toBe(0);
    // 20 minutes earlier, but yesterday.
    expect(daysBefore(at(11, 29, 23, 50), NOW)).toBe(1);
    expect(daysBefore(at(11, 29, 0, 0), NOW)).toBe(1);
    expect(daysBefore(at(11, 1), NOW)).toBe(29);
  });

  it('counts across a daylight-saving change in March', () => {
    expect(daysBefore(at(3, 20), at(4, 3))).toBe(14);
  });
});

describe('discussionListDate', () => {
  it('shows the time today', () => {
    const time = at(11, 30, 0, 5);
    expect(discussionListDate(time, NOW)).toBe(when.today(time));
  });

  it('says Yesterday for the day before, even minutes ago', () => {
    expect(discussionListDate(at(11, 29, 23, 50), NOW)).toBe('Yesterday');
  });

  it('says how many days ago, from 2 up to 6', () => {
    expect(discussionListDate(at(11, 28), NOW)).toBe('2 days ago');
    expect(discussionListDate(at(11, 24, 0, 0), NOW)).toBe('6 days ago');
  });

  it('shows the date from 7 days ago, with the year only when it is another year', () => {
    const lastWeek = at(11, 23, 23, 59);
    expect(discussionListDate(lastWeek, NOW)).toBe(when.thisYear(lastWeek));
    const lastYear = at(12, 31, 12, 0, 2025);
    expect(discussionListDate(lastYear, NOW)).toBe(when.otherYear(lastYear));
    expect(when.thisYear(lastWeek)).not.toMatch(/2026/);
    expect(when.otherYear(lastYear)).toMatch(/2025/);
  });

  it('shows a time after today as a time', () => {
    const later = at(12, 2);
    expect(discussionListDate(later, NOW)).toBe(when.today(later));
  });
});
