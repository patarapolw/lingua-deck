import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as DocumentPicker from 'expo-document-picker';

import SettingsScreen from '@/app/settings';
import { downloadFile } from '@/backup/files';
import { restoreBackup } from '@/backup/restore';
import { Strings } from '@/constants/strings';
import { ConfirmProvider } from '@/components/confirm-dialog';
import { DatabaseProvider } from '@/data/context';

import { legacyBackupJson } from '../fixtures/legacy';
import { migratedDatabase } from '../support/node-database';

// Settings as the web demo has it: picked files are read from the browser's File, and a backup
// is a download (recorded here instead of clicking a link).
jest.mock('@/backup/files', () => ({
  ...jest.requireActual('@/backup/files.web'),
  downloadFile: jest.fn(),
}));

const NOW = Date.parse('2026-11-28T12:00:00.000Z');

beforeEach(() => jest.spyOn(Date, 'now').mockReturnValue(NOW));
afterEach(() => jest.restoreAllMocks());

async function renderSettings() {
  const db = await migratedDatabase();
  await render(
    <ConfirmProvider>
      <DatabaseProvider db={db}>
        <SettingsScreen />
      </DatabaseProvider>
    </ConfirmProvider>,
  );
  return db;
}

it('restores a backup picked in the browser', async () => {
  jest.spyOn(DocumentPicker, 'getDocumentAsync').mockResolvedValue({
    canceled: false,
    assets: [
      {
        uri: 'blob:backup',
        name: 'backup.json',
        lastModified: NOW,
        file: new File([legacyBackupJson()], 'backup.json'),
      },
    ],
  });
  const db = await renderSettings();

  await fireEvent.press(screen.getByRole('button', { name: Strings.settings.restoreButton }));

  expect(await screen.findByText(/^Restored /)).toBeTruthy();
  const lessons = await db.getFirstAsync<{ n: number }>('SELECT count(*) AS n FROM lessons', []);
  expect(lessons?.n).toBeGreaterThan(0);
});

it('backs up as a download, with no folder to choose', async () => {
  const db = await renderSettings();
  await act(() => restoreBackup(db, legacyBackupJson(), NOW));

  expect(screen.getByText(Strings.settings.backupHelpDownload)).toBeTruthy();
  expect(screen.queryByRole('button', { name: Strings.settings.backupButton })).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: Strings.settings.backupDownload }));

  expect(await screen.findByText(/^Downloaded /)).toBeTruthy();
  expect(downloadFile).toHaveBeenCalledTimes(1);
  const [name, json] = jest.mocked(downloadFile!).mock.calls[0];
  expect(screen.getByText(Strings.settings.downloaded(name))).toBeTruthy();
  // The download is a backup of what is here, and restores as one.
  const copy = await migratedDatabase();
  expect((await restoreBackup(copy, json, NOW)).lessons).toBeGreaterThan(0);
});
