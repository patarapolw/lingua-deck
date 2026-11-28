import { FlatList, StyleSheet, View } from 'react-native';

import { LessonRow } from '@/components/lesson-row';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Strings } from '@/constants/strings';
import { ScrollBottomPadding, Spacing } from '@/constants/theme';
import { useQuery } from '@/data/context';
import { loadLessonList, type LessonListItem, type LessonSummary } from '@/lesson/list';

type Row =
  | { key: string; heading: string }
  | { key: string; lesson: LessonSummary; afterFolder: boolean };

/**
 * Folders become headings over their lessons. A lesson outside any folder that comes right after a
 * folder's lessons gets the same gap above it as a heading, so it doesn't look like part of them.
 */
function rows(items: LessonListItem[]): Row[] {
  return items.flatMap((item, i): Row[] =>
    item.kind === 'lesson'
      ? [{ key: item.lesson.id, lesson: item.lesson, afterFolder: items[i - 1]?.kind === 'folder' }]
      : [
          { key: `folder:${item.title}`, heading: item.title },
          ...item.lessons.map((lesson) => ({ key: lesson.id, lesson, afterFolder: false })),
        ],
  );
}

export default function LessonsScreen() {
  const { data, error } = useQuery(loadLessonList);
  const list = data ? rows(data) : [];

  return (
    <Screen title={Strings.lessons.title}>
      {error && <ThemedText themeColor="textSecondary">{error.message}</ThemedText>}
      {data && list.length === 0 && (
        <ThemedText themeColor="textSecondary">{Strings.lessons.empty}</ThemedText>
      )}
      <FlatList
        style={styles.list}
        contentContainerStyle={styles.content}
        data={list}
        keyExtractor={(row) => row.key}
        renderItem={({ item }) =>
          'heading' in item ? (
            <ThemedText type="smallBold" accessibilityRole="header" style={styles.heading}>
              {item.heading}
            </ThemedText>
          ) : (
            <View style={item.afterFolder && styles.afterFolder}>
              <LessonRow lesson={item.lesson} />
            </View>
          )
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { flex: 1 },
  content: { gap: Spacing.two, paddingBottom: ScrollBottomPadding },
  heading: { marginTop: Spacing.three },
  afterFolder: { marginTop: Spacing.three },
});
