import { Strings } from '@/constants/strings';

/** Midnight at the start of `time`'s day, in local time. */
const startOfDay = (time: number) => {
  const date = new Date(time);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
};

/**
 * How many local calendar days `time` is before `now`: 0 today, 1 yesterday. Rounded, since a day
 * with a daylight-saving change is 23 or 25 hours long.
 */
export function daysBefore(time: number, now: number): number {
  return Math.round((startOfDay(now) - startOfDay(time)) / 86_400_000);
}

/**
 * A discussion's last time, as the list shows it: the time today, "Yesterday", "n days ago" up to
 * 6 days, then the date, with the year only when it isn't this year. A time after today (a clock
 * that was wrong) shows as a time, like today's.
 */
export function discussionListDate(time: number, now: number): string {
  const when = Strings.discussions.when;
  const days = daysBefore(time, now);
  if (days <= 0) return when.today(time);
  if (days === 1) return when.yesterday;
  if (days <= 6) return when.daysAgo(days);
  return new Date(time).getFullYear() === new Date(now).getFullYear()
    ? when.thisYear(time)
    : when.otherYear(time);
}
