import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Strings } from '@/constants/strings';

export default function LessonsScreen() {
  return (
    <Screen title={Strings.lessons.title}>
      <ThemedText themeColor="textSecondary">{Strings.lessons.empty}</ThemedText>
    </Screen>
  );
}
