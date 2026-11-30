/*
 * The language registry: the one place outside src/languages/<language>/ where language codes
 * may appear (see the local/no-language-literals lint rule). Each language's LanguageSupport will
 * be registered here.
 */

import { languageOf, UNDETERMINED } from './tags';

/** The language of the app's own text (src/constants/strings.ts), used to name languages. */
export const UI_LANGUAGE = 'en';

/**
 * The language to speak a lesson's text in, or null for `und`, which is never spoken. Until
 * LanguageSupport (#7) gives each language its text-to-speech locale, this is the lesson's language
 * subtag itself, such as `ko`.
 */
export function speechLanguage(language: string): string | null {
  const subtag = languageOf(language);
  return subtag === UNDETERMINED ? null : subtag;
}
