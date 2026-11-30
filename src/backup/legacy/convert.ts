import { languageOf, UNDETERMINED } from '@/languages/tags';
import { RATINGS, type Card, type CardStatus, type Direction, type Rating } from '@/study/card';

import type {
  ActivityDayRow,
  AppData,
  DiscussionMessage,
  DiscussionRow,
  Emphasis,
  Form,
  LessonWordRow,
  ReviewLogRow,
  Span,
} from '../app-data';
import type { LegacyInput, LegacyPreferences } from './read';

/*
 * lingua_srs data → the app's rows. Pure: no database, no clock except `now` (the due date of a
 * card saved without one). Whatever can't be carried over is counted in the report, never
 * dropped silently.
 */

export type ConversionReport = {
  /** Preference keys left behind on purpose, e.g. the old sync state. */
  droppedKeys: string[];
  /** Preference keys this converter doesn't know. */
  unknownKeys: string[];
  /** What couldn't be carried over, and how often. */
  skipped: Record<string, number>;
  /** Things in the old data worth knowing about, by name, such as a word a lesson lists twice. */
  notes: string[];
};

/** Keys read below. */
const CONVERTED = new Set([
  'lingua_srs_lessons',
  'lingua_srs_shared_vocab',
  'lingua_srs_sentences',
  'lingua_srs_ai_discussions',
  'lingua_srs_daily_review_counts',
  'lingua_srs_daily_rating_counts',
  'lingua_srs_daily_new_card_counts',
  'lingua_srs_language_activity',
  'lingua_srs_sync_remote_activity',
  'lingua_srs_review_timestamps_24h',
  'lingua_srs_activity_rest_language',
  'lingua_srs_active_language',
  'lingua_srs_max_reviews_24h',
  'lingua_srs_max_new_cards_24h',
  'lingua_srs_autoplay',
  'lingua_srs_show_ai',
  'lingua_srs_ai_instructions',
  'lingua_srs_typed_questions',
  'lingua_srs_lesson_hierarchy_order',
  'lingua_srs_lesson_folder_expansion',
  'lingua_srs_pronunciation',
  'lingua_srs_lesson_markdown_ids',
]);

/** Keys left behind: sync (the app has none), import bookkeeping, and the merge undo history. */
const DROPPED = new Set([
  'lingua_srs_sync_state',
  'lingua_srs_sync_pairing',
  'lingua_srs_sync_last_synced_at',
  'lingua_srs_imported_markdown_sources',
  'lingua_srs_vocab_merge_history',
]);

// ---------------------------------------------------------------------------------------------
// Old shapes, as far as the converter relies on them. Everything is optional: data from any
// app version must not break the restore.

type OldCard = {
  id?: string;
  isEnabled?: boolean;
  isSuspended?: boolean;
  backNotes?: string;
  frontHint?: string;
  interval?: number;
  repetitions?: number;
  easeFactor?: number;
  dueDate?: string;
  lastReviewed?: string | null;
  status?: string;
  lapses?: number;
  lastMistakeDate?: string | null;
  lastRating?: string | null;
  mistakesClearedAt?: string | null;
  introducedAt?: string | null;
};

type OldShared = {
  audioUrl?: string | null;
  useAudio?: boolean;
  tts?: string | null;
  ttsText?: string | null;
  notes?: string;
  disambiguation?: string;
  cardTargetToNative?: OldCard;
  cardNativeToTarget?: OldCard;
};

type OldVocab = {
  id?: string;
  targetWord?: string;
  translation?: string;
  pos?: string;
  sectionPath?: string[];
  reading?: string;
  traditional?: string;
  hanja?: string;
  sentenceIds?: string[];
  sentenceEmphasis?: Record<string, { target?: string; translation?: string }>;
};

type OldLesson = {
  id?: string;
  title?: string;
  unitTitle?: string;
  targetLanguage?: string;
  nativeLanguage?: string;
  vocabularies?: OldVocab[];
};

type OldSentence = {
  id?: string;
  targetText?: string;
  translationText?: string;
  notes?: string;
  audioUrl?: string | null;
  useAudio?: boolean;
  tts?: string | null;
  ttsText?: string | null;
  lessonId?: string | null;
};

type OldShare = {
  count?: number;
  ratings?: Partial<Record<Rating, number>>;
  newCards?: number;
  reviews?: string[];
};

type OldRemoteRecord = OldShare & { day?: string; languages?: Record<string, OldShare> };

// ---------------------------------------------------------------------------------------------

/** A preference as data: JSON strings are parsed; other values are returned as they are. */
function value<T>(preferences: LegacyPreferences, key: string): T | undefined {
  const raw = preferences[key];
  if (typeof raw !== 'string') return raw as T | undefined;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return raw as T;
  }
}

/** A preference that should be a JSON array; [] when it is missing or anything else. */
function list<T>(preferences: LegacyPreferences, key: string): T[] {
  const parsed = value<unknown>(preferences, key);
  return Array.isArray(parsed) ? (parsed as T[]) : [];
}

/** A preference that should be a JSON object; {} when it is missing or anything else. */
function record<T>(preferences: LegacyPreferences, key: string): Record<string, T> {
  const parsed = value<unknown>(preferences, key);
  return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
    ? (parsed as Record<string, T>)
    : {};
}

/**
 * A saved time in epoch milliseconds, or null. Dart writes microseconds
 * (`2026-11-22T03:12:26.462464Z`), which JavaScript parsers don't all accept, so the fraction is
 * cut to milliseconds. Times saved without a zone are local, as the old app read them.
 */
export function parseTime(text: unknown): number | null {
  if (typeof text !== 'string' || text === '') return null;
  const time = Date.parse(text.replace(/(\.\d{3})\d+/, '$1'));
  return Number.isNaN(time) ? null : time;
}

const STATUS: Record<string, CardStatus> = { isNew: 'new', learning: 'learning', review: 'review' };

const isRating = (text: unknown): text is Rating => RATINGS.includes(text as Rating);

const number = (n: unknown, fallback: number) =>
  typeof n === 'number' && Number.isFinite(n) ? n : fallback;

function convertCard(old: OldCard, wordId: string, direction: Direction, now: number): Card {
  return {
    id: old.id || `${wordId}:${direction}`,
    wordId,
    direction,
    enabled: old.isEnabled ?? true,
    suspended: old.isSuspended ?? false,
    frontHint: old.frontHint ?? '',
    backNotes: old.backNotes ?? '',
    status: STATUS[old.status ?? ''] ?? 'new',
    intervalDays: number(old.interval, 0),
    repetitions: number(old.repetitions, 0),
    ease: number(old.easeFactor, 2.5),
    dueAt: parseTime(old.dueDate) ?? now,
    lastReviewedAt: parseTime(old.lastReviewed),
    lastRating: isRating(old.lastRating) ? old.lastRating : null,
    lapses: number(old.lapses, 0),
    lastMistakeAt: parseTime(old.lastMistakeDate),
    mistakesClearedAt: parseTime(old.mistakesClearedAt),
    introducedAt: parseTime(old.introducedAt),
  };
}

/**
 * A sentence with the word marked `**like this**`, as the old app saved emphasis: the text
 * without marks, and where the marks were. Null when the marks don't pair up.
 */
export function parseMarks(marked: string): { text: string; spans: Span[] } | null {
  const parts = marked.split('**');
  if (parts.length % 2 === 0) return null;
  let text = '';
  const spans: Span[] = [];
  parts.forEach((part, i) => {
    if (i % 2 === 1 && part !== '') spans.push([text.length, text.length + part.length]);
    text += part;
  });
  return { text, spans };
}

/** Emphasis spans for a sentence, when the marked copy matches the sentence's own text. */
function emphasisFor(
  marked: { target?: string; translation?: string } | undefined,
  sentence: { text: string; translation: string },
  skip: (reason: string) => void,
): Emphasis | null {
  if (!marked) return null;
  const side = (copy: string | undefined, own: string): Span[] => {
    if (!copy) return [];
    const parsed = parseMarks(copy);
    if (parsed?.text === own) return parsed.spans;
    skip('emphasis that no longer matches its sentence');
    return [];
  };
  const emphasis = {
    text: side(marked.target, sentence.text),
    translation: side(marked.translation, sentence.translation),
  };
  return emphasis.text.length || emphasis.translation.length ? emphasis : null;
}

/** Another way to write a word, unless it is the same as the word. */
const form = (text: string | undefined, script: string, word: string): Form[] =>
  text && text.trim() && text.trim() !== word ? [{ text: text.trim(), script }] : [];

type Share = { count: number; newCards: number; ratings: Record<Rating, number> };

const emptyShare = (): Share => ({
  count: 0,
  newCards: 0,
  ratings: { again: 0, hard: 0, good: 0, easy: 0 },
});

function readShare(json: OldShare | undefined): Share {
  const share = emptyShare();
  share.count = Math.max(0, number(json?.count, 0));
  share.newCards = Math.max(0, number(json?.newCards, 0));
  for (const rating of RATINGS)
    share.ratings[rating] = Math.max(0, number(json?.ratings?.[rating], 0));
  return share;
}

function addShare(into: Share, other: Share): void {
  into.count += other.count;
  into.newCards += other.newCards;
  for (const rating of RATINGS) into.ratings[rating] += other.ratings[rating];
}

/**
 * One device's day by language, as the old app's `ActivityShare.of` split it: each language's
 * recorded share, and the reviews counted before languages were recorded go to `restLanguage`.
 */
function splitDay(
  total: Share,
  byLanguage: Map<string, Share>,
  restLanguage: string,
): Map<string, Share> {
  const recorded = emptyShare();
  for (const share of byLanguage.values()) addShare(recorded, share);
  const rest = (all: number, counted: number) => Math.max(0, all - counted);
  const leftover: Share = {
    count: rest(total.count, recorded.count),
    newCards: rest(total.newCards, recorded.newCards),
    ratings: {
      again: rest(total.ratings.again, recorded.ratings.again),
      hard: rest(total.ratings.hard, recorded.ratings.hard),
      good: rest(total.ratings.good, recorded.ratings.good),
      easy: rest(total.ratings.easy, recorded.ratings.easy),
    },
  };
  const result = new Map(
    [...byLanguage].map(([language, share]) => [
      language,
      { ...share, ratings: { ...share.ratings } },
    ]),
  );
  const restShare = result.get(restLanguage) ?? emptyShare();
  addShare(restShare, leftover);
  result.set(restLanguage, restShare);
  return result;
}

const isEmpty = (share: Share) =>
  share.count <= 0 && share.newCards <= 0 && RATINGS.every((r) => share.ratings[r] <= 0);

/** Shares by language, with tags such as `zh-cn` and `zh-CN` merged into one language. */
function sharesByLanguage(json: Record<string, OldShare> | undefined): Map<string, Share> {
  const shares = new Map<string, Share>();
  for (const [tag, share] of Object.entries(json ?? {})) {
    const language = languageOf(tag);
    const into = shares.get(language) ?? emptyShare();
    addShare(into, readShare(share));
    shares.set(language, into);
  }
  return shares;
}

/** An old daily limit: lingua_srs saved 0 (or less) for no limit, which the app stores as null. */
const oldLimit = (n: unknown, fallback: number): number | null => {
  const limit = number(n, fallback);
  return limit <= 0 ? null : limit;
};

// ---------------------------------------------------------------------------------------------

export function convertLegacy(
  input: LegacyInput,
  now: number,
): { data: AppData; report: ConversionReport } {
  const prefs = input.preferences;
  const skipped: Record<string, number> = {};
  const skip = (reason: string, count = 1) => {
    skipped[reason] = (skipped[reason] ?? 0) + count;
  };

  // Lessons and their words -----------------------------------------------------------------
  const oldLessons = list<OldLesson>(prefs, 'lingua_srs_lessons');
  const lessons: AppData['lessons'] = [];
  const lessonWords: LessonWordRow[] = [];
  const lessonLanguage = new Map<string, string>();
  const wordLanguage = new Map<string, string>();
  // Every entry of a word in a lesson, by `${lessonId}\n${wordId}`. A lesson can list a word twice
  // (the same row twice in its source); the entries share one id and card, and each may have
  // sentences of its own, so they become one lesson word with all of them.
  const vocabOf = new Map<string, OldVocab[]>();
  const notes: string[] = [];

  oldLessons.forEach((old, position) => {
    if (!old.id) return skip('lessons without an id');
    if (lessonLanguage.has(old.id)) return skip('lessons listed twice');
    const language = languageOf(old.targetLanguage);
    lessonLanguage.set(old.id, language);
    lessons.push({
      id: old.id,
      title: old.title ?? '',
      unitTitle: old.unitTitle ?? '',
      language,
      nativeLanguage: languageOf(old.nativeLanguage),
      position,
    });
    (old.vocabularies ?? []).forEach((vocab, index) => {
      if (!vocab.id) return skip('lesson words without an id');
      const key = `${old.id}\n${vocab.id}`;
      const entries = vocabOf.get(key);
      if (entries) {
        entries.push(vocab);
        notes.push(
          `${old.title || old.id}: “${vocab.targetWord ?? vocab.id}” is listed ${entries.length} times; merged into one, keeping every sentence`,
        );
        return;
      }
      vocabOf.set(key, [vocab]);
      if (!wordLanguage.has(vocab.id)) wordLanguage.set(vocab.id, language);
      const text = (vocab.targetWord ?? '').trim();
      lessonWords.push({
        lessonId: old.id!,
        wordId: vocab.id,
        position: index,
        text,
        translation: vocab.translation ?? '',
        partOfSpeech: vocab.pos ?? '',
        sectionPath: Array.isArray(vocab.sectionPath) ? vocab.sectionPath : [],
        readings: vocab.reading?.trim() ? [vocab.reading.trim()] : [],
        forms: [...form(vocab.traditional, 'Hant', text), ...form(vocab.hanja, 'Hani', text)],
      });
    });
  });

  // Words and cards: what every lesson with the word shares ----------------------------------
  const shared = record<OldShared>(prefs, 'lingua_srs_shared_vocab');
  const words: AppData['words'] = [];
  const cards: Card[] = [];
  const cardIds = new Set<string>();
  for (const [wordId, language] of wordLanguage) {
    const old = shared[wordId] ?? {};
    if (!shared[wordId]) skip('lesson words with no saved progress (given new cards)');
    words.push({
      id: wordId,
      language,
      notes: old.notes ?? '',
      disambiguation: old.disambiguation ?? '',
      audioUrl: old.audioUrl || null,
      useAudio: old.useAudio ?? true,
      tts: old.tts ?? old.ttsText ?? null,
    });
    for (const direction of ['targetToNative', 'nativeToTarget'] as const) {
      const card = convertCard(
        (direction === 'targetToNative' ? old.cardTargetToNative : old.cardNativeToTarget) ?? {},
        wordId,
        direction,
        now,
      );
      if (cardIds.has(card.id)) card.id = `${wordId}:${direction}`;
      cardIds.add(card.id);
      cards.push(card);
    }
  }
  skip(
    'saved words that no lesson has',
    Object.keys(shared).filter((id) => !wordLanguage.has(id)).length,
  );

  // Sentences and which lesson words use them --------------------------------------------------
  const oldSentences = list<OldSentence>(prefs, 'lingua_srs_sentences');
  const sentences: AppData['sentences'] = [];
  const sentenceById = new Map<string, { text: string; translation: string }>();
  for (const old of oldSentences) {
    if (!old.id || sentenceById.has(old.id)) {
      skip('sentences without an id, or listed twice');
      continue;
    }
    const lessonId = old.lessonId && lessonLanguage.has(old.lessonId) ? old.lessonId : null;
    const text = old.targetText ?? '';
    const translation = old.translationText ?? '';
    sentenceById.set(old.id, { text, translation });
    sentences.push({
      id: old.id,
      language: lessonId ? lessonLanguage.get(lessonId)! : UNDETERMINED,
      text,
      translation,
      notes: old.notes ?? '',
      audioUrl: old.audioUrl || null,
      useAudio: old.useAudio ?? true,
      tts: old.tts ?? old.ttsText ?? null,
      lessonId,
    });
  }

  const lessonWordSentences: AppData['lessonWordSentences'] = [];
  for (const row of lessonWords) {
    const seen = new Set<string>();
    // Each entry's sentences in turn, when the lesson listed the word more than once.
    for (const vocab of vocabOf.get(`${row.lessonId}\n${row.wordId}`)!) {
      for (const sentenceId of vocab.sentenceIds ?? []) {
        const sentence = sentenceById.get(sentenceId);
        if (!sentence) {
          skip('sentence links to a missing sentence');
          continue;
        }
        if (seen.has(sentenceId)) continue;
        seen.add(sentenceId);
        lessonWordSentences.push({
          lessonId: row.lessonId,
          wordId: row.wordId,
          sentenceId,
          position: seen.size - 1,
          emphasis: emphasisFor(vocab.sentenceEmphasis?.[sentenceId], sentence, skip),
        });
      }
    }
  }

  // Lesson texts ----------------------------------------------------------------------------------
  const lessonTexts = Object.entries(input.lessonTexts)
    .filter(
      ([lessonId]) => lessonLanguage.has(lessonId) || (skip('lesson texts of no lesson'), false),
    )
    .map(([lessonId, text]) => ({ lessonId, text: rewriteLegacyMarkup(text) }));

  // AI discussions -------------------------------------------------------------------------------
  const discussions = convertDiscussions(
    record<unknown>(prefs, 'lingua_srs_ai_discussions'),
    (id) => lessonLanguage.has(id),
    (id) => wordLanguage.has(id),
    skip,
  );

  // Activity and the review log ---------------------------------------------------------------------
  const restLanguage = languageOf(
    (value<string>(prefs, 'lingua_srs_activity_rest_language') ||
      value<string>(prefs, 'lingua_srs_active_language')) ??
      null,
  );
  const { activityDays, reviewLog } = convertActivity(prefs, restLanguage);

  // Settings --------------------------------------------------------------------------------------
  const settings: Record<string, unknown> = {};
  const optional: [string, string][] = [
    ['lingua_srs_autoplay', 'autoplay'],
    ['lingua_srs_show_ai', 'showAi'],
    ['lingua_srs_lesson_hierarchy_order', 'lessonHierarchyOrder'],
    ['lingua_srs_lesson_folder_expansion', 'lessonFolderExpansion'],
    ['lingua_srs_pronunciation', 'pronunciation'],
  ];
  for (const [key, name] of optional) {
    const setting = value(prefs, key);
    if (setting !== undefined) settings[name] = setting;
  }
  const active = value<string>(prefs, 'lingua_srs_active_language');
  if (active) settings.activeLanguage = languageOf(active);

  // Each language starts with what the old app had as one global value.
  const languageSettings: AppData['languageSettings'] = {};
  for (const language of new Set(lessonLanguage.values())) {
    const own: Record<string, unknown> = {
      maxReviewsPer24h: oldLimit(value(prefs, 'lingua_srs_max_reviews_24h'), 100),
      maxNewCardsPer24h: oldLimit(value(prefs, 'lingua_srs_max_new_cards_24h'), 10),
    };
    // Plain text, not JSON.
    if (typeof prefs.lingua_srs_ai_instructions === 'string') {
      own.aiInstructions = prefs.lingua_srs_ai_instructions;
    }
    languageSettings[language] = own;
  }
  // Suggested AI questions each name their language already.
  for (const [key, question] of Object.entries(
    record<{ language?: string }>(prefs, 'lingua_srs_typed_questions'),
  )) {
    if (!question?.language) continue;
    const own = (languageSettings[languageOf(question.language)] ??= {});
    own.aiTypedQuestions = { ...(own.aiTypedQuestions as object | undefined), [key]: question };
  }

  const keys = Object.keys(prefs);
  return {
    data: {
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
    },
    report: {
      droppedKeys: keys.filter((key) => DROPPED.has(key)).sort(),
      unknownKeys: keys.filter((key) => !CONVERTED.has(key) && !DROPPED.has(key)).sort(),
      skipped: Object.fromEntries(Object.entries(skipped).filter(([, n]) => n > 0)),
      notes,
    },
  };
}

/**
 * Old discussion ids: `lesson:<lessonId>`, `<wordId>:no-sentence`, and from before sentences
 * shared a thread, `<wordId>:<sentenceId>`. A word's threads become one discussion, oldest
 * message first when every message has a time, as the old app joined them.
 */
function convertDiscussions(
  old: Record<string, unknown>,
  isLesson: (id: string) => boolean,
  isWord: (id: string) => boolean,
  skip: (reason: string, count?: number) => void,
): DiscussionRow[] {
  const threads = new Map<
    string,
    { subject: DiscussionRow['subject']; parts: DiscussionMessage[][] }
  >();
  for (const [id, messages] of Object.entries(old)) {
    if (!Array.isArray(messages)) continue;
    let subject: DiscussionRow['subject'];
    if (id.startsWith('lesson:')) {
      subject = { lessonId: id.slice('lesson:'.length) };
      if (!isLesson(subject.lessonId)) {
        skip('AI discussions about a deleted lesson');
        continue;
      }
    } else {
      const colon = id.lastIndexOf(':');
      subject = { wordId: colon < 0 ? id : id.slice(0, colon) };
      if (!isWord(subject.wordId)) {
        skip('AI discussions about a deleted word');
        continue;
      }
    }
    const key = JSON.stringify(subject);
    const thread = threads.get(key) ?? { subject, parts: [] };
    const part = messages
      .filter(
        (m): m is { role: string; content: string; createdAt?: string } =>
          typeof m?.role === 'string' && typeof m?.content === 'string',
      )
      .map((m) => ({ role: m.role, content: m.content, createdAt: parseTime(m.createdAt) }));
    // The shared thread goes first; older per-sentence threads follow.
    if (id.endsWith(':no-sentence')) thread.parts.unshift(part);
    else thread.parts.push(part);
    threads.set(key, thread);
  }
  return [...threads.values()].map(({ subject, parts }) => {
    const messages = parts.flat();
    const timed = messages.every((m) => m.createdAt !== null);
    return {
      subject,
      // Array.prototype.sort is stable, so equal times keep their order.
      messages:
        timed && parts.length > 1 ? messages.sort((a, b) => a.createdAt! - b.createdAt!) : messages,
    };
  });
}

/**
 * A lesson text with the old app's notation rewritten in the lesson tags the reader knows. The old
 * app wrote a spoiler as `<span class="md spoiler">…</span>` (or `class="spoiler"`); lessons now
 * write `<Spoiler>…</Spoiler>`. What is inside stays as it was, Markdown included.
 */
export function rewriteLegacyMarkup(text: string): string {
  return text.replace(OLD_SPOILER, '<Spoiler>$2</Spoiler>');
}

// A span whose classes include `spoiler` as a whole word, up to the first `</span>`: the old app
// never put a span inside a spoiler.
const OLD_SPOILER =
  /<span\s+class=(["'])(?:[^"']*\s)?spoiler(?:\s[^"']*)?\1\s*>([\s\S]*?)<\/span\s*>/gi;

/** Local `YYYY-MM-DD`, or null when `text` is not one. */
const dayKey = (text: string | undefined) =>
  text && /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : null;

function convertActivity(
  prefs: LegacyPreferences,
  restLanguage: string,
): { activityDays: ActivityDayRow[]; reviewLog: ReviewLogRow[] } {
  const activityDays: ActivityDayRow[] = [];
  const reviewLog: ReviewLogRow[] = [];
  const emit = (day: string, device: string, shares: Map<string, Share>) => {
    for (const [language, share] of shares) {
      if (isEmpty(share)) continue;
      activityDays.push({
        day,
        language,
        device,
        reviews: share.count,
        newCards: share.newCards,
        ...share.ratings,
      });
    }
  };
  const log = (language: string, times: unknown) => {
    for (const time of Array.isArray(times) ? times : []) {
      const at = parseTime(time);
      if (at !== null) reviewLog.push({ cardId: null, language, reviewedAt: at, rating: null });
    }
  };

  // This device: daily totals, and each language's share of them.
  const reviewCounts = record<number>(prefs, 'lingua_srs_daily_review_counts');
  const ratingCounts = record<OldShare['ratings']>(prefs, 'lingua_srs_daily_rating_counts');
  const newCounts = record<number>(prefs, 'lingua_srs_daily_new_card_counts');
  const languageActivity =
    value<{ days?: Record<string, Record<string, OldShare>>; reviews?: Record<string, string[]> }>(
      prefs,
      'lingua_srs_language_activity',
    ) ?? {};
  const byDay = new Map<string, Record<string, OldShare>>();
  for (const [tag, days] of Object.entries(languageActivity.days ?? {})) {
    for (const [day, share] of Object.entries(days ?? {})) {
      // Tags for one language (`zh-cn`, `zh-CN`) are merged later, by sharesByLanguage.
      byDay.set(day, { ...byDay.get(day), [tag]: share });
    }
  }
  const days = new Set([
    ...Object.keys(reviewCounts),
    ...Object.keys(ratingCounts),
    ...Object.keys(newCounts),
    ...byDay.keys(),
  ]);
  for (const day of [...days].sort()) {
    if (!dayKey(day)) continue;
    const total = readShare({
      count: reviewCounts[day],
      ratings: ratingCounts[day] ?? undefined,
      newCards: newCounts[day],
    });
    emit(day, '', splitDay(total, sharesByLanguage(byDay.get(day)), restLanguage));
  }

  // This device's review times in the last 24 hours, for the review limit.
  const attributed = new Set<number>();
  for (const [tag, times] of Object.entries(languageActivity.reviews ?? {})) {
    log(languageOf(tag), times);
    for (const time of times ?? []) {
      const at = parseTime(time);
      if (at !== null) attributed.add(at);
    }
  }
  log(
    restLanguage,
    list<string>(prefs, 'lingua_srs_review_timestamps_24h').filter((time) => {
      const at = parseTime(time);
      return at !== null && !attributed.has(at);
    }),
  );

  // Other devices, synced into the old app.
  const remote = record<OldRemoteRecord>(prefs, 'lingua_srs_sync_remote_activity');
  for (const [id, record] of Object.entries(remote)) {
    const colon = id.lastIndexOf(':');
    const device = colon < 0 ? id : id.slice(0, colon);
    const day = dayKey(record?.day) ?? dayKey(id.slice(colon + 1));
    if (!day || !device) continue;
    const byLanguage = sharesByLanguage(record.languages);
    emit(day, device, splitDay(readShare(record), byLanguage, restLanguage));
    const languageTimes = new Set<number>();
    for (const [tag, share] of Object.entries(record.languages ?? {})) {
      log(languageOf(tag), share?.reviews);
      for (const time of share?.reviews ?? []) {
        const at = parseTime(time);
        if (at !== null) languageTimes.add(at);
      }
    }
    log(
      restLanguage,
      (record.reviews ?? []).filter((time) => !languageTimes.has(parseTime(time) ?? NaN)),
    );
  }

  return { activityDays, reviewLog };
}
