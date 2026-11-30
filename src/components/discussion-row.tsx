import { Link } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import type { DiscussionSummary } from '@/ai/discussions';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';

/**
 * One saved discussion: what it is about (with a word's translation), its latest question, and its
 * last time. Only a lesson says its kind; a word is the usual case.
 */
export function DiscussionRow({
  discussion,
  sameSpelling = false,
  onPress,
  onDelete,
}: {
  discussion: DiscussionSummary;
  /** Listed as related because its word is spelled the same. */
  sameSpelling?: boolean;
  /** Called instead of opening the discussion with a link, such as from the related sheet. */
  onPress?: () => void;
  /** Offered to screen readers as a Delete action, since they can't swipe the row. */
  onDelete?: () => void;
}) {
  const kind = Strings.discussions.kind[discussion.kind];
  const row = (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={Strings.discussions.rowLabel(kind, discussion.title, discussion.messages)}
      accessibilityActions={
        onDelete ? [{ name: 'delete', label: Strings.discussions.delete }] : undefined
      }
      onAccessibilityAction={(event) => {
        if (event.nativeEvent.actionName === 'delete') onDelete?.();
      }}
      onPress={onPress}
      style={({ pressed }) => pressed && styles.pressed}>
      <ThemedView type="backgroundElement" style={styles.row}>
        <View style={styles.heading}>
          {discussion.kind === 'word' ? null : (
            <ThemedText type="small" themeColor="textSecondary">
              {kind}
            </ThemedText>
          )}
          <ThemedText style={styles.title} numberOfLines={1}>
            {discussion.title}
          </ThemedText>
          {sameSpelling && (
            <ThemedText type="small" themeColor="textSecondary">
              {Strings.discussions.sameSpelling}
            </ThemedText>
          )}
        </View>
        {discussion.translation && (
          <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
            {discussion.translation}
          </ThemedText>
        )}
        {discussion.preview && (
          <ThemedText type="small" numberOfLines={2}>
            {discussion.preview.trim()}
          </ThemedText>
        )}
        {discussion.when && (
          <ThemedText type="small" themeColor="textSecondary">
            {discussion.when}
          </ThemedText>
        )}
      </ThemedView>
    </Pressable>
  );
  if (onPress) return row;
  return (
    <Link href={{ pathname: '/discussions/[id]', params: { id: discussion.id } }} asChild>
      {row}
    </Link>
  );
}

const styles = StyleSheet.create({
  row: { gap: Spacing.one, padding: Spacing.three, borderRadius: Spacing.three },
  heading: { flexDirection: 'row', alignItems: 'baseline', gap: Spacing.two },
  title: { flex: 1 },
  pressed: { opacity: 0.7 },
});
