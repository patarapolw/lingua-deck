import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Strings } from '@/constants/strings';

export default function StudyScreen() {
  return (
    <Screen title={Strings.study.title}>
      <ThemedText themeColor="textSecondary">{Strings.study.empty}</ThemedText>
    </Screen>
  );
}
