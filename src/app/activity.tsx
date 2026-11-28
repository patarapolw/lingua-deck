import { ScrollView, StyleSheet } from 'react-native';

import { ActivityCalendar } from '@/components/activity-calendar';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Strings } from '@/constants/strings';
import { ScrollBottomPadding, Spacing } from '@/constants/theme';
import { useQuery } from '@/data/context';
import { loadActivity } from '@/study/activity';

export default function ActivityScreen() {
  const { data, error } = useQuery(loadActivity);

  return (
    <Screen title={Strings.activity.title}>
      {error && <ThemedText themeColor="textSecondary">{error.message}</ThemedText>}
      {data && data.languages.length === 0 && (
        <ThemedText themeColor="textSecondary">{Strings.activity.empty}</ThemedText>
      )}
      {data && data.languages.length > 0 && (
        <ScrollView contentContainerStyle={styles.content}>
          <ThemedText type="smallBold" accessibilityRole="header">
            {Strings.activity.today}
          </ThemedText>
          {data.languages.map((language) => (
            <ThemedView key={language.language} type="backgroundElement" style={styles.card}>
              <ThemedText type="smallBold">{language.language.toUpperCase()}</ThemedText>
              <ThemedText>{Strings.activity.dueNew(language.due, language.new)}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {Strings.activity.left(language.reviewsLeft, language.newCardsLeft)}
              </ThemedText>
            </ThemedView>
          ))}

          <ThemedText type="smallBold" accessibilityRole="header" style={styles.heading}>
            {Strings.activity.history}
          </ThemedText>
          <ActivityCalendar
            today={data.today}
            reviewsByDay={data.reviewsByDay}
            reviewLimit={data.limits.maxReviews}
            totalReviews={data.totalReviews}
            streak={data.streak}
          />
          <ThemedText type="small" themeColor="textSecondary">
            {Strings.activity.streak(data.streak)} · {Strings.activity.total(data.totalReviews)}
          </ThemedText>
        </ScrollView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: Spacing.two, paddingBottom: ScrollBottomPadding },
  card: { padding: Spacing.three, borderRadius: Spacing.three, gap: Spacing.half },
  heading: { marginTop: Spacing.three },
});
