import { act, fireEvent, screen } from '@testing-library/react-native';
import * as Clipboard from 'expo-clipboard';
import { renderRouter } from 'expo-router/testing-library';
import { StyleSheet } from 'react-native';

import LessonsLayout from '@/app/(lessons)/_layout';
import LessonEditorScreen from '@/app/(lessons)/lessons/[id]/edit';
import LessonScreen from '@/app/(lessons)/lessons/[id]/index';
import { restoreBackup } from '@/backup/restore';
import { ConfirmProvider } from '@/components/confirm-dialog';
import { Strings } from '@/constants/strings';
import { BottomTabInset } from '@/constants/theme';
import { DatabaseProvider } from '@/data/context';
import type { PasteHandler } from '@/hooks/use-paste-event';

import { legacyBackupJson } from '../fixtures/legacy';
import { migratedDatabase } from '../support/node-database';

/*
 * The lesson editor as the web demo has it: a paste comes from the browser's paste event, with its
 * HTML, and the clipboard is never read after a change. The test renderer has no <textarea> to
 * paste into, so the editor's paste handler is called as the browser's paste event would.
 */

let paste: PasteHandler = () => null;
jest.mock('@/hooks/use-paste-event', () => ({
  readsClipboardAfterPaste: false,
  usePasteEvent: (onPaste: PasteHandler) => {
    paste = onPaste;
    return undefined;
  },
}));
jest.mock('expo-clipboard', () => ({
  StringFormat: { PLAIN_TEXT: 'plainText', HTML: 'html' },
  getStringAsync: jest.fn(async () => ''),
}));

const NOW = Date.parse('2026-11-28T12:00:00.000Z');

async function openEditor(text: string) {
  const db = await migratedDatabase();
  await restoreBackup(db, legacyBackupJson(), NOW);
  await db.runAsync("UPDATE lesson_texts SET text = ? WHERE lesson_id = 'lesson-ko'", [text]);
  await renderRouter(
    {
      '(lessons)/_layout': LessonsLayout,
      '(lessons)/lessons/[id]/index': LessonScreen,
      '(lessons)/lessons/[id]/edit': LessonEditorScreen,
    },
    {
      initialUrl: '/lessons/lesson-ko/edit',
      wrapper: ({ children }) => (
        <ConfirmProvider>
          <DatabaseProvider db={db}>{children}</DatabaseProvider>
        </ConfirmProvider>
      ),
    },
  );
  return screen.findByLabelText(Strings.lessonEditor.markdown);
}

it('pastes a copied web page as Markdown, in place of the selection', async () => {
  const input = await openEditor('Before. After.');

  let put: string | null = null;
  await act(async () => {
    put = paste(
      '<p><a href="https://example.com/a.mp3">학교</a> = <b>school</b></p>',
      '학교 = school',
      { start: 8, end: 14 },
    );
  });

  // The browser's own paste is replaced by the Markdown.
  expect(put).toBe('[학교](https://example.com/a.mp3) = **school**');
  expect(input.props.value).toBe('Before. [학교](https://example.com/a.mp3) = **school**');
  expect(screen.getByText(Strings.lessonEditor.pastedAsMarkdown)).toBeTruthy();
});

it('lets plain text paste as it is, and never reads the clipboard after a change', async () => {
  const input = await openEditor('Words:\n');

  expect(paste('', '학교 = school\n밥 = rice', { start: 7, end: 7 })).toBeNull();
  // The browser puts it in; reading the clipboard then would show Firefox's "Paste" menu.
  await fireEvent.changeText(input, 'Words:\n학교 = school\n밥 = rice');
  await act(() => jest.advanceTimersByTimeAsync(50));
  expect(Clipboard.getStringAsync).not.toHaveBeenCalled();
  expect(input.props.value).toBe('Words:\n학교 = school\n밥 = rice');
});

it('keeps the field above the tab bar', async () => {
  const input = await openEditor('');
  expect(StyleSheet.flatten(input.props.style).marginBottom).toBeGreaterThan(BottomTabInset);
});
