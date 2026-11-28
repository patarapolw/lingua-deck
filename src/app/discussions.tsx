import { loadDiscussionsSummary } from '@/ai/discussions';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Strings } from '@/constants/strings';
import { useQuery } from '@/data/context';

/** The Discussions tab. For now it says how many the language has; the list comes later. */
export default function DiscussionsScreen() {
  const { data, error } = useQuery(loadDiscussionsSummary);

  return (
    <Screen title={Strings.discussions.title}>
      {error && <ThemedText themeColor="textSecondary">{error.message}</ThemedText>}
      {data !== undefined && (
        <ThemedText themeColor="textSecondary">
          {data && data.discussions > 0
            ? Strings.discussions.saved(data.discussions, data.messages)
            : Strings.discussions.empty}
        </ThemedText>
      )}
    </Screen>
  );
}
