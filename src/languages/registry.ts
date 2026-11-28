/*
 * The language registry: the one place outside src/languages/<language>/ where language codes
 * may appear (see the local/no-language-literals lint rule). Each language's LanguageSupport will
 * be registered here.
 */

/** The language of the app's own text (src/constants/strings.ts), used to name languages. */
export const UI_LANGUAGE = 'en';
