import { insertRows, type Database, type SqlValue } from '@/data/database';

import type { AppData } from './app-data';

/** Tables in the order they are emptied: rows that point at others first. */
const TABLES = [
  'discussion_messages',
  'discussions',
  'review_log',
  'activity_days',
  'lesson_word_sentences',
  'sentences',
  'cards',
  'lesson_words',
  'words',
  'lesson_texts',
  'lessons',
  'settings',
  'language_settings',
];

const bool = (b: boolean) => (b ? 1 : 0);
const json = (v: unknown) => JSON.stringify(v);

/**
 * Replaces everything in the database with `data`, in one transaction: if any row fails, the
 * database is left as it was.
 */
export async function replaceAppData(db: Database, data: AppData): Promise<void> {
  await db.withTransactionAsync(async () => {
    for (const table of TABLES) await db.execAsync(`DELETE FROM ${table}`);

    const put = (table: string, columns: string[], rows: SqlValue[][]) =>
      insertRows(db, table, columns, rows);

    await put(
      'lessons',
      ['id', 'title', 'unit_title', 'language', 'native_language', 'position'],
      data.lessons.map((l) => [
        l.id,
        l.title,
        l.unitTitle,
        l.language,
        l.nativeLanguage,
        l.position,
      ]),
    );
    await put(
      'lesson_texts',
      ['lesson_id', 'text'],
      data.lessonTexts.map((t) => [t.lessonId, t.text]),
    );
    await put(
      'words',
      ['id', 'language', 'notes', 'disambiguation', 'audio_url', 'use_audio', 'tts'],
      data.words.map((w) => [
        w.id,
        w.language,
        w.notes,
        w.disambiguation,
        w.audioUrl,
        bool(w.useAudio),
        w.tts,
      ]),
    );
    await put(
      'lesson_words',
      [
        'lesson_id',
        'word_id',
        'position',
        'text',
        'translation',
        'part_of_speech',
        'section_path',
        'readings',
        'forms',
      ],
      data.lessonWords.map((w) => [
        w.lessonId,
        w.wordId,
        w.position,
        w.text,
        w.translation,
        w.partOfSpeech,
        json(w.sectionPath),
        json(w.readings),
        json(w.forms),
      ]),
    );
    await put(
      'cards',
      [
        'id',
        'word_id',
        'direction',
        'enabled',
        'suspended',
        'front_hint',
        'back_notes',
        'status',
        'interval_days',
        'repetitions',
        'ease',
        'due_at',
        'last_reviewed_at',
        'last_rating',
        'lapses',
        'last_mistake_at',
        'mistakes_cleared_at',
        'introduced_at',
      ],
      data.cards.map((c) => [
        c.id,
        c.wordId,
        c.direction,
        bool(c.enabled),
        bool(c.suspended),
        c.frontHint,
        c.backNotes,
        c.status,
        c.intervalDays,
        c.repetitions,
        c.ease,
        c.dueAt,
        c.lastReviewedAt,
        c.lastRating,
        c.lapses,
        c.lastMistakeAt,
        c.mistakesClearedAt,
        c.introducedAt,
      ]),
    );
    await put(
      'sentences',
      [
        'id',
        'language',
        'text',
        'translation',
        'notes',
        'audio_url',
        'use_audio',
        'tts',
        'lesson_id',
      ],
      data.sentences.map((s) => [
        s.id,
        s.language,
        s.text,
        s.translation,
        s.notes,
        s.audioUrl,
        bool(s.useAudio),
        s.tts,
        s.lessonId,
      ]),
    );
    await put(
      'lesson_word_sentences',
      ['lesson_id', 'word_id', 'sentence_id', 'position', 'emphasis'],
      data.lessonWordSentences.map((l) => [
        l.lessonId,
        l.wordId,
        l.sentenceId,
        l.position,
        l.emphasis ? json(l.emphasis) : null,
      ]),
    );

    const discussionIds = data.discussions.map((_, i) => i + 1);
    await put(
      'discussions',
      ['id', 'word_id', 'lesson_id'],
      data.discussions.map((d, i) => [
        discussionIds[i],
        'wordId' in d.subject ? d.subject.wordId : null,
        'lessonId' in d.subject ? d.subject.lessonId : null,
      ]),
    );
    await put(
      'discussion_messages',
      ['discussion_id', 'position', 'role', 'content', 'created_at'],
      data.discussions.flatMap((d, i) =>
        d.messages.map((m, position) => [
          discussionIds[i],
          position,
          m.role,
          m.content,
          m.createdAt,
        ]),
      ),
    );

    await put(
      'activity_days',
      ['day', 'language', 'device', 'reviews', 'again', 'hard', 'good', 'easy', 'new_cards'],
      data.activityDays.map((a) => [
        a.day,
        a.language,
        a.device,
        a.reviews,
        a.again,
        a.hard,
        a.good,
        a.easy,
        a.newCards,
      ]),
    );
    await put(
      'review_log',
      ['card_id', 'language', 'reviewed_at', 'rating'],
      data.reviewLog.map((r) => [r.cardId, r.language, r.reviewedAt, r.rating]),
    );
    await put(
      'settings',
      ['key', 'value'],
      Object.entries(data.settings).map(([k, v]) => [k, json(v)]),
    );
    await put(
      'language_settings',
      ['language', 'key', 'value'],
      Object.entries(data.languageSettings).flatMap(([language, values]) =>
        Object.entries(values).map(([key, v]) => [language, key, json(v)]),
      ),
    );
  });
}
