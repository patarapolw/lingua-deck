import type { Card, Rating } from '@/study/card';

/** Everything the app stores, as plain rows. What a restore writes and a backup reads. */
export type AppData = {
  lessons: LessonRow[];
  lessonTexts: LessonTextRow[];
  words: WordRow[];
  lessonWords: LessonWordRow[];
  cards: Card[];
  sentences: SentenceRow[];
  lessonWordSentences: LessonWordSentenceRow[];
  discussions: DiscussionRow[];
  activityDays: ActivityDayRow[];
  reviewLog: ReviewLogRow[];
  /** Global settings by key. */
  settings: Record<string, unknown>;
  /** Settings each language has its own value for: by language, then key. */
  languageSettings: Record<string, Record<string, unknown>>;
};

export type LessonRow = {
  id: string;
  title: string;
  unitTitle: string;
  language: string;
  nativeLanguage: string;
  position: number;
};

export type LessonTextRow = { lessonId: string; text: string };

export type WordRow = {
  id: string;
  language: string;
  notes: string;
  disambiguation: string;
  audioUrl: string | null;
  useAudio: boolean;
  tts: string | null;
};

/** Another way to write the word, e.g. traditional characters (`Hant`) or hanja (`Hani`). */
export type Form = { text: string; script?: string };

export type LessonWordRow = {
  lessonId: string;
  wordId: string;
  position: number;
  text: string;
  translation: string;
  partOfSpeech: string;
  sectionPath: string[];
  readings: string[];
  forms: Form[];
};

export type SentenceRow = {
  id: string;
  language: string;
  text: string;
  translation: string;
  notes: string;
  audioUrl: string | null;
  useAudio: boolean;
  tts: string | null;
  lessonId: string | null;
};

/** `[start, end)` in UTF-16 code units. */
export type Span = [number, number];

/** Where the word is in a sentence and its translation. */
export type Emphasis = { text: Span[]; translation: Span[] };

export type LessonWordSentenceRow = {
  lessonId: string;
  wordId: string;
  sentenceId: string;
  position: number;
  emphasis: Emphasis | null;
};

export type DiscussionMessage = { role: string; content: string; createdAt: number | null };

export type DiscussionRow = {
  subject: { wordId: string } | { lessonId: string };
  messages: DiscussionMessage[];
};

export type ActivityDayRow = {
  day: string;
  language: string;
  /** '' for this device; another device's id for history synced from it. */
  device: string;
  reviews: number;
  again: number;
  hard: number;
  good: number;
  easy: number;
  newCards: number;
};

export type ReviewLogRow = {
  cardId: string | null;
  language: string;
  reviewedAt: number;
  rating: Rating | null;
};
