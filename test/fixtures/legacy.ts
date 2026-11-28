/*
 * A small, invented lingua_srs backup (none of it is real study data). The old app saved most
 * preferences as JSON strings, so they are built as objects and stringified.
 */

const card = (id: string, fields: Record<string, unknown> = {}) => ({
  id,
  isEnabled: true,
  isSuspended: false,
  backNotes: '',
  frontHint: '',
  interval: 0,
  repetitions: 0,
  easeFactor: 2.5,
  dueDate: '2026-11-20T00:00:00.000Z',
  lastReviewed: null,
  status: 'isNew',
  lapses: 0,
  lastMistakeDate: null,
  lastRating: null,
  mistakesClearedAt: null,
  introducedAt: null,
  ...fields,
});

const vocab = (id: string, targetWord: string, fields: Record<string, unknown> = {}) => ({
  id,
  idIsExplicit: false,
  targetWord,
  translation: `${targetWord} (en)`,
  pos: 'nouns',
  sectionPath: ['nouns'],
  audioUrl: null,
  useAudio: true,
  tts: null,
  notes: '',
  disambiguation: '',
  sentenceIds: [],
  sentenceEmphasis: {},
  // Copies of the shared cards, which the shared vocab overrides.
  cardTargetToNative: card(`${id}-ignored-1`),
  cardNativeToTarget: card(`${id}-ignored-2`),
  ...fields,
});

export const LESSONS = [
  {
    id: 'lesson-ko',
    title: 'Unit 1: Food',
    unitTitle: 'Unit 1',
    targetLanguage: 'ko',
    nativeLanguage: 'en',
    fileName: 'food.md',
    fileFolder: 'unit-1',
    vocabularies: [
      vocab('w-bap', '밥', {
        sentenceIds: ['s1', 's2', 'missing'],
        sentenceEmphasis: {
          s1: { target: '**밥** 먹었어요?', translation: 'Did you eat **rice**?' },
          // Edited after it was emphasized: no longer matches the sentence.
          s2: { target: '**밥**이 맛있다', translation: '' },
        },
        source: { targetWord: '밥' },
      }),
      vocab('w-hakgyo', '학교', { hanja: '學校' }),
    ],
  },
  {
    id: 'lesson-zh-1',
    title: 'HSK 1',
    unitTitle: 'HSK 1',
    targetLanguage: 'zh-CN',
    nativeLanguage: 'en',
    vocabularies: [
      vocab('w-xuesheng', '学生', { reading: 'xué sheng', traditional: '學生' }),
      // Simplified and traditional are the same: no form.
      vocab('w-ren', '人', { reading: 'rén', traditional: '人' }),
      // The same row twice in the lesson's source: one id and card, but this copy has a sentence.
      vocab('w-ren', '人', { reading: 'rén', traditional: '人', sentenceIds: ['s3'] }),
    ],
  },
  {
    id: 'lesson-zh-2',
    title: 'HSK 2',
    unitTitle: 'HSK 2',
    targetLanguage: 'zh',
    nativeLanguage: 'en',
    // The same word in a second lesson shares its cards.
    vocabularies: [vocab('w-xuesheng', '学生', { reading: 'xué sheng', translation: 'pupil' })],
  },
];

export const SHARED_VOCAB = {
  'w-bap': {
    audioUrl: 'https://example.com/bap.mp3',
    useAudio: true,
    tts: null,
    notes: 'rice; meal',
    disambiguation: '',
    cardTargetToNative: card('c-bap-1', {
      status: 'review',
      interval: 6,
      repetitions: 2,
      easeFactor: 2.36,
      dueDate: '2026-11-27T09:00:00.123456Z',
      lastReviewed: '2026-11-21T09:00:00.123456Z',
      lastRating: 'good',
      introducedAt: '2026-11-15T09:00:00.000Z',
    }),
    cardNativeToTarget: card('c-bap-2', { isEnabled: false }),
  },
  'w-hakgyo': {
    useAudio: true,
    notes: '',
    disambiguation: '',
    cardTargetToNative: card('c-hakgyo-1', {
      status: 'learning',
      dueDate: '2026-11-28T10:00:00.000Z',
      lastReviewed: '2026-11-28T09:00:00.000Z',
      lastRating: 'again',
      lapses: 1,
      lastMistakeDate: '2026-11-28T09:00:00.000Z',
      introducedAt: '2026-11-28T09:00:00.000Z',
    }),
    cardNativeToTarget: card('c-hakgyo-2', { isEnabled: false }),
  },
  'w-xuesheng': {
    useAudio: false,
    ttsText: 'xuesheng', // the old name of `tts`
    notes: '',
    disambiguation: '',
    cardTargetToNative: card('c-xs-1', { isSuspended: true, status: 'review', interval: 3 }),
    cardNativeToTarget: card('c-xs-2'),
  },
  'w-ren': {
    useAudio: true,
    notes: '',
    disambiguation: '',
    cardTargetToNative: card('c-ren-1'),
    cardNativeToTarget: card('c-ren-2', { isEnabled: false }),
  },
  // In no lesson any more.
  'w-orphan': { cardTargetToNative: card('c-orphan-1'), cardNativeToTarget: card('c-orphan-2') },
};

export const SENTENCES = [
  {
    id: 's1',
    targetText: '밥 먹었어요?',
    translationText: 'Did you eat rice?',
    audioUrl: null,
    useAudio: true,
    tts: null,
    notes: '',
    lessonId: 'lesson-ko',
  },
  {
    id: 's2',
    targetText: '밥이 정말 맛있다',
    translationText: 'The rice is really good',
    audioUrl: null,
    useAudio: true,
    tts: null,
    notes: '',
    lessonId: 'lesson-ko',
  },
  {
    id: 's3',
    targetText: '他是学生',
    translationText: 'He is a student',
    audioUrl: null,
    useAudio: true,
    tts: null,
    notes: '',
    lessonId: 'gone',
  },
];

export const DISCUSSIONS = {
  'w-bap:no-sentence': [
    { role: 'user', content: 'Why 밥?', createdAt: '2026-11-20T10:00:00.000Z' },
    { role: 'assistant', content: 'Because…', createdAt: '2026-11-20T10:00:05.000Z' },
  ],
  // An older per-sentence thread of the same word, earlier in time.
  'w-bap:s1': [
    { role: 'user', content: 'And in s1?', createdAt: '2026-11-19T10:00:00.000Z' },
    { role: 'assistant', content: 'Like this.', createdAt: '2026-11-19T10:00:05.000Z' },
  ],
  'lesson:lesson-zh-1': [
    { role: 'user', content: 'More words?', createdAt: '2026-11-21T10:00:00.000Z' },
  ],
  'w-deleted:no-sentence': [
    { role: 'user', content: 'Lost', createdAt: '2026-11-21T10:00:00.000Z' },
  ],
};

/** Preferences as the backup file holds them. */
export function legacyPreferences(): Record<string, unknown> {
  return {
    lingua_srs_lessons: JSON.stringify(LESSONS),
    lingua_srs_shared_vocab: JSON.stringify(SHARED_VOCAB),
    lingua_srs_sentences: JSON.stringify(SENTENCES),
    lingua_srs_ai_discussions: JSON.stringify(DISCUSSIONS),
    // This device: 2026-11-27 has 10 reviews, 6 of them recorded with a language.
    lingua_srs_daily_review_counts: JSON.stringify({ '2026-11-27': 10, '2026-11-26': 4 }),
    lingua_srs_daily_rating_counts: JSON.stringify({ '2026-11-27': { again: 2, good: 8 } }),
    lingua_srs_daily_new_card_counts: JSON.stringify({ '2026-11-27': 3 }),
    lingua_srs_language_activity: JSON.stringify({
      days: {
        ko: { '2026-11-27': { count: 4, ratings: { again: 1, good: 3 }, newCards: 1 } },
        'zh-cn': { '2026-11-27': { count: 2, ratings: { good: 2 }, newCards: 1 } },
      },
      reviews: { ko: ['2026-11-28T08:00:00.000Z'] },
    }),
    lingua_srs_review_timestamps_24h: JSON.stringify([
      '2026-11-28T08:00:00.000Z',
      '2026-11-28T08:30:00.000Z',
    ]),
    lingua_srs_sync_remote_activity: JSON.stringify({
      'other-device:2026-11-25': {
        day: '2026-11-25',
        count: 5,
        ratings: { again: 1, hard: 1, good: 2, easy: 1 },
        newCards: 2,
        reviews: [],
      },
      'other-device:2026-11-27': {
        day: '2026-11-27',
        count: 3,
        ratings: { good: 3 },
        newCards: 0,
        reviews: [],
        languages: {
          'zh-CN': { count: 3, ratings: { good: 3 }, reviews: ['2026-11-27T20:00:00.000Z'] },
        },
      },
    }),
    lingua_srs_activity_rest_language: 'ko',
    lingua_srs_active_language: 'ko',
    lingua_srs_max_reviews_24h: 100,
    lingua_srs_max_new_cards_24h: 10,
    lingua_srs_autoplay: false,
    lingua_srs_show_ai: true,
    lingua_srs_ai_instructions: 'Answer briefly.',
    lingua_srs_typed_questions: JSON.stringify({
      'ko:word:etymology': { language: 'ko', scope: 'word', template: 'Etymology?', uses: 2 },
      'zh-cn:word:tones': { language: 'zh-cn', scope: 'word', template: 'Tones?', uses: 1 },
    }),
    lingua_srs_lesson_hierarchy_order: JSON.stringify({ 'folder:unit 1': 0 }),
    lingua_srs_lesson_markdown_ids: ['lesson-ko'],
    lingua_srs_vocab_merge_history: JSON.stringify([]),
    lingua_srs_sync_state: JSON.stringify({ version: 1 }),
    lingua_srs_some_future_setting: 'x',
  };
}

export function legacyBackupJson(): string {
  return JSON.stringify({
    format: 'lingua_srs_backup',
    version: 1,
    exportedAt: '2026-11-28T09:00:00.000Z',
    preferences: { ...legacyPreferences(), lingua_srs_deepseek_api_key: 'sk-never-read' },
    lessonMarkdown: { 'lesson-ko': '# Food\n\n밥', 'lesson-gone': 'orphan' },
  });
}
