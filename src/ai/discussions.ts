import type { Database } from '@/data/database';

/** What a discussion is about: a word, named by its spelling, or a lesson, by its title. */
export type DiscussionSubject = { kind: 'word' | 'lesson'; title: string };

export type DiscussionSummary = DiscussionSubject & {
  id: number;
  messages: number;
  /** The newest message's time, or null when no message has one. */
  updatedAt: number | null;
  /** The first question asked, as a preview. */
  firstQuestion: string | null;
};

export type DiscussionMessage = { role: string; content: string; createdAt: number | null };

export type Discussion = DiscussionSubject & { id: number; messages: DiscussionMessage[] };

/*
 * A word has no spelling of its own: each lesson spells it (lesson_words.text). Its name is the
 * spelling in the first lesson that has it. A word in no lesson falls back to its id.
 */
const SUBJECT = `
  CASE WHEN d.word_id IS NOT NULL THEN 'word' ELSE 'lesson' END AS kind,
  coalesce(
    l.title,
    (SELECT lw.text FROM lesson_words lw JOIN lessons wl ON wl.id = lw.lesson_id
      WHERE lw.word_id = d.word_id ORDER BY wl.position, lw.position LIMIT 1),
    d.word_id
  ) AS title`;

/**
 * `language`'s saved discussions, about its words or its lessons, most recent first. Discussions
 * without message times go last, newest saved first.
 */
export async function loadDiscussionList(
  db: Database,
  _now: number,
  language: string | null,
): Promise<DiscussionSummary[]> {
  if (!language) return [];
  return db.getAllAsync<DiscussionSummary>(
    `SELECT d.id, ${SUBJECT},
            count(m.position) AS messages,
            max(m.created_at) AS updatedAt,
            (SELECT q.content FROM discussion_messages q
              WHERE q.discussion_id = d.id AND q.role = 'user'
              ORDER BY q.position LIMIT 1) AS firstQuestion
       FROM discussions d
       LEFT JOIN words w ON w.id = d.word_id
       LEFT JOIN lessons l ON l.id = d.lesson_id
       LEFT JOIN discussion_messages m ON m.discussion_id = d.id
      WHERE coalesce(w.language, l.language) = ?
      GROUP BY d.id
      ORDER BY updatedAt IS NULL, updatedAt DESC, d.id DESC`,
    [language],
  );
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
