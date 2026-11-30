import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import { loadDiscussion, type DiscussionMessage } from '@/ai/discussions';
import { DiscussionMessageView } from '@/components/discussion-message';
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
 * older ones only as the learner scrolls up to them. Its header has Related, which lists related
 * discussions, and Delete.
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
            <View style={styles.actions}>
              <HeaderButton
                label={Strings.discussions.related}
                onPress={() => setRelatedOpen(true)}
              />
              <HeaderButton
                label={Strings.discussions.delete}
                onPress={async () => {
                  if (await remove(data)) router.back();
                }}
              />
            </View>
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
        renderItem={({ item }) => <DiscussionMessageView message={item} />}
      />
    </ThemedView>
  );
}

function HeaderButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      hitSlop={Spacing.two}
      style={({ pressed }) => pressed && styles.pressed}>
      <ThemedText type="smallBold">{label}</ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center' },
  actions: { flexDirection: 'row', gap: Spacing.four },
  pressed: { opacity: 0.7 },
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
