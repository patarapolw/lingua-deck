import { render, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import ActivityScreen from '@/app/activity';
import LessonsScreen from '@/app/index';
import SettingsScreen from '@/app/settings';
import { restoreLegacyBackup } from '@/backup/restore';
import { Strings } from '@/constants/strings';
import { DatabaseProvider } from '@/data/context';

import { legacyBackupJson } from '../fixtures/legacy';
import { migratedDatabase } from '../support/node-database';

const NOW = Date.parse('2026-11-28T12:00:00.000Z');

// Screens load with Date.now(); pin it so what is due doesn't depend on when the tests run.
beforeEach(() => jest.spyOn(Date, 'now').mockReturnValue(NOW));
afterEach(() => jest.restoreAllMocks());

async function renderWith(element: ReactElement, { restored }: { restored: boolean }) {
  const db = await migratedDatabase();
  if (restored) await restoreLegacyBackup(db, legacyBackupJson(), NOW);
  await render(<DatabaseProvider db={db}>{element}</DatabaseProvider>);
}

describe('with no data', () => {
  it.each([
    ['Lessons', LessonsScreen, Strings.lessons.title, Strings.lessons.empty],
    ['Activity', ActivityScreen, Strings.activity.title, Strings.activity.empty],
  ])('%s shows its title and how to start', async (_name, Component, title, empty) => {
    await renderWith(<Component />, { restored: false });

    expect(screen.getByRole('header', { name: title })).toBeTruthy();
    expect(await screen.findByText(empty)).toBeTruthy();
  });

  it('Settings offers the restore', async () => {
    await renderWith(<SettingsScreen />, { restored: false });

    expect(screen.getByRole('header', { name: Strings.settings.restoreHeading })).toBeTruthy();
    expect(screen.getByRole('button', { name: Strings.settings.restoreButton })).toBeTruthy();
  });
});

describe('after a restore', () => {
  it('Lessons lists the lessons under their folders, with what is due', async () => {
    await renderWith(<LessonsScreen />, { restored: true });

    expect(await screen.findByRole('header', { name: 'Unit 1' })).toBeTruthy();
    expect(screen.getByRole('header', { name: 'HSK 1' })).toBeTruthy();
    // Both of the Korean lesson's studied cards are due by now.
    expect(screen.getByLabelText(Strings.lessons.rowLabel('Unit 1: Food', 2, 0))).toBeTruthy();
    expect(screen.getByLabelText(Strings.lessons.rowLabel('HSK 1', 0, 2))).toBeTruthy();
  });

  it('Activity shows each language and the history', async () => {
    await renderWith(<ActivityScreen />, { restored: true });

    expect(await screen.findByText('KO')).toBeTruthy();
    expect(screen.getByText('ZH')).toBeTruthy();
    expect(screen.getByRole('header', { name: Strings.activity.history })).toBeTruthy();
  });
});
