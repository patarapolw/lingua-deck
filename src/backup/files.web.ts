import type { DocumentPickerAsset } from 'expo-document-picker';

/**
 * The text of a file picked with expo-document-picker, from the browser's own `File`:
 * expo-file-system has no web support.
 */
export function readPickedFile(asset: DocumentPickerAsset): Promise<string> {
  if (!asset.file) throw new Error(`can't read ${asset.name}`);
  return asset.file.text();
}

/**
 * Saves a file as a browser download. Firefox and Safari can't pick a folder, so on the web every
 * backup is a download.
 */
export const downloadFile: ((name: string, text: string) => void) | null = (name, text) => {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  // The click starts the download before the address is let go.
  setTimeout(() => URL.revokeObjectURL(url), 0);
};
