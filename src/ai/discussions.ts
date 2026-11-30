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
