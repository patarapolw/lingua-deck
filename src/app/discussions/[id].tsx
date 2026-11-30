import { Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { FlatList, StyleSheet } from 'react-native';

import { loadDiscussion, type DiscussionMessage } from '@/ai/discussions';
import { DiscussionMessageView } from '@/components/discussion-message';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Strings } from '@/constants/strings';
import { MaxContentWidth, ScrollBottomPadding, Spacing } from '@/constants/theme';
import { useQuery } from '@/data/context';
import type { Database } from '@/data/database';

/**
 * One saved discussion: its messages in order, each rendered as Markdown. It opens at the latest
 * message, as a chat does: the list is inverted, so it starts from the newest message and renders
 * older ones only as the learner scrolls up to them.
 */
export default function DiscussionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const load = useCallback((db: Database) => loadDiscussion(db, Number(id)), [id]);
  const { data, error } = useQuery(load);
  // Newest first, since the inverted list shows its first item at the bottom.
  const newestFirst = useMemo(() => [...(data?.messages ?? [])].reverse(), [data]);
  const title = data
    ? `${Strings.discussions.kind[data.kind]}: ${data.title}`
    : Strings.discussions.title;

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen options={{ title }} />
      {error && <ThemedText themeColor="textSecondary">{error.message}</ThemedText>}
      {data === null && (
        <ThemedText themeColor="textSecondary">{Strings.discussions.notFound}</ThemedText>
      )}
      <FlatList<DiscussionMessage>
        inverted
        style={styles.list}
        contentContainerStyle={styles.content}
        data={newestFirst}
        // Positions counted from the oldest message, so a message keeps its key as the list grows.
        keyExtractor={(_message, index) => String(newestFirst.length - 1 - index)}
        renderItem={({ item }) => <DiscussionMessageView message={item} />}
      />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center' },
  list: { flex: 1, width: '100%', maxWidth: MaxContentWidth },
  content: {
    gap: Spacing.three,
    paddingHorizontal: Spacing.four,
    // Inverted: the top padding shows at the bottom, under the newest message, and the bottom at
    // the top.
    paddingTop: ScrollBottomPadding,
    paddingBottom: Spacing.three,
  },
});
