/*
 * Writes src/languages/names.json: the English name of every ISO 639 language code Node's ICU
 * data can name, two letters (ko) and three (yue). The app reads names from it, because Hermes
 * has no Intl.DisplayNames. Run after a Node upgrade if names should follow newer CLDR data:
 *   pnpm generate:language-names
 */
import { writeFileSync } from 'node:fs';

import { UI_LANGUAGE } from '@/languages/registry';

const names = new Intl.DisplayNames([UI_LANGUAGE], { type: 'language', fallback: 'none' });
const letters = 'abcdefghijklmnopqrstuvwxyz';
const codes: string[] = [];
for (const a of letters) {
  for (const b of letters) {
    codes.push(a + b);
    for (const c of letters) codes.push(a + b + c);
  }
}

const table: Record<string, string> = {};
for (const code of codes.sort()) {
  let name: string | undefined;
  try {
    name = names.of(code);
  } catch {
    continue;
  }
  // Skip codes ICU only echoes back, and the "undetermined" code, which the app names itself.
  if (name && name.toLowerCase() !== code && code !== 'und') table[code] = name;
}

writeFileSync('src/languages/names.json', `${JSON.stringify(table, null, 2)}\n`);
console.log(`${Object.keys(table).length} language names written to src/languages/names.json`);
