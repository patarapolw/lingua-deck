import type { ComponentRef, Ref } from 'react';
import type { TextInput } from 'react-native';

/** The field a paste goes into. */
export type Field = ComponentRef<typeof TextInput>;

/** Where a paste goes in the field: the selection it replaces. */
export type PasteSelection = { start: number; end: number };

/**
 * Given the pasted HTML and plain text, puts in what the paste should be and returns it, or
 * returns null to let the paste go in as it is.
 */
export type PasteHandler = (
  html: string,
  plain: string,
  selection: PasteSelection,
) => string | null;

/**
 * Whether a change that looks like a paste is followed by reading the clipboard, to put the page
 * back as Markdown. On Android, the system's Paste only changes the text, so the clipboard is read
 * after. (The web gets the paste itself: see use-paste-event.web.ts.)
 */
export const readsClipboardAfterPaste = true;

/** A ref for a TextInput that hands its pastes to `onPaste`. Android has no paste event: none. */
export function usePasteEvent(_onPaste: PasteHandler): Ref<Field> | undefined {
  return undefined;
}
