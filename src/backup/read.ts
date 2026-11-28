import type { Database } from '@/data/database';
import type { Card, CardStatus, Direction, Rating } from '@/study/card';

import type { AppData, DiscussionRow, Emphasis, Form } from './app-data';

/*
 * Everything in the database as AppData, the reverse of replaceAppData(). Rows come out in a
 * fixed order, so the same data always gives the same backup file.
 */

const bool = (n: number) => n !== 0;
const json = <T>(text: string | null, fallback: T): T => {
  if (text === null) return fallback;
  try {
    return JSON.parse(text) as T;
  } catch {
    return fallback;
  }
};

type Row = Record<string, string | number | null>;

export async function readAppData(db: Database): Promise<AppData> {
  const all = <T = Row>(sql: string) => db.getAllAsync<T>(sql, []);

  const lessons = await all<AppData['lessons'][number]>(
    `SELECT id, title, unit_title AS unitTitle, language, native_language AS nativeLanguage,
            position
       FROM lessons ORDER BY position, id`,
  );
  const lessonTexts = await all<AppData['lessonTexts'][number]>(
    'SELECT lesson_id AS lessonId, text FROM lesson_texts ORDER BY lesson_id',
  );
  const words = (
    await all<Row>(
      `SELECT id, language, notes, disambiguation, audio_url, use_audio, tts
         FROM words ORDER BY id`,
    )
  ).map((w) => ({
    id: String(w.id),
    language: String(w.language),
    notes: String(w.notes),
    disambiguation: String(w.disambiguation),
    audioUrl: (w.audio_url as string | null) ?? null,
    useAudio: bool(Number(w.use_audio)),
    tts: (w.tts as string | null) ?? null,
  }));
  const lessonWords = (
    await all<Row>(
      `SELECT lesson_id, word_id, position, text, translation, part_of_speech, section_path,
              readings, forms
         FROM lesson_words ORDER BY lesson_id, position, word_id`,
    )
  ).map((w) => ({
    lessonId: String(w.lesson_id),
    wordId: String(w.word_id),
    position: Number(w.position),
    text: String(w.text),
    translation: String(w.translation),
    partOfSpeech: String(w.part_of_speech),
    sectionPath: json<string[]>(w.section_path as string, []),
    readings: json<string[]>(w.readings as string, []),
    forms: json<Form[]>(w.forms as string, []),
  }));
  const cards: Card[] = (await all<Row>('SELECT * FROM cards ORDER BY word_id, direction')).map(
    (c) => ({
      id: String(c.id),
      wordId: String(c.word_id),
      direction: c.direction as Direction,
      enabled: bool(Number(c.enabled)),
      suspended: bool(Number(c.suspended)),
      frontHint: String(c.front_hint),
      backNotes: String(c.back_notes),
      status: c.status as CardStatus,
      intervalDays: Number(c.interval_days),
      repetitions: Number(c.repetitions),
      ease: Number(c.ease),
      dueAt: Number(c.due_at),
      lastReviewedAt: c.last_reviewed_at === null ? null : Number(c.last_reviewed_at),
      lastRating: (c.last_rating as Rating | null) ?? null,
      lapses: Number(c.lapses),
      lastMistakeAt: c.last_mistake_at === null ? null : Number(c.last_mistake_at),
      mistakesClearedAt: c.mistakes_cleared_at === null ? null : Number(c.mistakes_cleared_at),
      introducedAt: c.introduced_at === null ? null : Number(c.introduced_at),
    }),
  );
  const sentences = (await all<Row>('SELECT * FROM sentences ORDER BY id')).map((s) => ({
    id: String(s.id),
    language: String(s.language),
    text: String(s.text),
    translation: String(s.translation),
    notes: String(s.notes),
    audioUrl: (s.audio_url as string | null) ?? null,
    useAudio: bool(Number(s.use_audio)),
    tts: (s.tts as string | null) ?? null,
    lessonId: (s.lesson_id as string | null) ?? null,
  }));
  const lessonWordSentences = (
    await all<Row>(
      `SELECT lesson_id, word_id, sentence_id, position, emphasis
         FROM lesson_word_sentences ORDER BY lesson_id, word_id, position, sentence_id`,
    )
  ).map((l) => ({
    lessonId: String(l.lesson_id),
    wordId: String(l.word_id),
    sentenceId: String(l.sentence_id),
    position: Number(l.position),
    emphasis: json<Emphasis | null>(l.emphasis as string | null, null),
  }));

  const messages = await all<Row>(
    `SELECT discussion_id, role, content, created_at
       FROM discussion_messages ORDER BY discussion_id, position`,
  );
  const discussions: DiscussionRow[] = (
    await all<Row>('SELECT id, word_id, lesson_id FROM discussions ORDER BY id')
  ).map((d) => ({
    subject: d.word_id !== null ? { wordId: String(d.word_id) } : { lessonId: String(d.lesson_id) },
    messages: messages
      .filter((m) => m.discussion_id === d.id)
      .map((m) => ({
        role: String(m.role),
        content: String(m.content),
        createdAt: m.created_at === null ? null : Number(m.created_at),
      })),
  }));

  const activityDays = await all<AppData['activityDays'][number]>(
    `SELECT day, language, device, reviews, again, hard, good, easy, new_cards AS newCards
       FROM activity_days ORDER BY day, language, device`,
  );
  const reviewLog = await all<AppData['reviewLog'][number]>(
    `SELECT card_id AS cardId, language, reviewed_at AS reviewedAt, rating
       FROM review_log ORDER BY reviewed_at, id`,
  );

  const settings: AppData['settings'] = {};
  for (const s of await all<Row>('SELECT key, value FROM settings ORDER BY key')) {
    settings[String(s.key)] = json(s.value as string, null);
  }
  const languageSettings: AppData['languageSettings'] = {};
  for (const s of await all<Row>(
    'SELECT language, key, value FROM language_settings ORDER BY language, key',
  )) {
    (languageSettings[String(s.language)] ??= {})[String(s.key)] = json(s.value as string, null);
  }

  return {
    lessons,
    lessonTexts,
    words,
    lessonWords,
    cards,
    sentences,
    lessonWordSentences,
    discussions,
    activityDays,
    reviewLog,
    settings,
    languageSettings,
  };
}
