import { fireEvent, screen } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import * as Speech from 'expo-speech';

import LessonsLayout from '@/app/(lessons)/_layout';
import LessonsScreen from '@/app/(lessons)/index';
import LessonScreen from '@/app/(lessons)/lessons/[id]';
import { restoreBackup } from '@/backup/restore';
import { ConfirmProvider } from '@/components/confirm-dialog';
import { Strings } from '@/constants/strings';
import { DatabaseProvider } from '@/data/context';

import { legacyBackupJson } from '../fixtures/legacy';
import { migratedDatabase } from '../support/node-database';

/*
 * The Lessons tab with its stack: the list, and a lesson opened from it. Kept apart from
 * screens.test.tsx, as the Discussions tab is: the test router's state outlives a test.
 */

jest.mock('expo-speech', () => ({ speak: jest.fn(), stop: jest.fn(async () => {}) }));

const NOW = Date.parse('2026-11-28T12:00:00.000Z');

beforeEach(() => jest.spyOn(Date, 'now').mockReturnValue(NOW));
afterEach(() => jest.restoreAllMocks());

async function renderTab(db: Awaited<ReturnType<typeof migratedDatabase>>, initialUrl: string) {
  await renderRouter(
    {
      '(lessons)/_layout': LessonsLayout,
      '(lessons)/index': LessonsScreen,
      '(lessons)/lessons/[id]': LessonScreen,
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
    expect(screen.queryByText('rice')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: Strings.lessonTags.speak('밥') }));
    expect(Speech.speak).toHaveBeenCalledWith('밥', { language: 'ko' });
  });
});
