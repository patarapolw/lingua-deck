import { FlatList, Pressable, StyleSheet } from 'react-native';
import Swipeable, { type SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';

import { loadDiscussionList, type DiscussionSummary } from '@/ai/discussions';
import { DiscussionRow } from '@/components/discussion-row';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Strings } from '@/constants/strings';
import { DeleteColor, ScrollBottomPadding, Spacing } from '@/constants/theme';
import { useQuery } from '@/data/context';
import { useDeleteDiscussion } from '@/hooks/use-delete-discussion';

/**
 * The Discussions tab: the language's saved discussions, most recent first. Swiping a row to the
 * left shows Delete.
 */
export default function DiscussionsScreen() {
  const { data, error } = useQuery(loadDiscussionList);
  const remove = useDeleteDiscussion();

  return (
    <Screen title={Strings.discussions.title}>
      {error && <ThemedText themeColor="textSecondary">{error.message}</ThemedText>}
      {data && data.length === 0 && (
        <ThemedText themeColor="textSecondary">{Strings.discussions.empty}</ThemedText>
      )}
      <FlatList
        style={styles.list}
        contentContainerStyle={styles.content}
        data={data ?? []}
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
          onPress={async () => {
            if (!(await onDelete(discussion))) swipeable.close();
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
