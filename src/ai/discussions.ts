import type { Database } from '@/data/database';

export type DiscussionsSummary = { language: string; discussions: number; messages: number };

/** How many saved discussions `language` has, about its words or its lessons; null with no language. */
export async function loadDiscussionsSummary(
  db: Database,
  _now: number,
  language: string | null,
): Promise<DiscussionsSummary | null> {
  if (!language) return null;
  const row = await db.getFirstAsync<{ discussions: number; messages: number }>(
    `SELECT count(DISTINCT d.id) AS discussions, count(m.position) AS messages
       FROM discussions d
       LEFT JOIN words w ON w.id = d.word_id
       LEFT JOIN lessons l ON l.id = d.lesson_id
       LEFT JOIN discussion_messages m ON m.discussion_id = d.id
      WHERE coalesce(w.language, l.language) = ?`,
    [language],
  );
  return { language, discussions: row?.discussions ?? 0, messages: row?.messages ?? 0 };
}
