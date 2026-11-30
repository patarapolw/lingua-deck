import { act, fireEvent, screen } from '@testing-library/react-native';
import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import * as Speech from 'expo-speech';

import LessonsLayout from '@/app/(lessons)/_layout';
import LessonsScreen from '@/app/(lessons)/index';
import LessonEditorScreen from '@/app/(lessons)/lessons/[id]/edit';
import LessonScreen from '@/app/(lessons)/lessons/[id]/index';
import { restoreBackup } from '@/backup/restore';
import { ConfirmProvider } from '@/components/confirm-dialog';
import { Strings } from '@/constants/strings';
import { DatabaseProvider } from '@/data/context';

import { legacyBackupJson } from '../fixtures/legacy';
import { migratedDatabase } from '../support/node-database';

/*
 * The Lessons tab with its stack: the list, a lesson opened from it, and the lesson's editor. Kept apart from
 * screens.test.tsx, as the Discussions tab is: the test router's state outlives a test.
 */

jest.mock('expo-speech', () => ({ speak: jest.fn(), stop: jest.fn(async () => {}) }));
// No native clipboard under Jest: each test says what the clipboard holds.
jest.mock('expo-clipboard', () => ({
  StringFormat: { PLAIN_TEXT: 'plainText', HTML: 'html' },
  getStringAsync: jest.fn(async () => ''),
}));

const NOW = Date.parse('2026-11-28T12:00:00.000Z');

beforeEach(() => jest.spyOn(Date, 'now').mockReturnValue(NOW));
afterEach(() => jest.restoreAllMocks());

async function renderTab(db: Awaited<ReturnType<typeof migratedDatabase>>, initialUrl: string) {
  await renderRouter(
    {
      '(lessons)/_layout': LessonsLayout,
      '(lessons)/index': LessonsScreen,
      '(lessons)/lessons/[id]/index': LessonScreen,
      '(lessons)/lessons/[id]/edit': LessonEditorScreen,
    },
    {
      initialUrl,
      wrapper: ({ children }) => (
        <ConfirmProvider>
          <DatabaseProvider db={db}>{children}</DatabaseProvider>
        </ConfirmProvider>
      ),
    },
  );
}

/** Waits for saves and the reloads they start; renderRouter turns on Jest's fake timers. */
const settle = () => act(() => jest.advanceTimersByTimeAsync(50));

/** The clipboard holds `html` as HTML and `plain` as plain text. */
function clipboardHolds(html: string, plain: string) {
  jest
    .mocked(Clipboard.getStringAsync)
    .mockImplementation(async (options) =>
      options?.preferredFormat === Clipboard.StringFormat.HTML ? html : plain,
    );
}

async function openEditor(db: Awaited<ReturnType<typeof migratedDatabase>>, text: string) {
  await db.runAsync("UPDATE lesson_texts SET text = ? WHERE lesson_id = 'lesson-ko'", [text]);
  await renderTab(db, '/lessons/lesson-ko');
  await fireEvent.press(await screen.findByLabelText(Strings.lessons.edit));
  return screen.findByLabelText(Strings.lessonEditor.markdown);
}

const savedText = async (db: Awaited<ReturnType<typeof migratedDatabase>>) =>
  (await db.getFirstAsync<{ text: string }>(
    "SELECT text FROM lesson_texts WHERE lesson_id = 'lesson-ko'",
    [],
  ))!.text;

describe('Lessons', () => {
  it('opens a lesson from the list and shows its text as Markdown', async () => {
    const db = await migratedDatabase();
    await restoreBackup(db, legacyBackupJson(), NOW);
    await db.runAsync("UPDATE lesson_texts SET text = '# Food\n\nRice is **밥**.'", []);
    await renderTab(db, '/');

    await fireEvent.press(
      await screen.findByRole('link', { name: Strings.lessons.rowLabel('Unit 1: Food', 2, 0) }),
    );

    expect(await screen.findByText('밥')).toBeTruthy();
    expect(screen.getByText('Food')).toBeTruthy();
    expect(screen).toHavePathname('/lessons/lesson-ko');
  });

  it('says when a lesson has no text, or no longer exists', async () => {
    const db = await migratedDatabase();
    await restoreBackup(db, legacyBackupJson(), NOW);
    await renderTab(db, '/lessons/lesson-zh-1');
    expect(await screen.findByText(Strings.lessons.noText)).toBeTruthy();

    await renderTab(db, '/lessons/no-such-lesson');
    expect(await screen.findByText(Strings.lessons.notFound)).toBeTruthy();
  });

  it("renders the lesson tags, speaking in the lesson's language", async () => {
    const db = await migratedDatabase();
    await restoreBackup(db, legacyBackupJson(), NOW);
    await db.runAsync(
      "UPDATE lesson_texts SET text = '- <TTS>밥</TTS> = <Spoiler>rice</Spoiler>' WHERE lesson_id = 'lesson-ko'",
      [],
    );
    await renderTab(db, '/lessons/lesson-ko');

    expect(await screen.findByText(/^밥/)).toBeTruthy();
    // The spoiler is blurred behind a button that shows it.
    expect(
      screen.getByRole('button', { name: Strings.lessonTags.spoilerHiddenLabel }),
    ).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: Strings.lessonTags.speak('밥') }));
    expect(Speech.speak).toHaveBeenCalledWith('밥', { language: 'ko' });
  });

  it('edits a lesson in Markdown, previews it, and saves it', async () => {
    const db = await migratedDatabase();
    await restoreBackup(db, legacyBackupJson(), NOW);
    const input = await openEditor(db, '# Food');
    expect(screen).toHavePathname('/lessons/lesson-ko/edit');

    await fireEvent.changeText(input, '# Food\n\nRice is **밥**.');
    await fireEvent.press(screen.getByRole('tab', { name: Strings.lessonEditor.preview }));
    expect(await screen.findByText('밥')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: Strings.lessonEditor.save }));
    await settle();
    expect(await savedText(db)).toBe('# Food\n\nRice is **밥**.');
    expect(screen).toHavePathname('/lessons/lesson-ko');
    expect(await screen.findByText('밥')).toBeTruthy();
  });

  it('pastes a copied web page as Markdown, at the cursor', async () => {
    const db = await migratedDatabase();
    await restoreBackup(db, legacyBackupJson(), NOW);
    const input = await openEditor(db, 'Before. After.');
    clipboardHolds(
      '<nav>Menu</nav><p><a href="https://example.com/a.mp3">학교</a> = <b>school</b></p>',
      '학교 = school',
    );

    // Before the field has a cursor, a paste goes at the end.
    await fireEvent.press(screen.getByRole('button', { name: Strings.lessonEditor.paste }));
    expect(input.props.value).toBe('Before. After.[학교](https://example.com/a.mp3) = **school**');

    // Then at the cursor, in place of what is selected.
    await fireEvent.changeText(input, 'Before. After.');
    await fireEvent(input, 'selectionChange', {
      nativeEvent: { selection: { start: 8, end: 14 } },
    });
    clipboardHolds('Plain', 'Plain');
    await fireEvent.press(screen.getByRole('button', { name: Strings.lessonEditor.paste }));
    expect(input.props.value).toBe('Before. Plain');
  });

  it("converts the system's own paste of a copied web page to Markdown", async () => {
    const db = await migratedDatabase();
    await restoreBackup(db, legacyBackupJson(), NOW);
    const input = await openEditor(db, 'Words:\n');
    const plain = '학교 = school\n밥 = rice';
    clipboardHolds(
      '<p><a href="https://example.com/a.mp3">학교</a> = <b>school</b><br>밥 = rice</p>',
      plain,
    );

    // A long press, then Paste: Android puts in the plain text.
    await fireEvent.changeText(input, `Words:\n${plain}`);
    await settle();
    expect(input.props.value).toBe(
      'Words:\n[학교](https://example.com/a.mp3) = **school**  \n밥 = rice',
    );
    expect(screen.getByText(Strings.lessonEditor.pastedAsMarkdown)).toBeTruthy();

    // Typing reads nothing from the clipboard.
    jest.mocked(Clipboard.getStringAsync).mockClear();
    await fireEvent.changeText(input, `${input.props.value}!`);
    await settle();
    expect(Clipboard.getStringAsync).not.toHaveBeenCalled();
  });

  // Last: the test router's state outlives a test, and this one leaves it held on the editor.
  it('keeps the editor open while it has unsaved changes', async () => {
    const db = await migratedDatabase();
    await restoreBackup(db, legacyBackupJson(), NOW);
    await fireEvent.changeText(await openEditor(db, '# Food'), '# Changed');

    // The test router shows no dialog for it (the phone does): leaving is held back, and nothing
    // is saved.
    act(() => router.back());
    await settle();
    expect(screen).toHavePathname('/lessons/lesson-ko/edit');
    expect(screen.getByLabelText(Strings.lessonEditor.markdown).props.value).toBe('# Changed');
    expect(await savedText(db)).toBe('# Food');
  });
});
