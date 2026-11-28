/*
 * Reading lingua_srs data. The old app kept everything in SharedPreferences under
 * `lingua_srs_*` keys, mostly as JSON strings. Its backup file is those preferences as they are,
 * plus each lesson's text; a SharedPreferences XML file pulled from a phone holds the same
 * values. Both are read into the same `LegacyInput`, so one converter handles either.
 */

/** Preference values by key (without Flutter's `flutter.` prefix). */
export type LegacyPreferences = Record<string, unknown>;

export type LegacyInput = {
  preferences: LegacyPreferences;
  /** Each lesson's text by lesson id. */
  lessonTexts: Record<string, string>;
};

const KEY_PREFIX = 'lingua_srs_';

/** Never read, whatever the source: a secret the old app kept on the device. */
const SECRET_KEYS = new Set(['lingua_srs_deepseek_api_key']);

const keep = (key: string) => key.startsWith(KEY_PREFIX) && !SECRET_KEYS.has(key);

/** Reads a backup file made by lingua_srs (`lingua_srs_backup`, version 1). */
export function readLegacyBackup(json: string): LegacyInput {
  const backup = JSON.parse(json) as {
    format?: unknown;
    version?: unknown;
    preferences?: unknown;
    lessonMarkdown?: unknown;
  };
  if (backup.format !== 'lingua_srs_backup' || backup.version !== 1) {
    throw new Error('This is not a lingua_srs backup (format "lingua_srs_backup", version 1).');
  }
  const preferences: LegacyPreferences = {};
  if (backup.preferences && typeof backup.preferences === 'object') {
    for (const [key, value] of Object.entries(backup.preferences)) {
      if (keep(key)) preferences[key] = value;
    }
  }
  const lessonTexts: Record<string, string> = {};
  if (backup.lessonMarkdown && typeof backup.lessonMarkdown === 'object') {
    for (const [id, text] of Object.entries(backup.lessonMarkdown)) {
      if (typeof text === 'string') lessonTexts[id] = text;
    }
  }
  return { preferences, lessonTexts };
}

/** How Flutter's shared_preferences marks a string list stored as a JSON string. */
const STRING_LIST_PREFIX = 'VGhpcyBpcyB0aGUgcHJlZml4IGZvciBhIGxpc3Qu!';

function unescapeXml(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|quot|apos|lt|gt|amp);/gi, (_, entity: string) => {
    const lower = entity.toLowerCase();
    if (lower.startsWith('#x')) return String.fromCodePoint(parseInt(lower.slice(2), 16));
    if (lower.startsWith('#')) return String.fromCodePoint(parseInt(lower.slice(1), 10));
    return { quot: '"', apos: "'", lt: '<', gt: '>', amp: '&' }[lower] ?? '';
  });
}

/**
 * Reads Android's `FlutterSharedPreferences.xml`. Strings, numbers, booleans and string lists
 * come back as the backup file has them.
 */
export function readSharedPreferencesXml(xml: string): LegacyPreferences {
  const preferences: LegacyPreferences = {};
  const entry =
    /<(string|long|int|float|double|boolean)\s+name="([^"]*)"(?:\s+value="([^"]*)")?\s*(?:\/>|>([\s\S]*?)<\/\1>)/g;
  for (const [, type, rawName, attribute, body] of xml.matchAll(entry)) {
    const key = unescapeXml(rawName).replace(/^flutter\./, '');
    if (!keep(key)) continue;
    const text = unescapeXml(attribute ?? body ?? '');
    switch (type) {
      case 'string':
        preferences[key] = text.startsWith(STRING_LIST_PREFIX)
          ? JSON.parse(text.slice(STRING_LIST_PREFIX.length))
          : text;
        break;
      case 'boolean':
        preferences[key] = text === 'true';
        break;
      default:
        preferences[key] = Number(text);
    }
  }
  return preferences;
}

/** The lesson id a lesson file is for: lingua_srs names them by the id in base64url, plus `.md`. */
export function lessonIdFromFileName(fileName: string): string | null {
  const match = /^([A-Za-z0-9_-]+={0,2})\.md$/.exec(fileName.split('/').pop() ?? '');
  if (!match) return null;
  try {
    return decodeBase64Url(match[1]);
  } catch {
    return null;
  }
}

const BASE64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

/**
 * Base64url to ASCII text, without `atob`, `Buffer` or `TextDecoder`, which Hermes lacks in
 * places. Lesson ids are ASCII UUIDs, so anything else is rejected.
 */
function decodeBase64Url(text: string): string {
  const bytes: number[] = [];
  let bits = 0;
  let value = 0;
  for (const char of text.replace(/=+$/, '')) {
    const digit = BASE64.indexOf(char === '+' ? '-' : char === '/' ? '_' : char);
    if (digit < 0) throw new Error('not base64');
    value = (value << 6) | digit;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((value >> bits) & 0xff);
    }
  }
  if (bytes.some((byte) => byte < 0x20 || byte > 0x7e)) throw new Error('not ASCII');
  return String.fromCharCode(...bytes);
}
