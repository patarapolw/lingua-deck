import * as DocumentPicker from 'expo-document-picker';
import { Directory } from 'expo-file-system';
import { useState } from 'react';
import { Linking, ScrollView, StyleSheet } from 'react-native';

import { Button } from '@/components/button';
import { useConfirm } from '@/components/confirm-dialog';
import { LanguageSettingsForm } from '@/components/language-settings-form';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Strings } from '@/constants/strings';
import { LinkColor, ScrollBottomPadding, Spacing } from '@/constants/theme';
import { downloadFile, readPickedFile } from '@/backup/files';
import { backupFileName, createBackup, hasData, restoreBackup } from '@/backup/restore';
import { useDataChanged, useDatabase, useQuery } from '@/data/context';
import type { Database } from '@/data/database';
import { loadLanguageSettings, readSetting, writeSetting } from '@/data/settings';

/** Where the last backup was saved: the next one goes there in one tap. */
const BACKUP_FOLDER = 'backupFolderUri';

type Status =
  | { kind: 'idle' }
  | { kind: 'busy' }
  | { kind: 'done'; lines: string[] }
  | { kind: 'failed'; message: string };

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** Lets a "…ing" label show before work keeps the JavaScript thread busy. */
const paint = () => new Promise((resolve) => setTimeout(resolve, 50));

function StatusLines({ status, failed }: { status: Status; failed: (message: string) => string }) {
  if (status.kind === 'done') {
    return status.lines.map((line) => (
      <ThemedText key={line} type="small" accessibilityLiveRegion="polite">
        {line}
      </ThemedText>
    ));
  }
  if (status.kind === 'failed') {
    return (
      <ThemedText type="small" accessibilityLiveRegion="assertive">
        {failed(status.message)}
      </ThemedText>
    );
  }
  return null;
}

export default function SettingsScreen() {
  const db = useDatabase();
  const changed = useDataChanged();
  const confirm = useConfirm();
  const { data: languageSettings } = useQuery(loadLanguageSettings);
  const { data: backupFolder } = useQuery(loadBackupFolder);
  const [backupStatus, setBackupStatus] = useState<Status>({ kind: 'idle' });
  const [restoreStatus, setRestoreStatus] = useState<Status>({ kind: 'idle' });
  const busy = backupStatus.kind === 'busy' || restoreStatus.kind === 'busy';

  /**
   * Saves a backup where the learner picks, with Android's folder picker, which also offers Drive
   * and other storage. It starts at the folder used last. (Android's "Save as" dialog would also
   * let them edit the name, but no module in Expo Go offers it.)
   */
  async function chooseFolderAndBackUp() {
    let folder: Directory;
    try {
      folder = await Directory.pickDirectoryAsync(backupFolder?.uri);
    } catch (error) {
      // Backing out of the picker rejects; anything else is a real failure.
      if (!/cancel/i.test(messageOf(error))) {
        setBackupStatus({ kind: 'failed', message: messageOf(error) });
      }
      return;
    }
    await backUpTo(folder);
  }

  /** On the web, a download: there is no folder to save into. */
  async function download(save: (name: string, text: string) => void) {
    setBackupStatus({ kind: 'busy' });
    await paint();
    try {
      const now = Date.now();
      const name = backupFileName(now);
      save(name, await createBackup(db, now));
      setBackupStatus({ kind: 'done', lines: [Strings.settings.downloaded(name)] });
    } catch (error) {
      setBackupStatus({ kind: 'failed', message: messageOf(error) });
    }
  }

  /** One tap once a folder is known; the picker the first time, or if the folder can't be used. */
  async function backUp() {
    if (downloadFile) return download(downloadFile);
    if (!backupFolder) return chooseFolderAndBackUp();
    if (!(await backUpTo(new Directory(backupFolder.uri), { quiet: true }))) {
      await chooseFolderAndBackUp();
    }
  }

  /** Writes a backup into `folder`. Resolves false when it fails (shown unless `quiet`). */
  async function backUpTo(folder: Directory, { quiet = false } = {}): Promise<boolean> {
    setBackupStatus({ kind: 'busy' });
    await paint();
    try {
      const now = Date.now();
      const file = folder.createFile(backupFileName(now), 'application/json');
      await file.write(await createBackup(db, now));
      await writeSetting(db, BACKUP_FOLDER, folder.uri);
      changed();
      // Android names a second file of the same name "… (1).json"; show the name it got.
      setBackupStatus({ kind: 'done', lines: [Strings.settings.savedTo(file.name, folder.name)] });
      return true;
    } catch (error) {
      setBackupStatus(quiet ? { kind: 'idle' } : { kind: 'failed', message: messageOf(error) });
      return false;
    }
  }

  async function restore() {
    const picked = await DocumentPicker.getDocumentAsync({
      type: ['application/json', 'application/octet-stream', 'text/plain'],
      // Read the picked content:// URI as is. A copy would land in Expo Go's shared cache, which
      // Expo Go doesn't let a project read ("missing 'READ' permission").
      copyToCacheDirectory: false,
    });
    if (picked.canceled || !picked.assets[0]) return;
    if (await hasData(db)) {
      // Asks before replacing what is there.
      const replace = await confirm({
        title: Strings.settings.confirmTitle,
        message: Strings.settings.confirmMessage,
        confirm: Strings.settings.confirmReplace,
        destructive: true,
      });
      if (!replace) return;
    }

    setRestoreStatus({ kind: 'busy' });
    await paint();
    try {
      const json = await readPickedFile(picked.assets[0]);
      const summary = await restoreBackup(db, json, Date.now());
      changed();
      setRestoreStatus({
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
      setRestoreStatus({ kind: 'failed', message: messageOf(error) });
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
          {Strings.settings.backupHeading}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {downloadFile ? Strings.settings.backupHelpDownload : Strings.settings.backupHelp}
        </ThemedText>
        <Button
          label={
            backupStatus.kind === 'busy'
              ? Strings.settings.backingUp
              : downloadFile
                ? Strings.settings.backupDownload
                : backupFolder
                  ? Strings.settings.backupNow(backupFolder.name)
                  : Strings.settings.backupButton
          }
          disabled={busy}
          onPress={backUp}
        />
        {backupFolder && !downloadFile && backupStatus.kind !== 'busy' && (
          <Button
            label={Strings.settings.backupChooseOther}
            disabled={busy}
            onPress={chooseFolderAndBackUp}
          />
        )}
        <StatusLines status={backupStatus} failed={Strings.settings.backupFailed} />

        <ThemedText type="smallBold" accessibilityRole="header">
          {Strings.settings.restoreHeading}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {Strings.settings.restoreHelp[0]}
          <ThemedText
            type="small"
            style={styles.link}
            accessibilityRole="link"
            onPress={() => Linking.openURL(Strings.settings.linguaSrsUrl)}>
            {Strings.settings.restoreHelp[1]}
          </ThemedText>
          {Strings.settings.restoreHelp[2]}
        </ThemedText>
        <Button
          label={
            restoreStatus.kind === 'busy'
              ? Strings.settings.restoring
              : Strings.settings.restoreButton
          }
          disabled={busy}
          // Not awaited: the press is done once the file picker, then the dialog, shows.
          onPress={() => void restore()}
        />
        <StatusLines status={restoreStatus} failed={Strings.settings.failed} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: Spacing.three, paddingBottom: ScrollBottomPadding },
  section: { fontSize: 20, lineHeight: 28, marginTop: Spacing.three },
  link: { color: LinkColor, textDecorationLine: 'underline' },
});

/** The folder the last backup went to, with a name to show; null before the first backup. */
async function loadBackupFolder(db: Database): Promise<{ uri: string; name: string } | null> {
  const uri = await readSetting<string | null>(db, BACKUP_FOLDER, null);
  if (!uri) return null;
  let name = '';
  try {
    name = new Directory(uri).name;
  } catch {
    // An unreadable folder still works as the picker's starting point.
  }
  return { uri, name: name || Strings.settings.backupFolderUnnamed };
}
