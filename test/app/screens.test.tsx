import { act, fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { Linking } from 'react-native';

import ActivityScreen from '@/app/activity';
import DiscussionsScreen from '@/app/discussions';
import LessonsScreen from '@/app/index';
import SettingsScreen from '@/app/settings';
import { restoreBackup } from '@/backup/restore';
import { Strings } from '@/constants/strings';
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
  await render(<DatabaseProvider db={db}>{element}</DatabaseProvider>);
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
      <DatabaseProvider db={db}>
        <SettingsScreen />
      </DatabaseProvider>,
    );

    expect(await screen.findByRole('button', { name: /^Back up to / })).toBeTruthy();
    expect(screen.getByRole('button', { name: Strings.settings.backupChooseOther })).toBeTruthy();
    expect(screen.queryByRole('button', { name: Strings.settings.backupButton })).toBeNull();
  });
});

describe('after a restore', () => {
  it('Discussions counts the language’s saved discussions', async () => {
    await renderWith(<DiscussionsScreen />, { restored: true });

    // Korean has one: a word’s two old threads joined, four messages.
    expect(await screen.findByText(Strings.discussions.saved(1, 4))).toBeTruthy();
    await pickLanguage('Chinese');
    expect(await screen.findByText(Strings.discussions.saved(1, 1))).toBeTruthy();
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

  it('Settings refuses a limit that isn’t a whole number', async () => {
    const db = await renderWith(<SettingsScreen />, { restored: true });

    const reviews = await screen.findByLabelText(Strings.settings.maxReviews);
    await fireEvent.changeText(reviews, 'lots');
    await endEditing(reviews);

    expect(screen.getByText(Strings.settings.invalidNumber)).toBeTruthy();
    expect((await readLimits(db, 'ko')).maxReviews).toBe(100);
  });
});
