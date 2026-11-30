import { fireEvent, screen } from '@testing-library/react-native';
import { FlatList } from 'react-native';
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
  it('opens a discussion at its latest message, and shows every message as Markdown', async () => {
    const toEnd = jest.spyOn(FlatList.prototype, 'scrollToEnd').mockImplementation(() => {});
    const db = await migratedDatabase();
    await restoreBackup(db, legacyBackupJson(), NOW);
    await db.runAsync(
      "UPDATE discussion_messages SET content = 'Because **밥** means `rice`.' WHERE content = 'Because…'",
      [],
    );
    await db.runAsync(
      "UPDATE discussion_messages SET content = 'Why _this_ word?' WHERE content = 'Why 밥?'",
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
    // Messages in order. Only the learner's show their time, read out with who wrote it; no
    // message names its author on screen.
    expect(await screen.findByText('And in s1?')).toBeTruthy();
    for (const text of ['And in s1?', 'Like this.']) expect(screen.getByText(text)).toBeTruthy();
    expect(screen.getAllByLabelText(/^You, /)).toHaveLength(2);
    expect(screen.queryByLabelText(/^AI, /)).toBeNull();
    expect(screen.queryByText(/^(You|AI)/)).toBeNull();
    // A plain date with the time, not "n days ago".
    const asked = Date.parse('2026-11-19T10:00:00.000Z');
    expect(screen.getByLabelText(Strings.discussions.messageLabel('You', asked))).toHaveTextContent(
      Strings.discussions.messageTime(asked),
    );
    // Markdown, in answers and in the learner's own questions alike: bold, italic and inline code
    // are their own text runs, without their marks.
    expect(screen.getByText('밥')).toBeTruthy();
    expect(screen.getByText('rice')).toBeTruthy();
    expect(screen.getByText('this')).toBeTruthy();
    expect(screen.queryByText(/\*\*|_this_/)).toBeNull();

    // It opens at the end, and follows the content as it renders, until the learner scrolls.
    let list = screen.getByText('Like this.');
    while (!list.props.onContentSizeChange) list = list.parent!;
    await fireEvent(list, 'contentSizeChange', 400, 2000);
    expect(toEnd).toHaveBeenCalledWith({ animated: false });
    toEnd.mockClear();
    await fireEvent(list, 'scrollBeginDrag');
    await fireEvent(list, 'contentSizeChange', 400, 2400);
    expect(toEnd).not.toHaveBeenCalled();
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
