/** BCP 47's "undetermined" language: the app's value when a language is unknown. */
export const UNDETERMINED = 'und';

/**
 * The language a tag names, as the app stores it: the lowercase ISO 639 language subtag, with
 * script, region and the rest dropped. `zh-CN`, `zh_cn` and `zh` are all `zh`; regions get no
 * special handling. Anything that doesn't start with a 2–3 letter language is `und`.
 *
 * Written by hand rather than with `Intl.Locale`, which Hermes doesn't fully support.
 */
export function languageOf(tag: string | null | undefined): string {
  const language = (tag ?? '').trim().split(/[-_]/)[0].toLowerCase();
  return /^[a-z]{2,3}$/.test(language) ? language : UNDETERMINED;
}
