/**
 * Recognises language codes the way BCP 47 defines them:
 * an ISO 639 language, then an optional ISO 15924 script and ISO 3166-1 region,
 * e.g. `ko`, `yue`, `zh-TW`, `zh-Hant-TW`.
 *
 * Validity comes from the ICU data built into Node (`Intl`), so no code list is kept here.
 */

type SubtagKind = 'language' | 'script' | 'region';

const names: Record<SubtagKind, Intl.DisplayNames> = {
  language: new Intl.DisplayNames(['en'], { type: 'language', fallback: 'none' }),
  script: new Intl.DisplayNames(['en'], { type: 'script', fallback: 'none' }),
  region: new Intl.DisplayNames(['en'], { type: 'region', fallback: 'none' }),
};

function displayName(kind: SubtagKind, code: string): string | undefined {
  try {
    return names[kind].of(code);
  } catch {
    return undefined;
  }
}

export type ParsedTag = {
  language: string;
  script?: string;
  region?: string;
  /** The text split on `-`, with its original case. */
  subtags: string[];
};

/**
 * Splits a well-formed BCP 47 tag into its subtags, or returns null.
 * `Intl.Locale` canonicalises case, so `'KO'` parses with `language: 'ko'`.
 */
export function parseTag(text: string): ParsedTag | null {
  let locale: Intl.Locale;
  try {
    locale = new Intl.Locale(text);
  } catch {
    return null;
  }
  return {
    language: locale.language,
    script: locale.script,
    region: locale.region,
    subtags: text.split('-'),
  };
}

/** True for a language subtag ISO 639 assigns, e.g. `ko`, `zh`, `yue`, but not `ok`. */
export const isKnownLanguage = (code: string) => displayName('language', code) !== undefined;
/** True for an ISO 15924 script, e.g. `Hant`, `Kore`. */
export const isKnownScript = (code: string) => displayName('script', code) !== undefined;
/** True for an ISO 3166-1 region, e.g. `TW`, `KR`. */
export const isKnownRegion = (code: string) => displayName('region', code) !== undefined;

/**
 * BCP 47's "undetermined" language (ISO 639-2 `und`), the app's value for an unknown language.
 * It names no language, so shared code may use it as a literal, e.g. `'und'` or `'und-Hani'`
 * for Han text that could be Chinese or Japanese.
 */
export const UNDETERMINED = 'und';

/**
 * The shape of a tag as written in code and data: a lowercase 2–3 letter language, an optional
 * 4-letter script and an optional 2-letter or 3-digit region, joined by `-` or `_` (old data has
 * `zh_TW`). Uppercase-first strings like `'KO'` or `'OK'` are left alone, since code writes
 * language codes in lowercase. Variants and extensions (`en-hello`, `en-u-ca-…`) are out of scope.
 */
const TAG_SHAPE = /^[a-z]{2,3}(?:[-_][A-Za-z]{4})?(?:[-_](?:[A-Za-z]{2}|[0-9]{3}))?$/;

/**
 * Real codes that are words this codebase uses all the time, so they are never reported:
 * `'new'` (Newari) is a card's status, and `'id'` (Indonesian) is most tables' key column. Add a
 * word only when it is a core term, not to silence one line; for that, use an eslint-disable
 * comment.
 */
const NOT_LANGUAGES: ReadonlySet<string> = new Set(['new', 'id']);

/**
 * Whether a string literal in shared code should be reported as a language code.
 *
 * It must look like a tag and its language must be one ISO 639 assigns, so `'ok'`, `'md'` and
 * `'px'` pass while `'ko'`, `'yue'` and `'zh_TW'` are reported. A script or region, when present,
 * must be real too, so `'zh-XX'` passes. `'und'` (unknown language) is never reported. Real codes that are also ordinary words (`'id'`, `'no'`, `'sm'`) are reported; silence them
 * with `// eslint-disable-next-line local/no-language-literals` where they are not languages.
 */
export function isLanguageCode(text: string): boolean {
  if (!TAG_SHAPE.test(text) || NOT_LANGUAGES.has(text)) return false;
  const tag = parseTag(text.replaceAll('_', '-'));
  if (!tag || tag.language === UNDETERMINED || !isKnownLanguage(tag.language)) return false;
  if (tag.script && !isKnownScript(tag.script)) return false;
  if (tag.region && !isKnownRegion(tag.region)) return false;
  return true;
}

/** The English name for a tag, for lint messages: `'zh-TW'` → `'Chinese (Taiwan)'`. */
export const describeTag = (text: string) => displayName('language', text) ?? text;
