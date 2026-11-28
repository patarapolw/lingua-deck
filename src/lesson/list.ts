import type { Database } from '@/data/database';
import { readSetting } from '@/data/settings';
import { lessonCounts, type StudyCounts } from '@/study/counts';

export type LessonSummary = StudyCounts & {
  id: string;
  title: string;
  unitTitle: string;
  language: string;
  position: number;
  words: number;
};

/** The lesson list: folders (one per unit title) and lessons outside any folder, in order. */
export type LessonListItem =
  | { kind: 'folder'; title: string; lessons: LessonSummary[] }
  | { kind: 'lesson'; lesson: LessonSummary };

/**
 * Orders lessons as the old app's lesson tree did. `order` holds positions under
 * `folder:<unit title in lowercase>` and `lesson:<id>`; folders and lessons outside a folder
 * share the top level. Anything without a position keeps the lessons' own order, after the
 * ones that have one.
 */
export function buildLessonList(
  lessons: LessonSummary[],
  order: Record<string, number>,
): LessonListItem[] {
  const rank = (key: string, fallback: number) =>
    typeof order[key] === 'number' ? order[key] : Number.MAX_SAFE_INTEGER / 2 + fallback;
  const byPosition = [...lessons].sort((a, b) => a.position - b.position);

  const folders = new Map<string, LessonSummary[]>();
  const top: { item: LessonListItem; rank: number }[] = [];
  for (const lesson of byPosition) {
    const title = lesson.unitTitle.trim();
    if (!title) {
      top.push({
        item: { kind: 'lesson', lesson },
        rank: rank(`lesson:${lesson.id}`, lesson.position),
      });
      continue;
    }
    const folder = folders.get(title);
    if (folder) {
      folder.push(lesson);
      continue;
    }
    const members = [lesson];
    folders.set(title, members);
    top.push({
      item: { kind: 'folder', title, lessons: members },
      rank: rank(`folder:${title.toLowerCase()}`, lesson.position),
    });
  }
  for (const members of folders.values()) {
    members.sort((a, b) => rank(`lesson:${a.id}`, a.position) - rank(`lesson:${b.id}`, b.position));
  }
  // Array.prototype.sort is stable, so equal ranks keep the lessons' order.
  return top.sort((a, b) => a.rank - b.rank).map(({ item }) => item);
}

/** `language`'s lessons with their word counts and what is due now, in the lesson list's order. */
export async function loadLessonList(
  db: Database,
  now: number,
  language: string | null,
): Promise<LessonListItem[]> {
  if (!language) return [];
  const rows = await db.getAllAsync<Omit<LessonSummary, 'due' | 'new'>>(
    `SELECT l.id, l.title, l.unit_title AS unitTitle, l.language, l.position,
            (SELECT count(*) FROM lesson_words lw WHERE lw.lesson_id = l.id) AS words
       FROM lessons l
      WHERE l.language = ?`,
    [language],
  );
  const counts = await lessonCounts(db, now);
  const order = await readSetting<Record<string, number>>(db, 'lessonHierarchyOrder', {});
  return buildLessonList(
    rows.map((row) => ({ ...row, ...(counts.get(row.id) ?? { due: 0, new: 0 }) })),
    order,
  );
}
