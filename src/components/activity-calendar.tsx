import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Strings } from '@/constants/strings';
import { ActivityColors, Spacing } from '@/constants/theme';
import { useSchemeName } from '@/hooks/use-theme';
import {
  activityLevel,
  activityLevelRange,
  activityScaleTop,
  calendarWeeks,
  monthLabels,
} from '@/study/activity';

const CELL = 14;
const GAP = 3;
const COLUMN = CELL + GAP;
const WEEKDAY_WIDTH = 28;
const LABEL_HEIGHT = 16;

type Props = {
  today: string;
  reviewsByDay: ReadonlyMap<string, number>;
  /** The 24-hour review limit; 0 when there is none. */
  reviewLimit: number;
  totalReviews: number;
  streak: number;
};

/**
 * Reviews per day as a calendar: a column per week, Monday at the top, this week on the right,
 * months named over the week they start in. It shows as many weeks as fit the width, so an
 * unfolded phone shows more history. Below it, what each shade stands for.
 */
export function ActivityCalendar({
  today,
  reviewsByDay,
  reviewLimit,
  totalReviews,
  streak,
}: Props) {
  const shades = ActivityColors[useSchemeName()];
  const [width, setWidth] = useState(0);
  const weekCount = Math.max(1, Math.floor((width - WEEKDAY_WIDTH + GAP) / COLUMN));
  const weeks = width > 0 ? calendarWeeks(today, weekCount) : [];
  const months = monthLabels(weeks, Strings.activity.months);

  const busiest = Math.max(0, ...weeks.flat().map((day) => reviewsByDay.get(day) ?? 0));
  const top = activityScaleTop(reviewLimit, busiest);
  const isLimit = reviewLimit > 0;

  const legend = shades.map((color, level) => {
    if (level === 0) return { color, label: Strings.activity.legendNone };
    const range = activityLevelRange(level, top);
    if (!range) return { color, label: Strings.activity.legendUnused };
    return {
      color,
      label: Strings.activity.legendRange(range[0], range[1], isLimit && level === 4),
    };
  });

  return (
    <View style={styles.container}>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={Strings.activity.calendarLabel(totalReviews, streak)}
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
        <View style={styles.months}>
          {months.map(
            (month, i) =>
              month && (
                <ThemedText
                  key={weeks[i][0]}
                  type="small"
                  themeColor="textSecondary"
                  style={[styles.month, { left: WEEKDAY_WIDTH + i * COLUMN }]}>
                  {month}
                </ThemedText>
              ),
          )}
        </View>
        <View style={styles.body}>
          <View style={styles.weekdays}>
            {Strings.activity.weekdays.map((label, i) => (
              <ThemedText key={i} type="small" themeColor="textSecondary" style={styles.weekday}>
                {label}
              </ThemedText>
            ))}
          </View>
          {weeks.map((week) => (
            <View key={week[0]} style={styles.week}>
              {week.map((day) => (
                <View
                  key={day}
                  style={[
                    styles.cell,
                    {
                      backgroundColor: shades[activityLevel(reviewsByDay.get(day) ?? 0, top)],
                      opacity: day > today ? 0 : 1,
                    },
                  ]}
                />
              ))}
            </View>
          ))}
        </View>
      </View>

      <View style={styles.legend}>
        {legend.map(({ color, label }) => (
          <View key={color} style={styles.legendRow}>
            <View style={[styles.cell, { backgroundColor: color }]} />
            <ThemedText type="small">{label}</ThemedText>
          </View>
        ))}
        {top > 0 && (
          <ThemedText type="small" themeColor="textSecondary">
            {Strings.activity.legendScale(top, isLimit)}
          </ThemedText>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: Spacing.three },
  months: { height: LABEL_HEIGHT, marginBottom: GAP },
  month: { position: 'absolute', top: 0, fontSize: 11, lineHeight: LABEL_HEIGHT },
  body: { flexDirection: 'row', gap: GAP },
  weekdays: { width: WEEKDAY_WIDTH - GAP, gap: GAP },
  weekday: { height: CELL, fontSize: 10, lineHeight: CELL },
  week: { gap: GAP },
  cell: { width: CELL, height: CELL, borderRadius: 3 },
  legend: { gap: Spacing.one },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
});
