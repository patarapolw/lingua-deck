import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Strings } from '@/constants/strings';

export default function ActivityScreen() {
  return (
    <Screen title={Strings.activity.title}>
      <ThemedText themeColor="textSecondary">{Strings.activity.empty}</ThemedText>
    </Screen>
  );
}
