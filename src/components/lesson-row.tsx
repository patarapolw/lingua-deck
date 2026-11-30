import { Link } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Strings } from '@/constants/strings';
import { BadgeColors, Spacing } from '@/constants/theme';
import { useSchemeName } from '@/hooks/use-theme';
import type { LessonSummary } from '@/lesson/list';

function Badge({ text, color, textColor }: { text: string; color: string; textColor: string }) {
  return (
    <View style={[styles.badge, { backgroundColor: color }]}>
      <ThemedText type="small" style={{ color: textColor }}>
        {text}
      </ThemedText>
    </View>
  );
}

/** One lesson: its title, language and word count, and its Due and New badges. Opens the lesson. */
export function LessonRow({ lesson }: { lesson: LessonSummary }) {
  const badges = BadgeColors[useSchemeName()];
  return (
    <Link href={{ pathname: '/lessons/[id]', params: { id: lesson.id } }} asChild>
      <Pressable
        accessibilityLabel={Strings.lessons.rowLabel(lesson.title, lesson.due, lesson.new)}
        style={({ pressed }) => pressed && styles.pressed}>
        <ThemedView type="backgroundElement" style={styles.row}>
          <View style={styles.text}>
            <ThemedText numberOfLines={2}>{lesson.title}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {Strings.lessons.words(lesson.words)}
            </ThemedText>
          </View>
          <View style={styles.badges}>
            {lesson.due > 0 && (
              <Badge
                text={Strings.lessons.due(lesson.due)}
                color={badges.due}
                textColor={badges.text}
              />
            )}
            {lesson.new > 0 && (
              <Badge
                text={Strings.lessons.new(lesson.new)}
                color={badges.new}
                textColor={badges.text}
              />
            )}
          </View>
        </ThemedView>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: Spacing.three,
  },
  text: { flex: 1, gap: Spacing.half },
  pressed: { opacity: 0.7 },
  badges: { alignItems: 'flex-end', gap: Spacing.one },
  badge: {
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.half,
    borderRadius: Spacing.three,
  },
});
