import { Link } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import type { DiscussionSummary } from '@/ai/discussions';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';

/**
 * One saved discussion: what it is about (with a word's translation), its latest question, and its
 * size and last time.
 */
export function DiscussionRow({ discussion }: { discussion: DiscussionSummary }) {
  const kind = Strings.discussions.kind[discussion.kind];
  const details = [
    Strings.discussions.messages(discussion.messages),
    discussion.updatedAt !== null ? Strings.discussions.date(discussion.updatedAt) : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <Link href={{ pathname: '/discussions/[id]', params: { id: discussion.id } }} asChild>
      <Pressable
        accessibilityLabel={Strings.discussions.rowLabel(
          kind,
          discussion.title,
          discussion.messages,
        )}
        style={({ pressed }) => pressed && styles.pressed}>
        <ThemedView type="backgroundElement" style={styles.row}>
          <View style={styles.heading}>
            <ThemedText type="small" themeColor="textSecondary">
              {kind}
            </ThemedText>
            <ThemedText style={styles.title} numberOfLines={1}>
              {discussion.title}
            </ThemedText>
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
          <ThemedText type="small" themeColor="textSecondary">
            {details}
          </ThemedText>
        </ThemedView>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  row: { gap: Spacing.one, padding: Spacing.three, borderRadius: Spacing.three },
  heading: { flexDirection: 'row', alignItems: 'baseline', gap: Spacing.two },
  title: { flex: 1 },
  pressed: { opacity: 0.7 },
});
