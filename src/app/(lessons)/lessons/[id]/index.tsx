import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Link, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet } from 'react-native';

import { LessonLanguageContext } from '@/components/lesson-tags';
import { MarkdownView } from '@/components/markdown-view';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Strings } from '@/constants/strings';
import { MaxContentWidth, ScrollBottomPadding, Spacing } from '@/constants/theme';
import { useQuery } from '@/data/context';
import type { Database } from '@/data/database';
import { useTheme } from '@/hooks/use-theme';
import { loadLessonText } from '@/lesson/reader';

/** One lesson's text, rendered as Markdown, with its title in the header and a button to edit it. */
export default function LessonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const load = useCallback((db: Database) => loadLessonText(db, id), [id]);
  const { data, error } = useQuery(load);
  const color = useTheme().text;
  const options = useMemo(
    () => ({
      title: data?.title ?? '',
      headerRight: data
        ? () => (
            <Link href={{ pathname: '/lessons/[id]/edit', params: { id: data.id } }} asChild>
              <Pressable
                accessibilityLabel={Strings.lessons.edit}
                hitSlop={Spacing.two}
                style={({ pressed }) => [styles.headerButton, pressed && styles.pressed]}>
                <MaterialIcons name="edit" size={22} color={color} />
              </Pressable>
            </Link>
          )
        : undefined,
    }),
    [data, color],
  );

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen options={options} />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        {error && <ThemedText themeColor="textSecondary">{error.message}</ThemedText>}
        {data === null && (
          <ThemedText themeColor="textSecondary">{Strings.lessons.notFound}</ThemedText>
        )}
        {data && data.text.trim() === '' && (
          <ThemedText themeColor="textSecondary">{Strings.lessons.noText}</ThemedText>
        )}
        {data && data.text.trim() !== '' && (
          <LessonLanguageContext value={data.language}>
            <MarkdownView text={data.text} />
          </LessonLanguageContext>
        )}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  headerButton: { padding: Spacing.one },
  pressed: { opacity: 0.6 },
  container: { flex: 1, alignItems: 'center' },
  scroll: { flex: 1, width: '100%', maxWidth: MaxContentWidth },
  content: {
    gap: Spacing.three,
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
    paddingBottom: ScrollBottomPadding,
  },
});
