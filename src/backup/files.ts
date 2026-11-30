import type { DocumentPickerAsset } from 'expo-document-picker';
import { File } from 'expo-file-system';

/** The text of a file picked with expo-document-picker, read from its content:// URI. */
export function readPickedFile(asset: DocumentPickerAsset): Promise<string> {
  return new File(asset.uri).text();
}

/**
 * Saves a file as a browser download, where there is no folder to save into. Null on Android,
 * which saves backups into a folder the learner picks (see src/app/settings.tsx).
 */
export const downloadFile: ((name: string, text: string) => void) | null = null;
