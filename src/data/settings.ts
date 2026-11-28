import { DEFAULT_LIMITS, type DailyLimits } from '@/study/counts';

import type { Database } from './database';

/*
 * Settings are JSON values. Global ones live in `settings` (the selected language, autoplay,
 * show AI); others each language has its own value for, in `language_settings` (daily limits,
 * the AI system prompt, suggested AI questions).
 */

function parse<T>(row: { value: string } | null, fallback: T): T {
  if (!row) return fallback;
  try {
    return JSON.parse(row.value) as T;
  } catch {
    return fallback;
  }
}

/** A global setting, or `fallback` when it is missing or not valid JSON. */
export async function readSetting<T>(db: Database, key: string, fallback: T): Promise<T> {
  return parse(await db.getFirstAsync('SELECT value FROM settings WHERE key = ?', [key]), fallback);
}

export async function writeSetting(db: Database, key: string, value: unknown): Promise<void> {
  await db.runAsync(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value',
    [key, JSON.stringify(value)],
  );
}

/** One language's value of a per-language setting, or `fallback`. */
export async function readLanguageSetting<T>(
  db: Database,
  language: string,
  key: string,
  fallback: T,
): Promise<T> {
  return parse(
    await db.getFirstAsync('SELECT value FROM language_settings WHERE language = ? AND key = ?', [
      language,
      key,
    ]),
    fallback,
  );
}

export async function writeLanguageSetting(
  db: Database,
  language: string,
  key: string,
  value: unknown,
): Promise<void> {
  await db.runAsync(
    `INSERT INTO language_settings (language, key, value) VALUES (?, ?, ?)
       ON CONFLICT (language, key) DO UPDATE SET value = excluded.value`,
    [language, key, JSON.stringify(value)],
  );
}

/** A count from settings: a whole number, 0 or more. */
const wholeNumber = (value: unknown, fallback: number) =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : fallback;

/** Keys of the settings each language has its own value for. */
export const LanguageSettingKeys = {
  maxReviews: 'maxReviewsPer24h',
  maxNewCards: 'maxNewCardsPer24h',
  aiInstructions: 'aiInstructions',
  aiTypedQuestions: 'aiTypedQuestions',
} as const;

export type LanguageSettings = { language: string; limits: DailyLimits; aiInstructions: string };

/** What the Settings tab shows for `language`; null when there is no language yet. */
export async function loadLanguageSettings(
  db: Database,
  _now: number,
  language: string | null,
): Promise<LanguageSettings | null> {
  if (!language) return null;
  return {
    language,
    limits: await readLimits(db, language),
    aiInstructions: String(
      await readLanguageSetting(db, language, LanguageSettingKeys.aiInstructions, ''),
    ),
  };
}

/** A limit as typed: a whole number, 0 or more, or null when it isn't one. */
export function parseLimit(text: string): number | null {
  const trimmed = text.trim();
  return /^\d+$/.test(trimmed) ? Number(trimmed) : null;
}

/** `language`'s limits per 24 hours. */
export async function readLimits(db: Database, language: string): Promise<DailyLimits> {
  return {
    maxReviews: wholeNumber(
      await readLanguageSetting(
        db,
        language,
        LanguageSettingKeys.maxReviews,
        DEFAULT_LIMITS.maxReviews,
      ),
      DEFAULT_LIMITS.maxReviews,
    ),
    maxNewCards: wholeNumber(
      await readLanguageSetting(
        db,
        language,
        LanguageSettingKeys.maxNewCards,
        DEFAULT_LIMITS.maxNewCards,
      ),
      DEFAULT_LIMITS.maxNewCards,
    ),
  };
}
