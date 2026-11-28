import type { Database } from './database';

/*
 * The app's tables. Times are milliseconds since the epoch (UTC); calendar days are local
 * `YYYY-MM-DD` strings, as the old app grouped them. Languages are BCP 47 language subtags
 * ('und' when unknown). JSON columns hold small nested values that are never filtered on.
 */

const V1 = `
CREATE TABLE lessons (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  unit_title TEXT NOT NULL DEFAULT '',
  language TEXT NOT NULL,
  native_language TEXT NOT NULL,
  position INTEGER NOT NULL
);

-- A lesson's text, kept as it was written. Its format is to be rethought, so it is not parsed.
CREATE TABLE lesson_texts (
  lesson_id TEXT PRIMARY KEY NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  text TEXT NOT NULL
);

-- A word and what every lesson that has it shares: notes, audio, and its cards.
CREATE TABLE words (
  id TEXT PRIMARY KEY NOT NULL,
  language TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  disambiguation TEXT NOT NULL DEFAULT '',
  audio_url TEXT,
  use_audio INTEGER NOT NULL DEFAULT 1,
  tts TEXT
);

-- A word as one lesson has it: the lesson's own spelling, translation, readings and forms.
CREATE TABLE lesson_words (
  lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  word_id TEXT NOT NULL REFERENCES words(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  text TEXT NOT NULL,
  translation TEXT NOT NULL DEFAULT '',
  part_of_speech TEXT NOT NULL DEFAULT '',
  section_path TEXT NOT NULL DEFAULT '[]', -- JSON string[]
  readings TEXT NOT NULL DEFAULT '[]',     -- JSON string[], alternatives for one meaning
  forms TEXT NOT NULL DEFAULT '[]',        -- JSON {text, script?}[], e.g. traditional or hanja
  PRIMARY KEY (lesson_id, word_id)
);
CREATE INDEX lesson_words_word ON lesson_words(word_id);

-- One card per word and direction.
CREATE TABLE cards (
  id TEXT PRIMARY KEY NOT NULL,
  word_id TEXT NOT NULL REFERENCES words(id) ON DELETE CASCADE,
  direction TEXT NOT NULL CHECK (direction IN ('targetToNative', 'nativeToTarget')),
  enabled INTEGER NOT NULL,   -- whether this direction of the word is studied at all
  suspended INTEGER NOT NULL, -- set aside by the learner, keeping its progress
  front_hint TEXT NOT NULL DEFAULT '',
  back_notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL CHECK (status IN ('new', 'learning', 'review')),
  interval_days INTEGER NOT NULL,
  repetitions INTEGER NOT NULL,
  ease REAL NOT NULL,
  due_at INTEGER NOT NULL,
  last_reviewed_at INTEGER,
  last_rating TEXT CHECK (last_rating IN ('again', 'hard', 'good', 'easy')),
  lapses INTEGER NOT NULL,
  last_mistake_at INTEGER,
  mistakes_cleared_at INTEGER,
  introduced_at INTEGER,      -- first review; drives the new-card limit
  UNIQUE (word_id, direction)
);
CREATE INDEX cards_due ON cards(status, due_at);

CREATE TABLE sentences (
  id TEXT PRIMARY KEY NOT NULL,
  language TEXT NOT NULL,
  text TEXT NOT NULL,
  translation TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  audio_url TEXT,
  use_audio INTEGER NOT NULL DEFAULT 1,
  tts TEXT,
  lesson_id TEXT REFERENCES lessons(id) ON DELETE SET NULL
);

-- A lesson word's example sentences, with where the word is in each.
CREATE TABLE lesson_word_sentences (
  lesson_id TEXT NOT NULL,
  word_id TEXT NOT NULL,
  sentence_id TEXT NOT NULL REFERENCES sentences(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  emphasis TEXT, -- JSON {text: [start, end][], translation: [start, end][]}, UTF-16 offsets
  PRIMARY KEY (lesson_id, word_id, sentence_id),
  FOREIGN KEY (lesson_id, word_id) REFERENCES lesson_words(lesson_id, word_id) ON DELETE CASCADE
);

-- An AI chat about one word or one lesson.
CREATE TABLE discussions (
  id INTEGER PRIMARY KEY,
  word_id TEXT UNIQUE REFERENCES words(id) ON DELETE CASCADE,
  lesson_id TEXT UNIQUE REFERENCES lessons(id) ON DELETE CASCADE,
  CHECK ((word_id IS NULL) <> (lesson_id IS NULL))
);
CREATE TABLE discussion_messages (
  discussion_id INTEGER NOT NULL REFERENCES discussions(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  role TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at INTEGER,
  PRIMARY KEY (discussion_id, position)
);

-- Reviews per day, language and device: '' is this device, others came from the old app's sync.
CREATE TABLE activity_days (
  day TEXT NOT NULL,
  language TEXT NOT NULL,
  device TEXT NOT NULL DEFAULT '',
  reviews INTEGER NOT NULL,
  again INTEGER NOT NULL DEFAULT 0,
  hard INTEGER NOT NULL DEFAULT 0,
  good INTEGER NOT NULL DEFAULT 0,
  easy INTEGER NOT NULL DEFAULT 0,
  new_cards INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, language, device)
);

-- Every review. Drives the 24-hour review limit, and is the history a scheduler such as FSRS
-- learns from. Reviews brought over from the old app have no card or rating.
CREATE TABLE review_log (
  id INTEGER PRIMARY KEY,
  card_id TEXT REFERENCES cards(id) ON DELETE SET NULL,
  language TEXT NOT NULL,
  reviewed_at INTEGER NOT NULL,
  rating TEXT CHECK (rating IN ('again', 'hard', 'good', 'easy'))
);
CREATE INDEX review_log_time ON review_log(language, reviewed_at);

CREATE TABLE settings (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL -- JSON
);
`;

/** A language tag's language subtag in SQL, as languageOf() gives it: zh-CN, zh_cn → zh. */
const LANGUAGE_OF = (tag: string) =>
  `lower(substr(${tag}, 1, instr(replace(${tag}, '_', '-') || '-', '-') - 1))`;

const V2 = `
-- Settings each language has its own values for: daily limits, the AI system prompt, and the
-- suggested AI questions.
CREATE TABLE language_settings (
  language TEXT NOT NULL,
  key TEXT NOT NULL,
  value TEXT NOT NULL, -- JSON
  PRIMARY KEY (language, key)
);

-- Every language with lessons starts with what used to be the one global value.
INSERT INTO language_settings (language, key, value)
SELECT l.language, s.key, s.value
  FROM (SELECT DISTINCT language FROM lessons) l
  JOIN settings s ON s.key IN ('maxReviewsPer24h', 'maxNewCardsPer24h', 'aiInstructions');

-- Each suggested question already names its language.
WITH questions AS (
  SELECT q.key AS question, q.value AS entry, json_extract(q.value, '$.language') AS tag
    FROM (SELECT value FROM settings WHERE key = 'aiTypedQuestions' AND json_valid(value)) s,
         json_each(s.value) q
)
INSERT INTO language_settings (language, key, value)
SELECT ${LANGUAGE_OF('tag')}, 'aiTypedQuestions', json_group_object(question, json(entry))
  FROM questions
 WHERE tag IS NOT NULL AND tag <> ''
 GROUP BY 1;

DELETE FROM settings
 WHERE key IN ('maxReviewsPer24h', 'maxNewCardsPer24h', 'aiInstructions', 'aiTypedQuestions');
`;

/** Each entry upgrades the schema by one version. Never edit one that has shipped; add another. */
export const MIGRATIONS: readonly string[] = [V1, V2];

export const SCHEMA_VERSION = MIGRATIONS.length;

/**
 * Brings the database up to [SCHEMA_VERSION], as in the expo-sqlite docs: the version is kept in
 * `PRAGMA user_version`, and each step runs in a transaction.
 */
export async function migrate(db: Database): Promise<void> {
  await db.execAsync('PRAGMA foreign_keys = ON');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version', []);
  let version = row?.user_version ?? 0;
  if (version > SCHEMA_VERSION) {
    throw new Error(`The database is from a newer app version (schema ${version}).`);
  }
  while (version < SCHEMA_VERSION) {
    const step = MIGRATIONS[version];
    const next = version + 1;
    await db.withTransactionAsync(async () => {
      await db.execAsync(step);
      await db.execAsync(`PRAGMA user_version = ${next}`);
    });
    version = next;
  }
}
