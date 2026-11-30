import { act, fireEvent, screen, within } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';

import DiscussionScreen from '@/app/discussions/[id]';
import DiscussionsLayout from '@/app/discussions/_layout';
import DiscussionsScreen from '@/app/discussions/index';
import { restoreBackup } from '@/backup/restore';
import { ConfirmProvider } from '@/components/confirm-dialog';
import { Strings } from '@/constants/strings';
import { DatabaseProvider } from '@/data/context';

import { legacyBackupJson } from '../fixtures/legacy';
import { migratedDatabase } from '../support/node-database';
import { swipeableMethods } from '../swipeable-mock';

/*
 * The Discussions tab with its stack, list and opened discussion, on expo-router's test router.
 * Kept apart from screens.test.tsx: the test router's state outlives a test, and slowed the
 * screens rendered after it there.
 */

const NOW = Date.parse('2026-11-28T12:00:00.000Z');

beforeEach(() => jest.spyOn(Date, 'now').mockReturnValue(NOW));
afterEach(() => jest.restoreAllMocks());

/** The restored backup, plus a second Korean word spelled 밥 (another meaning) with a discussion. */
async function restored() {
  const db = await migratedDatabase();
  await restoreBackup(db, legacyBackupJson(), NOW);
  await db.runAsync("INSERT INTO words (id, language) VALUES ('w-bap-2', 'ko')", []);
  await db.runAsync(
    `INSERT INTO lesson_words (lesson_id, word_id, position, text, translation)
     VALUES ('lesson-ko', 'w-bap-2', 9, '밥', 'meal')`,
    [],
  );
  await db.runAsync("INSERT INTO discussions (id, word_id) VALUES (50, 'w-bap-2')", []);
  await db.runAsync(
    `INSERT INTO discussion_messages (discussion_id, position, role, content, created_at)
     VALUES (50, 0, 'user', 'Is a meal 밥 too?', ?)`,
    [Date.parse('2026-11-27T10:00:00.000Z')],
  );
  return db;
}

async function renderTab(db: Awaited<ReturnType<typeof migratedDatabase>>, initialUrl: string) {
  await renderRouter(
    {
      'discussions/_layout': DiscussionsLayout,
      'discussions/index': DiscussionsScreen,
      'discussions/[id]': DiscussionScreen,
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

/** The opened discussion's header title: a prop of the native header, which shows no text in Jest. */
async function headerTitle() {
  let header = await screen.findByRole('button', { name: Strings.menu.more });
  while (header.props.title === undefined) header = header.parent!;
  return header.props.title;
}

/** Opens the opened discussion's More menu, and picks the item named `item`. */
async function fromMenu(item: string) {
  await fireEvent.press(await screen.findByRole('button', { name: Strings.menu.more }));
  await fireEvent.press(await screen.findByRole('menuitem', { name: item }));
}

/**
 * Answers the open "Delete this discussion?" dialog with the button named `answer`, and returns
 * the dialog's text.
 */
async function answerDelete(answer: string) {
  const title = await screen.findByRole('header', { name: Strings.discussions.deleteTitle });
  let dialog = title.parent!;
  while (!within(dialog).queryByRole('button', { name: answer })) dialog = dialog.parent!;
  const text = within(dialog)
    .getAllByText(/./)
    .map((node) => node.props.children)
    .filter((child) => typeof child === 'string');
  await fireEvent.press(within(dialog).getByRole('button', { name: answer }));
  return text;
}

/**
 * Waits for the delete and the reloads it starts. renderRouter turns on Jest's fake timers, so
 * this moves them on, letting promises settle in between.
 */
const settle = () => act(() => jest.advanceTimersByTimeAsync(50));

const ricePlain = Strings.discussions.rowLabel('Word', '밥', 4);
const meal = Strings.discussions.rowLabel('Word', '밥', 1);

describe('Discussions', () => {
  it('opens a discussion at its latest message, and shows every message as Markdown', async () => {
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
        wrapper: ({ children }) => (
          <ConfirmProvider>
            <DatabaseProvider db={db}>{children}</DatabaseProvider>
          </ConfirmProvider>
        ),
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

    // It opens at the end: an inverted list, newest message first, so the latest shows at the
    // bottom without scrolling.
    let list = screen.getByText('Like this.');
    while (list.props.inverted === undefined) list = list.parent!;
    expect(list.props.inverted).toBe(true);
    expect(list.props.data.map((message: { content: string }) => message.content)).toEqual([
      'Because **밥** means `rice`.',
      'Why _this_ word?',
      'Like this.',
      'And in s1?',
    ]);
  });

  it('deletes a discussion from its More menu, once confirmed, and goes back to the list', async () => {
    const db = await restored();
    await renderTab(db, '/discussions');
    await fireEvent.press(await screen.findByRole('link', { name: ricePlain }));

    await fromMenu(Strings.discussions.delete);
    expect(await answerDelete(Strings.confirm.cancel)).toEqual([
      Strings.discussions.deleteTitle,
      Strings.discussions.deleteMessage('밥'),
      Strings.confirm.cancel,
      Strings.discussions.delete,
    ]);
    await settle();
    expect(screen.queryByRole('header', { name: Strings.discussions.deleteTitle })).toBeNull();
    // Cancelled: still there.
    expect(screen).toHavePathname('/discussions/1');

    // The menu closed when its item was picked.
    expect(screen.queryByRole('menuitem', { name: Strings.discussions.delete })).toBeNull();

    await fromMenu(Strings.discussions.delete);
    await answerDelete(Strings.discussions.delete);
    await settle();

    expect(screen).toHavePathname('/discussions');
    expect(await screen.findByRole('link', { name: meal })).toBeTruthy();
    expect(screen.queryByRole('link', { name: ricePlain })).toBeNull();
    const left = await db.getFirstAsync<{ n: number }>(
      'SELECT count(*) AS n FROM discussion_messages WHERE discussion_id = 1',
      [],
    );
    expect(left?.n).toBe(0);
  });

  it('says when deleting fails, in a notice, and keeps the discussion', async () => {
    const db = await restored();
    await renderTab(db, '/discussions/1');
    jest.spyOn(db, 'runAsync').mockRejectedValueOnce(new Error('disk full'));

    await fromMenu(Strings.discussions.delete);
    await answerDelete(Strings.discussions.delete);
    await settle();
    expect(
      await screen.findByRole('header', { name: Strings.discussions.deleteFailedTitle }),
    ).toBeTruthy();
    expect(screen.getByText(Strings.discussions.deleteFailed('disk full'))).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: Strings.confirm.ok }));
    await settle();

    expect(screen).toHavePathname('/discussions/1');
    const left = await db.getFirstAsync<{ n: number }>(
      'SELECT count(*) AS n FROM discussions WHERE id = 1',
      [],
    );
    expect(left?.n).toBe(1);
  });

  it('deletes a discussion from its swiped row, and closes the row when cancelled', async () => {
    const db = await restored();
    await renderTab(db, '/discussions');
    await screen.findByRole('link', { name: ricePlain });
    // The stand-in for the swipeable row shows each row's Delete; the first is the newest, 밥 (meal).
    const deleteMeal = () => screen.getAllByRole('button', { name: Strings.discussions.delete })[0];

    await fireEvent.press(deleteMeal());
    await answerDelete(Strings.confirm.cancel);
    await settle();
    expect(swipeableMethods.close).toHaveBeenCalled();
    expect(screen.getByRole('link', { name: meal })).toBeTruthy();

    await fireEvent.press(deleteMeal());
    await answerDelete(Strings.discussions.delete);
    await settle();
    expect(screen.queryByRole('link', { name: meal })).toBeNull();
    expect(screen.getByRole('link', { name: ricePlain })).toBeTruthy();
  });

  it('offers screen readers Delete on a row, since they cannot swipe it', async () => {
    const db = await restored();
    await renderTab(db, '/discussions');
    const row = await screen.findByRole('link', { name: meal });
    expect(row.props.accessibilityActions).toEqual([
      { name: 'delete', label: Strings.discussions.delete },
    ]);

    await fireEvent(row, 'accessibilityAction', { nativeEvent: { actionName: 'delete' } });
    await answerDelete(Strings.discussions.delete);
    await settle();
    expect(screen.queryByRole('link', { name: meal })).toBeNull();
  });

  it('lists related discussions, starting with words spelled the same, and opens one', async () => {
    const db = await restored();
    await renderTab(db, '/discussions/1');

    await fromMenu(Strings.discussions.related);
    // The search starts with the word, so the other 밥 is there without typing.
    const search = await screen.findByLabelText(Strings.discussions.relatedSearch);
    expect(search.props.value).toBe('밥');
    expect(await screen.findByText(Strings.discussions.sameSpelling)).toBeTruthy();
    const other = screen.getByRole('button', { name: meal });

    // Editing the query searches instead: nothing else in Korean says "meal" but its translation.
    await fireEvent.changeText(search, 'nothing like it');
    expect(await screen.findByText(Strings.discussions.noMatch('nothing like it'))).toBeTruthy();
    await fireEvent.changeText(search, '밥');
    await fireEvent.press(await screen.findByRole('button', { name: meal }));

    // Opened on top: Back comes back to the first one.
    expect(screen).toHavePathname('/discussions/50');
    expect(await screen.findByText('Is a meal 밥 too?')).toBeTruthy();
    expect(other).toBeTruthy();
  });

  it('says when nothing is related yet', async () => {
    const db = await restored();
    // The Chinese lesson's discussion: no word is spelled like a lesson, and its title is nowhere.
    const id = (await db.getFirstAsync<{ id: number }>(
      "SELECT id FROM discussions WHERE lesson_id = 'lesson-zh-1'",
      [],
    ))!.id;
    await renderTab(db, `/discussions/${id}`);

    // The More button shows ⋮, and screen readers hear "More". Tapping outside its menu closes
    // it, with nothing picked.
    const more = await screen.findByRole('button', { name: Strings.menu.more });
    expect(more).not.toHaveTextContent(Strings.menu.more);
    await fireEvent.press(more);
    expect(await screen.findByRole('menuitem', { name: Strings.discussions.related })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: Strings.menu.close }));
    expect(screen.queryByRole('menuitem', { name: Strings.discussions.related })).toBeNull();

    await fromMenu(Strings.discussions.related);
    expect(await screen.findByText(Strings.discussions.noRelated)).toBeTruthy();
    await fireEvent.press(screen.getAllByRole('button', { name: Strings.discussions.close })[0]);
    expect(screen.queryByText(Strings.discussions.noRelated)).toBeNull();
  });

  it("titles a word's discussion by its spelling alone, and a lesson's after Lesson", async () => {
    const db = await restored();
    await renderTab(db, '/discussions/1');
    expect(await headerTitle()).toBe('밥');

    const lesson = (await db.getFirstAsync<{ id: number }>(
      "SELECT id FROM discussions WHERE lesson_id = 'lesson-zh-1'",
      [],
    ))!.id;
    await renderTab(db, `/discussions/${lesson}`);
    expect(await headerTitle()).toBe('Lesson: HSK 1');
  });

  it('says when an opened discussion is gone', async () => {
    const db = await migratedDatabase();
    await renderRouter(
      { 'discussions/_layout': DiscussionsLayout, 'discussions/[id]': DiscussionScreen },
      {
        initialUrl: '/discussions/42',
        wrapper: ({ children }) => (
          <ConfirmProvider>
            <DatabaseProvider db={db}>{children}</DatabaseProvider>
          </ConfirmProvider>
        ),
      },
    );

    expect(await screen.findByText(Strings.discussions.notFound)).toBeTruthy();
  });
});
