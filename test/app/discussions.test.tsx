import { fireEvent, screen } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';

import DiscussionScreen from '@/app/discussions/[id]';
import DiscussionsLayout from '@/app/discussions/_layout';
import DiscussionsScreen from '@/app/discussions/index';
import { restoreBackup } from '@/backup/restore';
import { Strings } from '@/constants/strings';
import { DatabaseProvider } from '@/data/context';

import { legacyBackupJson } from '../fixtures/legacy';
import { migratedDatabase } from '../support/node-database';

/*
 * The Discussions tab with its stack, list and opened discussion, on expo-router's test router.
 * Kept apart from screens.test.tsx: the test router's state outlives a test, and slowed the
 * screens rendered after it there.
 */

const NOW = Date.parse('2026-11-28T12:00:00.000Z');

beforeEach(() => jest.spyOn(Date, 'now').mockReturnValue(NOW));
afterEach(() => jest.restoreAllMocks());

describe('Discussions', () => {
  it('opens a discussion and shows its messages as Markdown', async () => {
    const db = await migratedDatabase();
    await restoreBackup(db, legacyBackupJson(), NOW);
    await db.runAsync(
      "UPDATE discussion_messages SET content = 'Because **밥** means `rice`.' WHERE content = 'Because…'",
      [],
    );
    await renderRouter(
      {
        'discussions/_layout': DiscussionsLayout,
        'discussions/index': DiscussionsScreen,
        'discussions/[id]': DiscussionScreen,
      },
      {
        initialUrl: '/discussions',
        wrapper: ({ children }) => <DatabaseProvider db={db}>{children}</DatabaseProvider>,
      },
    );

    await fireEvent.press(
      await screen.findByRole('link', { name: Strings.discussions.rowLabel('Word', '밥', 4) }),
    );

    expect(screen).toHavePathname('/discussions/1');
    // Messages in order, each with who wrote it.
    expect(await screen.findByText('And in s1?')).toBeTruthy();
    const texts = ['And in s1?', 'Like this.', 'Why 밥?'];
    for (const text of texts) expect(screen.getByText(text)).toBeTruthy();
    expect(screen.getAllByText(/^You · /)).toHaveLength(2);
    expect(screen.getAllByText(/^AI · /)).toHaveLength(2);
    // Markdown: bold and inline code are their own text runs, without their marks.
    expect(screen.getByText('밥')).toBeTruthy();
    expect(screen.getByText('rice')).toBeTruthy();
    expect(screen.queryByText(/\*\*/)).toBeNull();
  });

  it('says when an opened discussion is gone', async () => {
    const db = await migratedDatabase();
    await renderRouter(
      { 'discussions/_layout': DiscussionsLayout, 'discussions/[id]': DiscussionScreen },
      {
        initialUrl: '/discussions/42',
        wrapper: ({ children }) => <DatabaseProvider db={db}>{children}</DatabaseProvider>,
      },
    );

    expect(await screen.findByText(Strings.discussions.notFound)).toBeTruthy();
  });
});
