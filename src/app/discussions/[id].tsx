import { Stack, useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';
import { FlatList, StyleSheet } from 'react-native';

import { loadDiscussion } from '@/ai/discussions';
import { DiscussionMessageView } from '@/components/discussion-message';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Strings } from '@/constants/strings';
import { MaxContentWidth, ScrollBottomPadding, Spacing } from '@/constants/theme';
import { useQuery } from '@/data/context';
import type { Database } from '@/data/database';

/** One saved discussion: its messages in order, each rendered as Markdown. */
export default function DiscussionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const load = useCallback((db: Database) => loadDiscussion(db, Number(id)), [id]);
  const { data, error } = useQuery(load);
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
        style={styles.list}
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
