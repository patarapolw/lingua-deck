import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as DocumentPicker from 'expo-document-picker';
import type { ReactElement } from 'react';
import { Linking } from 'react-native';

import ActivityScreen from '@/app/activity';
import DiscussionsScreen from '@/app/discussions/index';
import LessonsScreen from '@/app/(lessons)/index';
import SettingsScreen from '@/app/settings';
import { discussionListDate } from '@/ai/discussion-dates';
import { restoreBackup } from '@/backup/restore';
import { Strings } from '@/constants/strings';
import { ConfirmProvider } from '@/components/confirm-dialog';
import { DatabaseProvider } from '@/data/context';
import { readLimits, writeSetting } from '@/data/settings';

import { legacyBackupJson } from '../fixtures/legacy';
import { migratedDatabase } from '../support/node-database';

const NOW = Date.parse('2026-11-28T12:00:00.000Z');

// Screens load with Date.now(); pin it so what is due doesn't depend on when the tests run.
beforeEach(() => jest.spyOn(Date, 'now').mockReturnValue(NOW));
afterEach(() => jest.restoreAllMocks());

/**
 * Ends editing a field, then waits inside act() for the save and the reloads it starts, so none
 * of their updates land outside act() or spill into the next test. (fireEvent is async in Testing
 * Library v14 and must be awaited.)
 */
async function endEditing(field: Parameters<typeof fireEvent>[0]) {
  await fireEvent(field, 'endEditing');
  await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
}

async function renderWith(element: ReactElement, { restored }: { restored: boolean }) {
  const db = await migratedDatabase();
  if (restored) await restoreBackup(db, legacyBackupJson(), NOW);
  await render(
    <ConfirmProvider>
      <DatabaseProvider db={db}>{element}</DatabaseProvider>
    </ConfirmProvider>,
  );
  return db;
}

/** Opens the language picker and picks `name`. */
async function pickLanguage(name: string) {
  await fireEvent.press(await screen.findByRole('button', { name: /^Language: / }));
  await fireEvent.press(await screen.findByRole('radio', { name }));
}

describe('with no data', () => {
  it.each([
    ['Lessons', LessonsScreen, Strings.lessons.title, Strings.lessons.empty],
    ['Activity', ActivityScreen, Strings.activity.title, Strings.activity.empty],
    ['Discussions', DiscussionsScreen, Strings.discussions.title, Strings.discussions.empty],
  ])('%s shows its title and how to start', async (_name, Component, title, empty) => {
    await renderWith(<Component />, { restored: false });

    expect(screen.getByRole('header', { name: title })).toBeTruthy();
    expect(await screen.findByText(empty)).toBeTruthy();
    // No languages yet: nothing to pick.
    expect(screen.queryByRole('button', { name: /^Language: / })).toBeNull();
    // Nothing to search either.
    expect(screen.queryByLabelText(Strings.discussions.search)).toBeNull();
  });

  it('Settings offers the restore', async () => {
    await renderWith(<SettingsScreen />, { restored: false });

    expect(screen.getByRole('header', { name: Strings.settings.restoreHeading })).toBeTruthy();
    expect(screen.getByRole('button', { name: Strings.settings.restoreButton })).toBeTruthy();
    expect(screen.getByRole('button', { name: Strings.settings.backupButton })).toBeTruthy();
  });

  it('Settings links to lingua_srs on GitHub', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await renderWith(<SettingsScreen />, { restored: false });

    await fireEvent.press(screen.getByRole('link', { name: 'lingua_srs' }));
    expect(open).toHaveBeenCalledWith('https://github.com/patarapolw/lingua_srs');
  });

  it('Settings backs up in one tap once a folder is known', async () => {
    const db = await migratedDatabase();
    await writeSetting(db, 'backupFolderUri', 'content://tree/Download');
    await render(
      <ConfirmProvider>
        <DatabaseProvider db={db}>
          <SettingsScreen />
        </DatabaseProvider>
      </ConfirmProvider>,
    );

    expect(await screen.findByRole('button', { name: /^Back up to / })).toBeTruthy();
    expect(screen.getByRole('button', { name: Strings.settings.backupChooseOther })).toBeTruthy();
    expect(screen.queryByRole('button', { name: Strings.settings.backupButton })).toBeNull();
  });
});

describe('after a restore', () => {
  it("Settings asks before a restore replaces what is there, in the app's own dialog", async () => {
    const pick = jest.spyOn(DocumentPicker, 'getDocumentAsync').mockResolvedValue({
      canceled: false,
      assets: [{ uri: 'file:///backup.json', name: 'backup.json', lastModified: NOW }],
    });
    const db = await renderWith(<SettingsScreen />, { restored: true });
    const before = await db.getFirstAsync<{ n: number }>('SELECT count(*) AS n FROM lessons', []);

    await fireEvent.press(screen.getByRole('button', { name: Strings.settings.restoreButton }));
    expect(pick).toHaveBeenCalled();
    expect(await screen.findByRole('header', { name: Strings.settings.confirmTitle })).toBeTruthy();
    expect(screen.getByText(Strings.settings.confirmMessage)).toBeTruthy();
    expect(screen.getByRole('button', { name: Strings.settings.confirmReplace })).toBeTruthy();

    // Cancelled: the dialog closes, and nothing is restored.
    await fireEvent.press(screen.getByRole('button', { name: Strings.confirm.cancel }));
    expect(screen.queryByRole('header', { name: Strings.settings.confirmTitle })).toBeNull();
    expect(screen.queryByText(Strings.settings.restoring)).toBeNull();
    const after = await db.getFirstAsync<{ n: number }>('SELECT count(*) AS n FROM lessons', []);
    expect(after?.n).toBe(before?.n);
  });

  it('Discussions searches its list, and says when nothing matches', async () => {
    await renderWith(<DiscussionsScreen />, { restored: true });
    const rice = Strings.discussions.rowLabel('Word', '밥', 4);
    const search = await screen.findByLabelText(Strings.discussions.search);
    expect(await screen.findByRole('link', { name: rice })).toBeTruthy();

    // What was said: only the word's discussion says "s1".
    await fireEvent.changeText(search, 's1');
    expect(await screen.findByRole('link', { name: rice })).toBeTruthy();
    await fireEvent.changeText(search, 'nothing like it');
    expect(await screen.findByText(Strings.discussions.noMatch('nothing like it'))).toBeTruthy();
    expect(screen.queryByRole('link', { name: rice })).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: Strings.discussions.clearSearch }));
    expect(await screen.findByRole('link', { name: rice })).toBeTruthy();
    expect(search.props.value).toBe('');
  });

  it('Discussions lists the language’s discussions, most recent first', async () => {
    const db = await renderWith(<DiscussionsScreen />, { restored: true });
    // A second Korean discussion, about the lesson, newer than the word's.
    await db.runAsync("INSERT INTO discussions (id, lesson_id) VALUES (100, 'lesson-ko')", []);
    await db.runAsync(
      `INSERT INTO discussion_messages (discussion_id, position, role, content, created_at)
       VALUES (100, 0, 'user', 'What is this unit about?', ?)`,
      [Date.parse('2026-11-25T10:00:00.000Z')],
    );
    // And one about another word with only an answer, and no times: it goes last.
    await db.runAsync("INSERT INTO discussions (id, word_id) VALUES (101, 'w-hakgyo')", []);
    await db.runAsync(
      `INSERT INTO discussion_messages (discussion_id, position, role, content)
       VALUES (101, 0, 'assistant', 'Only an answer.')`,
      [],
    );
    await pickLanguage('Chinese');
    await pickLanguage('Korean');

    // Korean: the lesson's, then the word's two old threads joined, four messages, then the
    // untimed one.
    const rows = await screen.findAllByRole('link', { name: /^(Word|Lesson): / });
    expect(rows.map((row) => row.props.accessibilityLabel)).toEqual([
      Strings.discussions.rowLabel('Lesson', 'Unit 1: Food', 1),
      Strings.discussions.rowLabel('Word', '밥', 4),
      Strings.discussions.rowLabel('Word', '학교', 1),
    ]);
    // A word shows its translation; a lesson has none.
    expect(screen.getByText('밥 (en)')).toBeTruthy();
    expect(screen.getByText('학교 (en)')).toBeTruthy();
    // The latest question asked is the preview, not the first one (the older thread's).
    expect(screen.getByText('Why 밥?')).toBeTruthy();
    expect(screen.queryByText('And in s1?')).toBeNull();
    // With no question, the last message.
    expect(screen.getByText('Only an answer.')).toBeTruthy();
    // Each row's last time, as of now; the untimed one has none. Only a lesson says its kind.
    const lessonTime = Date.parse('2026-11-25T10:00:00.000Z');
    expect(screen.getByText(discussionListDate(lessonTime, NOW))).toBeTruthy();
    expect(screen.getAllByText('Lesson')).toHaveLength(1);
    expect(screen.queryByText('Word')).toBeNull();

    await pickLanguage('Chinese');
    expect(
      await screen.findByRole('link', {
        name: Strings.discussions.rowLabel('Lesson', 'HSK 1', 1),
      }),
    ).toBeTruthy();
    expect(screen.queryByText('Why 밥?')).toBeNull();
  });

  it('Lessons shows the saved language, and the picker switches it', async () => {
    await renderWith(<LessonsScreen />, { restored: true });

    // The old app's active language was Korean.
    expect(await screen.findByRole('button', { name: 'Language: Korean' })).toBeTruthy();
    expect(
      await screen.findByLabelText(Strings.lessons.rowLabel('Unit 1: Food', 2, 0)),
    ).toBeTruthy();
    expect(screen.queryByRole('header', { name: 'HSK 1' })).toBeNull();

    await pickLanguage('Chinese');

    expect(await screen.findByRole('header', { name: 'HSK 1' })).toBeTruthy();
    expect(screen.getByLabelText(Strings.lessons.rowLabel('HSK 1', 0, 2))).toBeTruthy();
    expect(screen.queryByRole('header', { name: 'Unit 1' })).toBeNull();
  });

  it('Activity shows one language at a time', async () => {
    await renderWith(<ActivityScreen />, { restored: true });

    // Korean: two cards due, none new.
    expect(await screen.findByText(Strings.activity.dueNew(2, 0))).toBeTruthy();
    expect(screen.getByRole('header', { name: Strings.activity.history })).toBeTruthy();

    await pickLanguage('Chinese');
    expect(await screen.findByText(Strings.activity.dueNew(0, 2))).toBeTruthy();
  });

  it('Activity’s calendar names the months, and its legend gives each shade’s reviews', async () => {
    await renderWith(<ActivityScreen />, { restored: true });

    const calendar = await screen.findByRole('image');
    // Tests have no real layout: give the calendar room for 20 weeks.
    await fireEvent(calendar, 'layout', { nativeEvent: { layout: { width: 28 + 20 * 17 } } });

    expect(screen.getByText('Nov')).toBeTruthy();
    expect(screen.getByText('Oct')).toBeTruthy();
    // Weeks that start no month leave nothing behind: no text outside <Text>, which the web
    // rejects ("A text node cannot be a child of a <View>"), even an empty one.
    const textInViews: string[] = [];
    (function walk(node: ReturnType<typeof screen.toJSON>) {
      if (!node || typeof node === 'string') return;
      for (const element of Array.isArray(node) ? node : [node]) {
        for (const child of element.children ?? []) {
          if (typeof child === 'string') {
            if (element.type !== 'Text') textInViews.push(`${element.type}: "${child}"`);
          } else walk(child);
        }
      }
    })(screen.toJSON());
    expect(textInViews).toEqual([]);
    // One line of quarters of the 100-review daily limit, ending at the limit and past it.
    for (const label of ['Reviews', '0', '1–25', '26–50', '51–75', '76–100+']) {
      expect(screen.getByText(label)).toBeTruthy();
    }
    // Screen readers get the full wording in one label.
    expect(
      screen.getByLabelText(
        'No reviews; 1–25 reviews; 26–50 reviews; 51–75 reviews; 76 reviews or more; ' +
          Strings.activity.legendScale(100, true),
      ),
    ).toBeTruthy();
  });

  it('Settings edits the shown language’s limits only', async () => {
    const db = await renderWith(<SettingsScreen />, { restored: true });

    expect(
      await screen.findByRole('header', { name: Strings.settings.languageHeading('Korean') }),
    ).toBeTruthy();
    const reviews = screen.getByLabelText(Strings.settings.maxReviews);
    await fireEvent.changeText(reviews, '50');
    await endEditing(reviews);

    expect(screen.getByText(Strings.settings.saved)).toBeTruthy();
    expect((await readLimits(db, 'ko')).maxReviews).toBe(50);
    expect((await readLimits(db, 'zh')).maxReviews).toBe(100);
  });

  it('Settings’ “No limit” saves no limit and disables the number', async () => {
    const db = await renderWith(<SettingsScreen />, { restored: true });

    const box = await screen.findByRole('checkbox', {
      name: Strings.settings.noLimitFor(Strings.settings.maxNewCards),
    });
    await fireEvent.press(box);
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));

    expect((await readLimits(db, 'ko')).maxNewCards).toBeNull();
    expect(screen.getByLabelText(Strings.settings.maxNewCards).props.editable).toBe(false);

    // Unticking brings back the number in the field.
    await fireEvent.press(box);
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    expect((await readLimits(db, 'ko')).maxNewCards).toBe(10);
  });

  it('Settings’ limit fields take digits only', async () => {
    const db = await renderWith(<SettingsScreen />, { restored: true });
    const reviews = await screen.findByLabelText(Strings.settings.maxReviews);

    // A minus sign, a decimal point and letters never get in, and 999 is the most.
    await fireEvent.changeText(reviews, '-5.5 x');
    expect(reviews.props.value).toBe('55');
    await fireEvent.changeText(reviews, '1234567');
    expect(reviews.props.value).toBe('999');

    // Nothing left to save is refused.
    await fireEvent.changeText(reviews, 'lots');
    expect(reviews.props.value).toBe('');
    await endEditing(reviews);
    expect(screen.getByText(Strings.settings.invalidNumber(1))).toBeTruthy();
    expect((await readLimits(db, 'ko')).maxReviews).toBe(100);
  });

  it('Settings warns when new cards are more than reviews', async () => {
    await renderWith(<SettingsScreen />, { restored: true });
    const newCards = await screen.findByLabelText(Strings.settings.maxNewCards);

    expect(screen.queryByText(Strings.settings.moreNewThanReviews(150, 100))).toBeNull();
    await fireEvent.changeText(newCards, '150');
    expect(screen.getByText(Strings.settings.moreNewThanReviews(150, 100))).toBeTruthy();
    await fireEvent.changeText(newCards, '20');
    expect(screen.queryByText(Strings.settings.moreNewThanReviews(20, 100))).toBeNull();
  });

  it('Settings cuts new cards to the review limit when a field is left', async () => {
    const db = await renderWith(<SettingsScreen />, { restored: true });
    const newCards = await screen.findByLabelText(Strings.settings.maxNewCards);
    const reviews = screen.getByLabelText(Strings.settings.maxReviews);

    // New cards above reviews: cut to reviews when the new-card field is left.
    await fireEvent.changeText(newCards, '150');
    await endEditing(newCards);
    expect(newCards.props.value).toBe('100');
    expect((await readLimits(db, 'ko')).maxNewCards).toBe(100);
    expect(screen.getByText(Strings.settings.newCutToReviews(100))).toBeTruthy();

    // Reviews lowered below new cards: new cards follow when the review field is left.
    await fireEvent.changeText(reviews, '40');
    await endEditing(reviews);
    expect(await readLimits(db, 'ko')).toEqual({ maxReviews: 40, maxNewCards: 40 });
    expect(newCards.props.value).toBe('40');
  });

  it('Settings allows 0 new cards, but not 0 reviews', async () => {
    const db = await renderWith(<SettingsScreen />, { restored: true });

    const newCards = await screen.findByLabelText(Strings.settings.maxNewCards);
    await fireEvent.changeText(newCards, '0');
    await endEditing(newCards);
    expect((await readLimits(db, 'ko')).maxNewCards).toBe(0);

    const reviews = screen.getByLabelText(Strings.settings.maxReviews);
    await fireEvent.changeText(reviews, '0');
    await endEditing(reviews);
    expect(screen.getByText(Strings.settings.invalidNumber(1))).toBeTruthy();
    expect((await readLimits(db, 'ko')).maxReviews).toBe(100);
  });
});
