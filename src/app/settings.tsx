import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { useState } from 'react';
import { Alert, ScrollView, StyleSheet } from 'react-native';

import { Button } from '@/components/button';
import { LanguageSettingsForm } from '@/components/language-settings-form';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Strings } from '@/constants/strings';
import { ScrollBottomPadding, Spacing } from '@/constants/theme';
import { hasData, restoreLegacyBackup } from '@/backup/restore';
import { useDataChanged, useDatabase, useQuery } from '@/data/context';
import { loadLanguageSettings } from '@/data/settings';

type Status =
  | { kind: 'idle' }
  | { kind: 'busy' }
  | { kind: 'done'; lines: string[] }
  | { kind: 'failed'; message: string };

/** Asks before replacing what is there. Resolves true to go ahead. */
function confirmReplace(): Promise<boolean> {
  return new Promise((resolve) =>
    Alert.alert(Strings.settings.confirmTitle, Strings.settings.confirmMessage, [
      { text: Strings.settings.cancel, style: 'cancel', onPress: () => resolve(false) },
      { text: Strings.settings.confirmReplace, style: 'destructive', onPress: () => resolve(true) },
    ]),
  );
}

export default function SettingsScreen() {
  const db = useDatabase();
  const changed = useDataChanged();
  const { data: languageSettings } = useQuery(loadLanguageSettings);
  const [status, setStatus] = useState<Status>({ kind: 'idle' });

  async function restore() {
    const picked = await DocumentPicker.getDocumentAsync({
      type: ['application/json', 'application/octet-stream', 'text/plain'],
      // Read the picked content:// URI as is. A copy would land in Expo Go's shared cache, which
      // Expo Go doesn't let a project read ("missing 'READ' permission").
      copyToCacheDirectory: false,
    });
    if (picked.canceled || !picked.assets[0]) return;
    if ((await hasData(db)) && !(await confirmReplace())) return;

    setStatus({ kind: 'busy' });
    // Let "Restoring…" show before the conversion keeps the JavaScript thread busy.
    await new Promise((resolve) => setTimeout(resolve, 50));
    try {
      const json = await new File(picked.assets[0].uri).text();
      const summary = await restoreLegacyBackup(db, json, Date.now());
      changed();
      setStatus({
        kind: 'done',
        lines: [
          Strings.settings.restored(summary),
          ...summary.report.notes,
          ...Object.entries(summary.report.skipped).map(([what, n]) =>
            Strings.settings.skipped(what, n),
          ),
        ],
      });
    } catch (error) {
      setStatus({
        kind: 'failed',
        message: error instanceof Error ? error.message : String(error),
      });
    }
  }

  return (
    <Screen title={Strings.settings.title}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {languageSettings && (
          <LanguageSettingsForm key={languageSettings.language} settings={languageSettings} />
        )}

        <ThemedText type="subtitle" accessibilityRole="header" style={styles.section}>
          {Strings.settings.allLanguagesHeading}
        </ThemedText>
        <ThemedText type="smallBold" accessibilityRole="header">
          {Strings.settings.restoreHeading}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {Strings.settings.restoreHelp}
        </ThemedText>
        <Button
          label={
            status.kind === 'busy' ? Strings.settings.restoring : Strings.settings.restoreButton
          }
          disabled={status.kind === 'busy'}
          onPress={restore}
        />
        {status.kind === 'done' &&
          status.lines.map((line) => (
            <ThemedText key={line} type="small" accessibilityLiveRegion="polite">
              {line}
            </ThemedText>
          ))}
        {status.kind === 'failed' && (
          <ThemedText type="small" accessibilityLiveRegion="assertive">
            {Strings.settings.failed(status.message)}
          </ThemedText>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: Spacing.three, paddingBottom: ScrollBottomPadding },
  section: { fontSize: 20, lineHeight: 28, marginTop: Spacing.three },
});
