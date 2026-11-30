import { renderHook } from '@testing-library/react-native';
import type { RefCallback } from 'react';
import type { Field } from './use-paste-event';

import { readsClipboardAfterPaste, usePasteEvent } from './use-paste-event.web';

/** A <textarea> with a selection, and the paste listener the hook puts on it. */
function textarea(selectionStart: number, selectionEnd: number) {
  const listeners: ((event: unknown) => void)[] = [];
  return {
    selectionStart,
    selectionEnd,
    setSelectionRange: jest.fn(),
    addEventListener: jest.fn((_: string, listener: (event: unknown) => void) =>
      listeners.push(listener),
    ),
    removeEventListener: jest.fn(),
    paste(data: Record<string, string>) {
      const event = {
        clipboardData: { getData: (type: string) => data[type] ?? '' },
        preventDefault: jest.fn(),
      };
      listeners.forEach((listener) => listener(event));
      return event;
    },
  };
}

async function attach(
  onPaste: Parameters<typeof usePasteEvent>[0],
  field: ReturnType<typeof textarea>,
) {
  const { result } = await renderHook(() => usePasteEvent(onPaste));
  const ref = result.current as RefCallback<Field>;
  return ref(field as unknown as Field) as (() => void) | undefined;
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

it('never reads the clipboard after a change in the browser', async () => {
  expect(readsClipboardAfterPaste).toBe(false);
});

it('hands a paste its HTML, plain text and selection, and puts the cursor after what went in', async () => {
  const field = textarea(3, 5);
  const onPaste = jest.fn(() => '**b**');
  await attach(onPaste, field);

  const event = field.paste({ 'text/html': '<b>b</b>', 'text/plain': 'b' });

  expect(onPaste).toHaveBeenCalledWith('<b>b</b>', 'b', { start: 3, end: 5 });
  expect(event.preventDefault).toHaveBeenCalled();
  jest.runAllTimers();
  expect(field.setSelectionRange).toHaveBeenCalledWith(8, 8);
});

it("leaves the browser's paste alone when the handler returns null", async () => {
  const field = textarea(0, 0);
  await attach(() => null, field);

  const event = field.paste({ 'text/plain': 'plain' });

  expect(event.preventDefault).not.toHaveBeenCalled();
  jest.runAllTimers();
  expect(field.setSelectionRange).not.toHaveBeenCalled();
});

it('takes its listener off when the field goes', async () => {
  const field = textarea(0, 0);
  const detach = await attach(() => null, field);

  detach?.();

  expect(field.removeEventListener).toHaveBeenCalledWith('paste', expect.any(Function));
});

it('does nothing for a field that is not a DOM element', async () => {
  const { result } = await renderHook(() => usePasteEvent(() => null));
  expect((result.current as RefCallback<Field>)({} as Field)).toBeUndefined();
});
