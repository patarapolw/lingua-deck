import { Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef } from 'react';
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
 * message, as a chat does.
 */
export default function DiscussionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const load = useCallback((db: Database) => loadDiscussion(db, Number(id)), [id]);
  const { data, error } = useQuery(load);
  const list = useRef<FlatList<DiscussionMessage>>(null);
  // Messages render lazily, so the content grows over a few frames: keep at the end until the
  // learner scrolls.
  const followEnd = useRef(true);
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
      <FlatList
        ref={list}
        style={styles.list}
        onContentSizeChange={() => {
          if (followEnd.current) list.current?.scrollToEnd({ animated: false });
        }}
        onScrollBeginDrag={() => {
          followEnd.current = false;
        }}
        contentContainerStyle={styles.content}
        data={data?.messages ?? []}
        keyExtractor={(_message, index) => String(index)}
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
    paddingTop: Spacing.three,
    paddingBottom: ScrollBottomPadding,
  },
});
