/*
 * Converts real lingua_srs data and checks the result, on this computer only:
 *   pnpm check:legacy <FlutterSharedPreferences.xml> [lesson_markdown.tar]
 *   pnpm check:legacy <lingua_srs_backup.json>
 * Never commit the data it reads. It prints counts and lesson titles, not study content.
 *
 * Besides the conversion report, it recomputes each lesson's Due and New straight from the old
 * JSON, the way lingua_srs does (Lesson.dueCardsCount / newCardsCount), and checks that the new
 * SQL gives the same numbers.
 */
import { readFileSync } from 'node:fs';

import { convertLegacy, parseTime } from '@/backup/legacy/convert';
import {
  lessonIdFromFileName,
  readLegacyBackup,
  readSharedPreferencesXml,
  type LegacyInput,
} from '@/backup/legacy/read';
import { createBackup, restoreBackup } from '@/backup/restore';
import { replaceAppData } from '@/backup/write';
import { readLimits } from '@/data/settings';
import { languageCounts, lessonCounts, remainingToday } from '@/study/counts';

import { migratedDatabase } from '../test/support/node-database';

const [, , dataPath, tarPath] = process.argv;
if (!dataPath) {
  console.error(
    'Usage: pnpm check:legacy <FlutterSharedPreferences.xml | backup.json> [lesson_markdown.tar]',
  );
  process.exit(1);
}

/** The `.md` files in a tar archive, by lesson id. */
function readLessonTar(path: string): Record<string, string> {
  const tar = readFileSync(path);
  const decoder = new TextDecoder();
  const texts: Record<string, string> = {};
  for (let offset = 0; offset + 512 <= tar.length;) {
    const header = tar.subarray(offset, offset + 512);
    const field = (start: number, length: number) =>
      decoder.decode(header.subarray(start, start + length)).replace(/\0.*$/s, '');
    const name = field(345, 155) ? `${field(345, 155)}/${field(0, 100)}` : field(0, 100);
    if (!name) break;
    const size = parseInt(field(124, 12).trim() || '0', 8);
    const id = field(156, 1) === '0' || field(156, 1) === '' ? lessonIdFromFileName(name) : null;
    if (id) texts[id] = decoder.decode(tar.subarray(offset + 512, offset + 512 + size));
    offset += 512 + Math.ceil(size / 512) * 512;
  }
  return texts;
}

const text = readFileSync(dataPath, 'utf8');
const input: LegacyInput = text.trimStart().startsWith('<')
  ? {
      preferences: readSharedPreferencesXml(text),
      lessonTexts: tarPath ? readLessonTar(tarPath) : {},
    }
  : readLegacyBackup(text);

const now = Date.now();
const { data, report } = convertLegacy(input, now);

console.log('\n== Conversion report');
console.log('dropped on purpose:', report.droppedKeys.join(', ') || 'none');
console.log('unknown keys:', report.unknownKeys.join(', ') || 'none');
console.log('skipped:', report.skipped);
for (const note of report.notes) console.log('note:', note);

console.log('\n== Rows');
for (const [table, rows] of Object.entries(data)) {
  if (Array.isArray(rows)) console.log(`${table.padEnd(20)} ${rows.length}`);
}
const byStatus: Record<string, number> = {};
for (const card of data.cards) {
  const key = `${card.status}${card.enabled ? '' : ' (off)'}${card.suspended ? ' (suspended)' : ''}`;
  byStatus[key] = (byStatus[key] ?? 0) + 1;
}
console.log('cards by status:', byStatus);
console.log('lesson words with a form:', data.lessonWords.filter((w) => w.forms.length).length);
console.log(
  'sentence links with emphasis:',
  data.lessonWordSentences.filter((l) => l.emphasis).length,
  'of',
  data.lessonWordSentences.length,
);

const db = await migratedDatabase();
await replaceAppData(db, data);

// The old app's own count, from the old JSON.
type OldCard = {
  id?: string;
  isEnabled?: boolean;
  isSuspended?: boolean;
  status?: string;
  dueDate?: string;
};
const oldShared = JSON.parse(String(input.preferences.lingua_srs_shared_vocab ?? '{}')) as Record<
  string,
  { cardTargetToNative?: OldCard; cardNativeToTarget?: OldCard }
>;
const oldLessons = JSON.parse(String(input.preferences.lingua_srs_lessons ?? '[]')) as {
  id: string;
  title: string;
  vocabularies: { id: string }[];
}[];
function oldCounts(lesson: (typeof oldLessons)[number]) {
  let due = 0;
  let fresh = 0;
  const counted = new Set<string>();
  for (const vocab of lesson.vocabularies) {
    const shared = oldShared[vocab.id] ?? {};
    for (const card of [shared.cardTargetToNative, shared.cardNativeToTarget]) {
      if (!card?.id || counted.has(card.id)) continue;
      if (card.isEnabled === false || card.isSuspended === true) continue;
      counted.add(card.id);
      if (card.status === 'isNew') fresh++;
      else if ((parseTime(card.dueDate) ?? now) <= now) due++;
    }
  }
  return { due, new: fresh };
}

const newCounts = await lessonCounts(db, now);
console.log(`\n== Lessons with something to study, at ${new Date(now).toLocaleString()}`);
let mismatches = 0;
for (const lesson of oldLessons) {
  const old = oldCounts(lesson);
  const fresh = newCounts.get(lesson.id) ?? { due: 0, new: 0 };
  const same = old.due === fresh.due && old.new === fresh.new;
  if (!same) mismatches++;
  if (fresh.due || (!same && old.due)) {
    console.log(
      `${same ? ' ' : '✗'} ${String(fresh.due).padStart(3)} due  ${String(fresh.new).padStart(4)} new  ${lesson.title}${same ? '' : `  (old app: ${old.due} due, ${old.new} new)`}`,
    );
  }
}
console.log(
  mismatches
    ? `✗ ${mismatches} lessons differ from the old app's count`
    : '✓ every lesson matches the old app’s count',
);

console.log('\n== By language');
for (const [language, counts] of await languageCounts(db, now)) {
  const limits = await readLimits(db, language);
  const left = await remainingToday(db, language, limits, now);
  console.log(
    `${language}: ${counts.due} due, ${counts.new} new | limits ${limits.maxReviews} reviews, ${limits.maxNewCards} new` +
      ` | left today: ${left.reviews} reviews, ${left.newCards} new`,
  );
}

console.log('\n== Activity, last 14 days (all devices)');
const days = await db.getAllAsync<{
  day: string;
  language: string;
  reviews: number;
  newCards: number;
}>(
  `SELECT day, language, sum(reviews) AS reviews, sum(new_cards) AS newCards
     FROM activity_days GROUP BY day, language ORDER BY day DESC, language LIMIT 28`,
  [],
);
for (const row of days)
  console.log(
    `${row.day} ${row.language.padEnd(4)} ${String(row.reviews).padStart(4)} reviews ${String(row.newCards).padStart(3)} new`,
  );
const total = await db.getFirstAsync<{ days: number; reviews: number }>(
  'SELECT count(DISTINCT day) AS days, sum(reviews) AS reviews FROM activity_days',
  [],
);
console.log(`history: ${total?.days} days, ${total?.reviews} reviews`);

console.log('\n== Backup round trip');
const backup = await createBackup(db, now);
const copy = await migratedDatabase();
await restoreBackup(copy, backup, now);
const again = await createBackup(copy, now);
console.log(
  again === backup
    ? `✓ backing up, restoring and backing up again gives the same ${(backup.length / 1e6).toFixed(1)} MB file`
    : '✗ the restored backup differs from the original',
);
