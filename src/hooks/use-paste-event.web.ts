import { useCallback, useLayoutEffect, useRef, type Ref } from 'react';

import type { Field, PasteHandler } from './use-paste-event';

export type { PasteHandler, PasteSelection } from './use-paste-event';

/**
 * The browser's paste event carries the HTML, so the clipboard is never read after a change.
 * Reading it from a script asks first: Firefox shows its own "Paste" menu, which takes the
 * keyboard.
 */
export const readsClipboardAfterPaste = false;

/**
 * A ref for a TextInput that hands its pastes (Ctrl+V, or Paste from the browser's menu) to
 * `onPaste`. When it returns text, that goes in instead of the browser's paste, with the cursor
 * after it. react-native-web doesn't pass `onPaste` on, so the listener goes on the <textarea>.
 */
export function usePasteEvent(onPaste: PasteHandler): Ref<Field> {
  // The latest handler, without attaching the listener again on every render.
  const handler = useRef(onPaste);
  useLayoutEffect(() => {
    handler.current = onPaste;
  });

  return useCallback((input: Field | null) => {
    const field = input as unknown as HTMLTextAreaElement | null;
    if (!field?.addEventListener) return;

    const listener = (event: ClipboardEvent) => {
      const data = event.clipboardData;
      if (!data) return;
      const start = field.selectionStart;
      const text = handler.current(data.getData('text/html'), data.getData('text/plain'), {
        start,
        end: field.selectionEnd,
      });
      if (text === null) return;
      event.preventDefault();
      // The new value renders first; then the cursor goes after the paste, not to the end.
      requestAnimationFrame(() =>
        field.setSelectionRange(start + text.length, start + text.length),
      );
    };
    field.addEventListener('paste', listener);
    return () => field.removeEventListener('paste', listener);
  }, []);
}
