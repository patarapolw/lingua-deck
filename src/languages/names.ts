import { Strings } from '@/constants/strings';

import NAMES from './names.json';
import { UNDETERMINED } from './tags';

/*
 * A language's name for the picker and headings: "Korean" for ko. Names come from names.json,
 * generated from Node's ICU data (pnpm generate:language-names), not from Intl.DisplayNames at run
 * time: Hermes doesn't have it, so the phone showed "KO" while tests, on Node, showed "Korean".
 * A code with no name shows in capitals.
 */
const names: Readonly<Record<string, string>> = NAMES;

export function languageName(language: string): string {
  if (language === UNDETERMINED) return Strings.languages.unknown;
  return names[language] ?? language.toUpperCase();
}
