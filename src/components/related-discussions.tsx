import { useCallback, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, View } from 'react-native';

import { loadRelatedDiscussions } from '@/ai/discussions';
import { DiscussionRow } from '@/components/discussion-row';
import { SearchBox } from '@/components/search-box';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { useQuery } from '@/data/context';
import type { Database } from '@/data/database';

type Props = {
  /** The discussion they are related to. */
  discussion: { id: number; title: string };
  visible: boolean;
  onClose: () => void;
  /** Opens a related discussion; the sheet closes first. */
  onOpen: (id: number) => void;
};

/**
 * Discussions related to one, in a sheet: a search box that starts with the discussion's title, so
 * the related ones are there without typing, and editing it searches every discussion in the
 * language (see `loadRelatedDiscussions`).
 */
export function RelatedDiscussions({ discussion, visible, onClose, onOpen }: Props) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      {/* Mounted only while open, so the search starts again from the title each time. */}
      {visible && <Sheet discussion={discussion} onClose={onClose} onOpen={onOpen} />}
    </Modal>
  );
}

function Sheet({ discussion, onClose, onOpen }: Omit<Props, 'visible'>) {
  const [query, setQuery] = useState(discussion.title);
  const load = useCallback(
    (db: Database, now: number) =>
      loadRelatedDiscussions(db, now, discussion.id, query, discussion.title),
    [discussion.id, discussion.title, query],
  );
  const { data, error } = useQuery(load);
  const untouched = query.trim() === discussion.title.trim();

  return (
    <View style={styles.backdrop}>
      <Pressable
        style={styles.dismiss}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel={Strings.discussions.close}
      />
      <ThemedView style={styles.sheet}>
        <View style={styles.bar}>
          <ThemedText type="smallBold" accessibilityRole="header" style={styles.title}>
            {Strings.discussions.relatedTitle}
          </ThemedText>
          <Pressable
            accessibilityRole="button"
            onPress={onClose}
            style={({ pressed }) => pressed && styles.pressed}>
            <ThemedText type="smallBold">{Strings.discussions.close}</ThemedText>
          </Pressable>
        </View>
        <SearchBox value={query} onChange={setQuery} label={Strings.discussions.relatedSearch} />
        {error && <ThemedText themeColor="textSecondary">{error.message}</ThemedText>}
        {data && data.length === 0 && (
          <ThemedText themeColor="textSecondary" style={styles.empty}>
            {untouched ? Strings.discussions.noRelated : Strings.discussions.noMatch(query.trim())}
          </ThemedText>
        )}
        <FlatList
          data={data ?? []}
          keyExtractor={({ discussion: related }) => String(related.id)}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => (
            <DiscussionRow
              discussion={item.discussion}
              sameSpelling={item.sameSpelling}
              onPress={() => {
                onClose();
                onOpen(item.discussion.id);
              }}
            />
          )}
        />
      </ThemedView>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.4)' },
  // The dimmed part above the sheet: tapping it closes the sheet.
  dismiss: { flex: 1 },
  sheet: {
    maxHeight: '80%',
    gap: Spacing.three,
    padding: Spacing.four,
    borderTopLeftRadius: Spacing.four,
    borderTopRightRadius: Spacing.four,
  },
  bar: { flexDirection: 'row', alignItems: 'center' },
  title: { flex: 1 },
  empty: { textAlign: 'center', paddingVertical: Spacing.four },
  list: { gap: Spacing.two, paddingBottom: Spacing.three },
  pressed: { opacity: 0.7 },
});
