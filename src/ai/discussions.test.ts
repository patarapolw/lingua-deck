import { migratedDatabase } from '../../test/support/node-database';
import {
  deleteDiscussion,
  loadDiscussion,
  loadDiscussionSearch,
  loadRelatedDiscussions,
} from './discussions';

const NOW = Date.parse('2026-11-30T12:00:00.000Z');

/*
 * A lesson in language "xx" (an invented code) with four words: two spelled "bae" (boat and
 * pear), "bap" (rice) and "babo" (fool), and a word in another language also spelled "bae".
 */
async function seeded() {
  const db = await migratedDatabase();
  const run = (sql: string, params: (string | number)[] = []) => db.runAsync(sql, params);
  await run(
    `INSERT INTO lessons (id, title, language, native_language, position) VALUES
       ('l1', 'Food and boats', 'xx', 'en', 0), ('l2', 'Elsewhere', 'yy', 'en', 1)`,
  );
  await run(
    `INSERT INTO words (id, language) VALUES
       ('boat', 'xx'), ('pear', 'xx'), ('rice', 'xx'), ('fool', 'xx'), ('other', 'yy')`,
  );
  await run(
    `INSERT INTO lesson_words (lesson_id, word_id, position, text, translation) VALUES
       ('l1', 'boat', 0, 'bae', 'boat'), ('l1', 'pear', 1, 'bae', 'pear'),
       ('l1', 'rice', 2, 'bap', 'rice'), ('l1', 'fool', 3, 'babo', 'fool'),
       ('l2', 'other', 0, 'bae', 'belly')`,
  );
  // Newest first: boat, rice, pear, fool, the lesson; then other, and an empty one.
  const discussions: [number, string, string | null, string, number][] = [
    [1, 'boat', null, 'Is bae a boat?', 50],
    [2, 'pear', null, 'Is this the fruit?', 30],
    [3, 'rice', null, 'What about rice and boats?', 40],
    [4, 'fool', null, 'Rude?', 20],
    [5, '', 'l1', 'More words like bae?', 10],
    [6, 'other', null, 'Bae here?', 60],
  ];
  for (const [id, word, lesson, question, minute] of discussions) {
    if (lesson) await run('INSERT INTO discussions (id, lesson_id) VALUES (?, ?)', [id, lesson]);
    else await run('INSERT INTO discussions (id, word_id) VALUES (?, ?)', [id, word]);
    await run(
      `INSERT INTO discussion_messages (discussion_id, position, role, content, created_at)
       VALUES (?, 0, 'user', ?, ?)`,
      [id, question, NOW - (100 - minute) * 60_000],
    );
  }
  // An empty discussion about rice's lesson word: never listed.
  await run("INSERT INTO words (id, language) VALUES ('empty', 'xx')");
  await run(
    `INSERT INTO lesson_words (lesson_id, word_id, position, text) VALUES ('l1', 'empty', 4, 'bae')`,
  );
  await run("INSERT INTO discussions (id, word_id) VALUES (7, 'empty')");
  return db;
}

const titles = (related: Awaited<ReturnType<typeof loadRelatedDiscussions>>) =>
  related.map(({ discussion, sameSpelling }) => `${discussion.title}${sameSpelling ? '=' : ''}`);

describe('deleteDiscussion', () => {
  it('deletes the discussion and its messages, and nothing else', async () => {
    const db = await seeded();
    await deleteDiscussion(db, 1);

    expect(await loadDiscussion(db, 1)).toBeNull();
    const left = await db.getFirstAsync<{ n: number }>(
      'SELECT count(*) AS n FROM discussion_messages WHERE discussion_id = 1',
      [],
    );
    expect(left?.n).toBe(0);
    expect((await loadDiscussion(db, 2))?.messages).toHaveLength(1);
  });
});

describe('loadRelatedDiscussions', () => {
  it('starts with other words spelled the same, then what the search for the word finds', async () => {
    const db = await seeded();
    // From "bae" (boat): pear is spelled the same. The lesson's discussion says "bae"; rice's
    // doesn't. Not itself, the other language's "bae", or the empty discussion.
    expect(titles(await loadRelatedDiscussions(db, NOW, 1, 'bae', 'bae'))).toEqual([
      'bae=',
      'Food and boats',
    ]);
  });

  it('is a plain search once the query is edited, best match first', async () => {
    const db = await seeded();
    // "ba": every spelling has it (babo and bap are newer than pear); the lesson title doesn't.
    expect(titles(await loadRelatedDiscussions(db, NOW, 1, 'ba', 'bae'))).toEqual([
      'bap',
      'bae',
      'babo',
      'Food and boats',
    ]);
    // "Boat": the lesson title has it (any case), then rice's question does; pear isn't listed
    // as spelled the same any more.
    expect(titles(await loadRelatedDiscussions(db, NOW, 2, 'Boat', 'bae'))).toEqual([
      'Food and boats',
      'bae',
      'bap',
    ]);
    // A translation: "fool".
    expect(titles(await loadRelatedDiscussions(db, NOW, 1, 'fool', 'bae'))).toEqual(['babo']);
    expect(await loadRelatedDiscussions(db, NOW, 1, 'nothing like it', 'bae')).toEqual([]);
  });

  it('lists everything else in the language, newest first, for an empty query', async () => {
    const db = await seeded();
    expect(titles(await loadRelatedDiscussions(db, NOW, 1, '  ', 'bae'))).toEqual([
      'bap',
      'bae',
      'babo',
      'Food and boats',
    ]);
  });

  it('suggests nothing spelled the same for a lesson, but still searches', async () => {
    const db = await seeded();
    expect(
      titles(await loadRelatedDiscussions(db, NOW, 5, 'Food and boats', 'Food and boats')),
    ).toEqual([]);
    expect(titles(await loadRelatedDiscussions(db, NOW, 5, 'bae', 'Food and boats'))).toEqual([
      'bae',
      'bae',
    ]);
  });

  it('lists nothing for a discussion that is gone', async () => {
    const db = await seeded();
    expect(await loadRelatedDiscussions(db, NOW, 42, 'bae', 'bae')).toEqual([]);
  });
});

describe('loadDiscussionSearch', () => {
  it('lists the language’s discussions newest first, or the best matches for a query', async () => {
    const db = await seeded();
    const search = async (query: string) => {
      const { total, discussions } = await loadDiscussionSearch(db, NOW, 'xx', query);
      return { total, titles: discussions.map((discussion) => discussion.title) };
    };

    // Empty ones too: the list shows every discussion.
    expect(await search('')).toEqual({
      total: 6,
      titles: ['bae', 'bap', 'bae', 'babo', 'Food and boats', 'bae'],
    });
    // Spelled so first, then lessons titled with it, then what was said.
    expect(await search(' bae ')).toEqual({
      total: 6,
      titles: ['bae', 'bae', 'bae', 'Food and boats'],
    });
    expect(await search('fruit')).toEqual({ total: 6, titles: ['bae'] });
    expect(await search('nothing like it')).toEqual({ total: 6, titles: [] });
    expect(await loadDiscussionSearch(db, NOW, null, 'bae')).toEqual({ total: 0, discussions: [] });
  });
});
