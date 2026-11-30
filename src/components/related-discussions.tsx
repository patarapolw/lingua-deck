import { useCallback, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { loadRelatedDiscussions } from '@/ai/discussions';
import { DiscussionRow } from '@/components/discussion-row';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { useQuery } from '@/data/context';
import type { Database } from '@/data/database';
import { useTheme } from '@/hooks/use-theme';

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
  const theme = useTheme();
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
        <View style={styles.search}>
          <TextInput
            value={query}
            onChangeText={setQuery}
            accessibilityLabel={Strings.discussions.relatedSearch}
            placeholder={Strings.discussions.relatedSearch}
            placeholderTextColor={theme.textSecondary}
            returnKeyType="search"
            autoCorrect={false}
            style={[styles.input, { color: theme.text, backgroundColor: theme.backgroundElement }]}
          />
          {query !== '' && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={Strings.discussions.clearSearch}
              onPress={() => setQuery('')}
              style={({ pressed }) => [styles.clear, pressed && styles.pressed]}>
              <ThemedText themeColor="textSecondary">✕</ThemedText>
            </Pressable>
          )}
        </View>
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
  search: { flexDirection: 'row', alignItems: 'center' },
  input: {
    flex: 1,
    fontSize: 16,
    paddingVertical: Spacing.two,
    paddingLeft: Spacing.three,
    paddingRight: Spacing.five,
    borderRadius: Spacing.three,
  },
  clear: { position: 'absolute', right: Spacing.three },
  empty: { textAlign: 'center', paddingVertical: Spacing.four },
  list: { gap: Spacing.two, paddingBottom: Spacing.three },
  pressed: { opacity: 0.7 },
});
