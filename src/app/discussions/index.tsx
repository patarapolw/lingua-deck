import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet } from 'react-native';
import Swipeable, { type SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';

import { loadDiscussionSearch, type DiscussionSummary } from '@/ai/discussions';
import { DiscussionRow } from '@/components/discussion-row';
import { Screen } from '@/components/screen';
import { SearchBox } from '@/components/search-box';
import { ThemedText } from '@/components/themed-text';
import { Strings } from '@/constants/strings';
import { DeleteColor, ScrollBottomPadding, Spacing } from '@/constants/theme';
import { useQuery } from '@/data/context';
import type { Database } from '@/data/database';
import { useDeleteDiscussion } from '@/hooks/use-delete-discussion';

/**
 * The Discussions tab: the language's saved discussions, most recent first, with a search box over
 * them (best match first while it has text). Swiping a row to the left shows Delete.
 */
export default function DiscussionsScreen() {
  const [query, setQuery] = useState('');
  const load = useCallback(
    (db: Database, now: number, language: string | null) =>
      loadDiscussionSearch(db, now, language, query),
    [query],
  );
  const { data, error } = useQuery(load);
  const remove = useDeleteDiscussion();

  return (
    <Screen title={Strings.discussions.title}>
      {error && <ThemedText themeColor="textSecondary">{error.message}</ThemedText>}
      {data && data.total === 0 && (
        <ThemedText themeColor="textSecondary">{Strings.discussions.empty}</ThemedText>
      )}
      {data && data.total > 0 && (
        <SearchBox value={query} onChange={setQuery} label={Strings.discussions.search} />
      )}
      {data && data.total > 0 && data.discussions.length === 0 && (
        <ThemedText themeColor="textSecondary">
          {Strings.discussions.noMatch(query.trim())}
        </ThemedText>
      )}
      <FlatList
        style={styles.list}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        data={data?.discussions ?? []}
        keyExtractor={(discussion) => String(discussion.id)}
        renderItem={({ item }) => <SwipeableRow discussion={item} onDelete={remove} />}
      />
    </Screen>
  );
}

/** A row that shows Delete when swiped to the left, and closes again if deleting is cancelled. */
function SwipeableRow({
  discussion,
  onDelete,
}: {
  discussion: DiscussionSummary;
  onDelete: (discussion: DiscussionSummary) => Promise<boolean>;
}) {
  return (
    <Swipeable
      friction={2}
      rightThreshold={40}
      renderRightActions={(_progress, _translation, swipeable: SwipeableMethods) => (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={Strings.discussions.delete}
          // Not awaited: the press is done once the dialog shows, and the row closes again if
          // deleting is cancelled.
          onPress={() => {
            void onDelete(discussion).then((deleted) => {
              if (!deleted) swipeable.close();
            });
          }}
          style={({ pressed }) => [styles.delete, pressed && styles.pressed]}>
          <ThemedText type="smallBold" style={styles.deleteText}>
            {Strings.discussions.delete}
          </ThemedText>
        </Pressable>
      )}>
      <DiscussionRow discussion={discussion} onDelete={() => void onDelete(discussion)} />
    </Swipeable>
  );
}

const styles = StyleSheet.create({
  list: { flex: 1 },
  delete: {
    justifyContent: 'center',
    marginLeft: Spacing.two,
    paddingHorizontal: Spacing.four,
    borderRadius: Spacing.three,
    backgroundColor: DeleteColor,
  },
  deleteText: { color: '#ffffff' },
  pressed: { opacity: 0.7 },
  content: { gap: Spacing.two, paddingBottom: ScrollBottomPadding },
});
