import type { Database } from '@/data/database';

/** A lesson as the reader shows it: its title, language and Markdown text. */
export type LessonText = {
  id: string;
  title: string;
  unitTitle: string;
  language: string;
  /** The lesson's Markdown; '' when it has none. */
  text: string;
};

/** The lesson with `id` and its text, or null when there is no such lesson. */
export async function loadLessonText(db: Database, id: string): Promise<LessonText | null> {
  const row = await db.getFirstAsync<LessonText>(
    `SELECT l.id, l.title, l.unit_title AS unitTitle, l.language, coalesce(t.text, '') AS text
       FROM lessons l
       LEFT JOIN lesson_texts t ON t.lesson_id = l.id
      WHERE l.id = ?`,
    [id],
  );
  return row ?? null;
}
