import type { Database } from '@/data/database';

import { discussionListDate } from './discussion-dates';

/**
 * What a discussion is about: a word, named by its spelling and with its translation, or a lesson,
 * by its title (and no translation).
 */
export type DiscussionSubject = {
  kind: 'word' | 'lesson';
  title: string;
  translation: string | null;
};

export type DiscussionSummary = DiscussionSubject & {
  id: number;
  messages: number;
  /** The newest message's time, or null when no message has one. */
  updatedAt: number | null;
  /** `updatedAt` as the list shows it, as of when the list was loaded ("Yesterday"). */
  when: string | null;
  /** The latest question asked, or the last message when there is none, as a preview. */
  preview: string | null;
};

export type DiscussionMessage = { role: string; content: string; createdAt: number | null };

export type Discussion = DiscussionSubject & { id: number; messages: DiscussionMessage[] };

/*
 * A word has no spelling of its own: each lesson spells and translates it (lesson_words). Its name
 * and translation are those of the first lesson that has it. A word in no lesson falls back to its
 * id, with no translation.
 */
const firstLessonWord = (column: string) => `
    (SELECT lw.${column} FROM lesson_words lw JOIN lessons wl ON wl.id = lw.lesson_id
      WHERE lw.word_id = d.word_id ORDER BY wl.position, lw.position LIMIT 1)`;

const SUBJECT = `
  CASE WHEN d.word_id IS NOT NULL THEN 'word' ELSE 'lesson' END AS kind,
  coalesce(l.title, ${firstLessonWord('text')}, d.word_id) AS title,
  nullif(trim(${firstLessonWord('translation')}), '') AS translation`;

/**
 * `language`'s saved discussions, about its words or its lessons, most recent first. Discussions
 * without message times go last, newest saved first.
 */
export async function loadDiscussionList(
  db: Database,
  now: number,
  language: string | null,
): Promise<DiscussionSummary[]> {
  if (!language) return [];
  const rows = await db.getAllAsync<Omit<DiscussionSummary, 'when'>>(
    `SELECT d.id, ${SUBJECT},
            count(m.position) AS messages,
            max(m.created_at) AS updatedAt,
            (SELECT p.content FROM discussion_messages p
              WHERE p.discussion_id = d.id AND trim(p.content) <> ''
              ORDER BY p.role = 'user' DESC, p.position DESC LIMIT 1) AS preview
       FROM discussions d
       LEFT JOIN words w ON w.id = d.word_id
       LEFT JOIN lessons l ON l.id = d.lesson_id
       LEFT JOIN discussion_messages m ON m.discussion_id = d.id
      WHERE coalesce(w.language, l.language) = ?
      GROUP BY d.id
      ORDER BY updatedAt IS NULL, updatedAt DESC, d.id DESC`,
    [language],
  );
  return rows.map((row) => ({
    ...row,
    when: row.updatedAt === null ? null : discussionListDate(row.updatedAt, now),
  }));
}

/** One discussion and its messages in order; null when there is no such discussion. */
export async function loadDiscussion(db: Database, id: number): Promise<Discussion | null> {
  const subject = await db.getFirstAsync<DiscussionSubject & { id: number }>(
    `SELECT d.id, ${SUBJECT}
       FROM discussions d
       LEFT JOIN lessons l ON l.id = d.lesson_id
      WHERE d.id = ?`,
    [id],
  );
  if (!subject) return null;
  const messages = await db.getAllAsync<DiscussionMessage>(
    `SELECT role, content, created_at AS createdAt
       FROM discussion_messages
      WHERE discussion_id = ?
      ORDER BY position`,
    [id],
  );
  return { ...subject, messages };
}

/**
 * The list's search: `language`'s discussions matching `query`, best match first (see
 * `searchDiscussions`), or all of them, newest first, for an empty query. `total` is how many
 * the language has, to tell "none yet" from "none match".
 */
export async function loadDiscussionSearch(
  db: Database,
  now: number,
  language: string | null,
  query: string,
): Promise<{ total: number; discussions: DiscussionSummary[] }> {
  const all = await loadDiscussionList(db, now, language);
  return { total: all.length, discussions: await searchDiscussions(db, all, query.trim()) };
}

/** Deletes a discussion and its messages. */
export async function deleteDiscussion(db: Database, id: number): Promise<void> {
  // Messages go with it (ON DELETE CASCADE).
  await db.runAsync('DELETE FROM discussions WHERE id = ?', [id]);
}

/** A discussion listed as related to another, and whether its word is spelled the same. */
export type RelatedDiscussion = { discussion: DiscussionSummary; sameSpelling: boolean };

/** At most this many related discussions are listed. */
const RELATED_LIMIT = 30;

/**
 * What the related-discussions sheet lists for discussion `id`, as lingua_srs's Related
 * discussions panel did. While `query` is still `suggestedQuery` (the discussion's title, which
 * the search box starts with), it starts with the discussions about other words spelled the same,
 * then adds what the search finds. Any other query is a plain search, and an empty one lists
 * everything, newest first. The discussion itself and empty ones are never listed, nor ones in
 * other languages.
 *
 * lingua_srs also matched similar spellings and meanings; that needs LanguageSupport.
 */
export async function loadRelatedDiscussions(
  db: Database,
  now: number,
  id: number,
  query: string,
  suggestedQuery: string,
): Promise<RelatedDiscussion[]> {
  const language = await discussionLanguage(db, id);
  if (!language) return [];
  const others = (await loadDiscussionList(db, now, language)).filter(
    (discussion) => discussion.id !== id && discussion.messages > 0,
  );

  const result: RelatedDiscussion[] = [];
  const listed = new Set<number>();
  const q = query.trim();
  if (q === suggestedQuery.trim()) {
    const same = new Set(
      (
        await db.getAllAsync<{ id: number }>(
          `SELECT DISTINCT other.id
             FROM discussions d
             JOIN lesson_words mine ON mine.word_id = d.word_id
             JOIN lesson_words theirs ON theirs.text = mine.text AND theirs.word_id <> mine.word_id
             JOIN discussions other ON other.word_id = theirs.word_id
            WHERE d.id = ?`,
          [id],
        )
      ).map((row) => row.id),
    );
    for (const discussion of others) {
      if (!same.has(discussion.id)) continue;
      result.push({ discussion, sameSpelling: true });
      listed.add(discussion.id);
    }
  }
  for (const discussion of await searchDiscussions(db, others, q)) {
    if (result.length >= RELATED_LIMIT) break;
    if (listed.has(discussion.id)) continue;
    result.push({ discussion, sameSpelling: false });
    listed.add(discussion.id);
  }
  return result;
}

/** The language of the word or lesson a discussion is about; null when there is no such one. */
async function discussionLanguage(db: Database, id: number): Promise<string | null> {
  const row = await db.getFirstAsync<{ language: string | null }>(
    `SELECT coalesce(w.language, l.language) AS language
       FROM discussions d
       LEFT JOIN words w ON w.id = d.word_id
       LEFT JOIN lessons l ON l.id = d.lesson_id
      WHERE d.id = ?`,
    [id],
  );
  return row?.language ?? null;
}

/**
 * `discussions` matching `query`, best match first and newest first among equals; all of them,
 * newest first, for an empty query. Ignoring case (of ASCII letters, as SQLite's lower() does), a
 * word spelled as the query or a lesson titled so ranks first, then one whose spelling or title
 * has it, then a translation that has it, then something said in the discussion.
 */
async function searchDiscussions(
  db: Database,
  discussions: DiscussionSummary[],
  query: string,
): Promise<DiscussionSummary[]> {
  if (!query || discussions.length === 0) return discussions;
  const ids = discussions.map((discussion) => discussion.id);
  const rows = await db.getAllAsync<{ id: number; score: number }>(
    `WITH q(text) AS (SELECT lower(?)),
     names AS (
       SELECT d.id, lower(lw.text) AS name FROM discussions d
         JOIN lesson_words lw ON lw.word_id = d.word_id
       UNION ALL
       SELECT d.id, lower(l.title) FROM discussions d JOIN lessons l ON l.id = d.lesson_id
     )
     SELECT d.id,
            CASE
              WHEN EXISTS (SELECT 1 FROM names n, q WHERE n.id = d.id AND n.name = q.text) THEN 4
              WHEN EXISTS (SELECT 1 FROM names n, q WHERE n.id = d.id AND instr(n.name, q.text) > 0)
                THEN 3
              WHEN EXISTS (SELECT 1 FROM lesson_words lw, q
                            WHERE lw.word_id = d.word_id
                              AND instr(lower(lw.translation), q.text) > 0) THEN 2
              WHEN EXISTS (SELECT 1 FROM discussion_messages m, q
                            WHERE m.discussion_id = d.id AND instr(lower(m.content), q.text) > 0)
                THEN 1
              ELSE 0
            END AS score
       FROM discussions d
      WHERE d.id IN (${ids.map(() => '?').join(', ')})`,
    [query, ...ids],
  );
  const score = new Map(rows.map((row) => [row.id, row.score]));
  // Array.prototype.sort is stable, so equal scores keep the newest-first order.
  return discussions
    .filter((discussion) => (score.get(discussion.id) ?? 0) > 0)
    .sort((a, b) => score.get(b.id)! - score.get(a.id)!);
}
