import { SCHEMA_VERSION } from '@/data/schema';

import type { AppData } from './app-data';
import { rewriteLegacyMarkup } from './legacy/convert';

/*
 * The app's backup file: AppData as JSON in an envelope that says what it is and which version
 * wrote it, so a later app can read it, upgrading it if the format changes.
 */

export const BACKUP_FORMAT = 'lingua-deck-backup';
export const BACKUP_VERSION = 1;

type BackupFile = {
  format: typeof BACKUP_FORMAT;
  version: number;
  /** The database schema the data came from, for reference when debugging a restore. */
  schemaVersion: number;
  exportedAt: string;
  data: AppData;
};

export function writeBackup(data: AppData, now: number): string {
  const file: BackupFile = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date(now).toISOString(),
    data,
  };
  return JSON.stringify(file);
}

/** Which kind of backup a file is, or null when it is neither. */
export function backupKind(json: string): 'lingua-deck' | 'lingua_srs' | null {
  // Only the start is needed, and backups can be tens of megabytes.
  const head = json.slice(0, 200);
  if (/"format"\s*:\s*"lingua-deck-backup"/.test(head)) return 'lingua-deck';
  if (/"format"\s*:\s*"lingua_srs_backup"/.test(head)) return 'lingua_srs';
  return null;
}

export function readBackup(json: string): AppData {
  const file = JSON.parse(json) as Partial<BackupFile>;
  if (file.format !== BACKUP_FORMAT || typeof file.version !== 'number' || !file.data) {
    throw new Error('This is not a Lingua Deck backup.');
  }
  if (file.version > BACKUP_VERSION) {
    throw new Error(
      'This backup is from a newer version of the app. Update the app to restore it.',
    );
  }
  // Fill anything a version 1 backup might be missing, so an older or partial file still loads.
  const empty: AppData = {
    lessons: [],
    lessonTexts: [],
    words: [],
    lessonWords: [],
    cards: [],
    sentences: [],
    lessonWordSentences: [],
    discussions: [],
    activityDays: [],
    reviewLog: [],
    settings: {},
    languageSettings: {},
  };
  const data = { ...empty, ...file.data };
  // A backup made before the lesson tags still has the old app's notation; restore it in the tags,
  // as a restore from the old app does.
  return {
    ...data,
    lessonTexts: data.lessonTexts.map((t) => ({ ...t, text: rewriteLegacyMarkup(t.text) })),
  };
}
