import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Strings } from '@/constants/strings';
import { ActivityColors, Spacing } from '@/constants/theme';
import { useSchemeName } from '@/hooks/use-theme';
import { activityLevel, calendarWeeks } from '@/study/activity';

const CELL = 14;
const GAP = 3;

type Props = {
  today: string;
  reviewsByDay: ReadonlyMap<string, number>;
  /** The 24-hour review limit; 0 when there is none. */
  reviewLimit: number;
  totalReviews: number;
  streak: number;
};

/**
 * Reviews per day as a calendar: a column per week, Monday at the top, this week on the right.
 * It shows as many weeks as fit the width, so an unfolded phone shows more history.
 */
export function ActivityCalendar({ today, reviewsByDay, reviewLimit, totalReviews, streak }: Props) {
  const shades = ActivityColors[useSchemeName()];
  const [width, setWidth] = useState(0);
  const weekCount = Math.max(1, Math.floor((width + GAP) / (CELL + GAP)));
  const weeks = width > 0 ? calendarWeeks(today, weekCount) : [];

  const shown = weeks.flat();
  const busiest = Math.max(0, ...shown.map((day) => reviewsByDay.get(day) ?? 0));
  const top = reviewLimit > busiest ? reviewLimit : busiest;

  return (
    <View style={styles.container}>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={Strings.activity.calendarLabel(totalReviews, streak)}
        style={styles.grid}
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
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
      <View style={styles.legend} importantForAccessibility="no-hide-descendants">
        <ThemedText type="small" themeColor="textSecondary">
          {Strings.activity.less}
        </ThemedText>
        {shades.map((color) => (
          <View key={color} style={[styles.cell, { backgroundColor: color }]} />
        ))}
        <ThemedText type="small" themeColor="textSecondary">
          {Strings.activity.more}
        </ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: Spacing.two },
  grid: { flexDirection: 'row', gap: GAP, justifyContent: 'flex-end', minHeight: 7 * (CELL + GAP) },
  week: { gap: GAP },
  cell: { width: CELL, height: CELL, borderRadius: 3 },
  legend: { flexDirection: 'row', alignItems: 'center', gap: GAP, alignSelf: 'flex-end' },
});
