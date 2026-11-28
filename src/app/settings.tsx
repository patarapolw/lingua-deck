import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Strings } from '@/constants/strings';

export default function SettingsScreen() {
  return (
    <Screen title={Strings.settings.title}>
      <ThemedText themeColor="textSecondary">{Strings.settings.empty}</ThemedText>
    </Screen>
  );
}
