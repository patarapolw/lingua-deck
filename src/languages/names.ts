import { Strings } from '@/constants/strings';

import { UI_LANGUAGE } from './registry';
import { UNDETERMINED } from './tags';

/*
 * A language's name for the picker: "Korean" for ko. Uses the platform's Intl.DisplayNames
 * where it exists, and the code in capitals (KO) where it doesn't, as on Hermes builds without
 * it. Each language's LanguageSupport can name itself later.
 */

type DisplayNames = { of(code: string): string | undefined };

let names: DisplayNames | null | undefined;

function displayNames(): DisplayNames | null {
  if (names !== undefined) return names;
  try {
    const Constructor = (Intl as unknown as { DisplayNames?: new (locales: string[], options: object) => DisplayNames })
      .DisplayNames;
    names = Constructor ? new Constructor([UI_LANGUAGE], { type: 'language', fallback: 'none' }) : null;
  } catch {
    names = null;
  }
  return names;
}

export function languageName(language: string): string {
  if (language === UNDETERMINED) return Strings.languages.unknown;
  try {
    const name = displayNames()?.of(language);
    if (name && name.toLowerCase() !== language.toLowerCase()) return name;
  } catch {
    // An unusual code; fall through to the code itself.
  }
  return language.toUpperCase();
}
