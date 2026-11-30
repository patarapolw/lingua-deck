import { useCallback, useState } from 'react';
import { FlatList, StyleSheet } from 'react-native';

import { loadDiscussionSearch } from '@/ai/discussions';
import { DiscussionRow } from '@/components/discussion-row';
import { Screen } from '@/components/screen';
import { SearchBox } from '@/components/search-box';
import { ThemedText } from '@/components/themed-text';
import { Strings } from '@/constants/strings';
import { ScrollBottomPadding, Spacing } from '@/constants/theme';
import { useQuery } from '@/data/context';
import type { Database } from '@/data/database';

/**
 * The Discussions tab: the language's saved discussions, most recent first, with a search box over
 * them (best match first while it has text). Deleting is in an opened discussion's ⋮ menu, for
 * screen readers too. (A swipe for Delete took diagonal scrolls.)
 */
export default function DiscussionsScreen() {
  const [query, setQuery] = useState('');
  const load = useCallback(
    (db: Database, now: number, language: string | null) =>
      loadDiscussionSearch(db, now, language, query),
    [query],
  );
  const { data, error } = useQuery(load);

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
        renderItem={({ item }) => <DiscussionRow discussion={item} />}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { flex: 1 },
  content: { gap: Spacing.two, paddingBottom: ScrollBottomPadding },
});
