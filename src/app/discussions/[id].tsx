import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, StyleSheet, type ListRenderItem } from 'react-native';

import { loadDiscussion, type DiscussionMessage } from '@/ai/discussions';
import { DiscussionMessageView } from '@/components/discussion-message';
import { HeaderMenu } from '@/components/header-menu';
import { RelatedDiscussions } from '@/components/related-discussions';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Strings } from '@/constants/strings';
import { MaxContentWidth, ScrollBottomPadding, Spacing } from '@/constants/theme';
import { useQuery } from '@/data/context';
import type { Database } from '@/data/database';
import { useDeleteDiscussion } from '@/hooks/use-delete-discussion';

/**
 * One saved discussion: its messages in order, each rendered as Markdown. It opens at the latest
 * message, as a chat does: the list is inverted, so it starts from the newest message and renders
 * older ones only as the learner scrolls up to them. Its header's More menu has Related, which lists
 * related discussions, and Delete.
 */
export default function DiscussionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const load = useCallback((db: Database) => loadDiscussion(db, Number(id)), [id]);
  const { data, error } = useQuery(load);
  // Newest first, since the inverted list shows its first item at the bottom.
  const newestFirst = useMemo(() => [...(data?.messages ?? [])].reverse(), [data]);
  const title = data
    ? data.kind === 'word'
      ? data.title
      : `${Strings.discussions.kind[data.kind]}: ${data.title}`
    : Strings.discussions.title;
  const [relatedOpen, setRelatedOpen] = useState(false);
  const remove = useDeleteDiscussion();
  // Memoized, so the header options are set again only when they change.
  const options = useMemo(
    () => ({
      title,
      headerRight: data
        ? () => (
            <HeaderMenu
              items={[
                {
                  label: Strings.discussions.related,
                  icon: 'list',
                  onPress: () => setRelatedOpen(true),
                },
                {
                  label: Strings.discussions.delete,
                  icon: 'delete',
                  destructive: true,
                  onPress: async () => {
                    if (await remove(data)) router.back();
                  },
                },
              ]}
            />
          )
        : undefined,
    }),
    [title, data, remove],
  );

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen options={options} />
      {data && (
        <RelatedDiscussions
          discussion={data}
          visible={relatedOpen}
          onClose={() => setRelatedOpen(false)}
          // On top of this one, so Back comes back here.
          onOpen={(related) =>
            router.push({ pathname: '/discussions/[id]', params: { id: related } })
          }
        />
      )}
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
        renderItem={renderMessage}
        // Each message parses its Markdown as it renders, and a long answer is long: a few at a
        // time keeps each batch short.
        initialNumToRender={4}
        maxToRenderPerBatch={4}
        windowSize={7}
      />
    </ThemedView>
  );
}

/** Outside the screen, so the list's cells see the same function on every render. */
const renderMessage: ListRenderItem<DiscussionMessage> = ({ item }) => (
  <DiscussionMessageView message={item} />
);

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
