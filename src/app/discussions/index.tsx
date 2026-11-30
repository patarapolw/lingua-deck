import { FlatList, StyleSheet } from 'react-native';

import { loadDiscussionList } from '@/ai/discussions';
import { DiscussionRow } from '@/components/discussion-row';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Strings } from '@/constants/strings';
import { ScrollBottomPadding, Spacing } from '@/constants/theme';
import { useQuery } from '@/data/context';

/** The Discussions tab: the language's saved discussions, most recent first. */
export default function DiscussionsScreen() {
  const { data, error } = useQuery(loadDiscussionList);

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
        renderItem={({ item }) => <DiscussionRow discussion={item} />}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { flex: 1 },
  content: { gap: Spacing.two, paddingBottom: ScrollBottomPadding },
});
