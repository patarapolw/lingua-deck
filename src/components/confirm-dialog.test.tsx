import { fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { Pressable, Text } from 'react-native';

import {
  ConfirmProvider,
  useConfirm,
  useNotice,
  type ConfirmOptions,
} from '@/components/confirm-dialog';
import { Strings } from '@/constants/strings';
import { Colors, DestructiveTextColor, MinTouchSize } from '@/constants/theme';

const DELETE: ConfirmOptions = {
  title: 'Delete it?',
  message: 'It will be gone.',
  confirm: 'Delete',
  destructive: true,
};

/**
 * A screen with an Ask button that asks, and a Tell button that shows a notice; it shows the answer
 * once there is one.
 */
function Asker() {
  const confirm = useConfirm();
  const notice = useNotice();
  const [answer, setAnswer] = useState('none');
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Ask"
        onPress={() => {
          void confirm(DELETE).then((yes) => setAnswer(yes ? 'yes' : 'no'));
        }}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Tell"
        onPress={() => {
          void notice({ title: 'It failed', message: 'Try again.' }).then(() => setAnswer('seen'));
        }}
      />
      <Text>{`Answer: ${answer}`}</Text>
    </>
  );
}

/**
 * The area around the dialog, named `name`. The dialog is modal for screen readers, so the area is
 * hidden from them (on iOS) and from queries unless asked for. It comes before the dialog, whose
 * Cancel shares its name.
 */
const backdrop = async (name: string) =>
  (await screen.findAllByRole('button', { name, includeHiddenElements: true }))[0];

async function ask() {
  await fireEvent.press(screen.getByRole('button', { name: 'Ask' }));
  expect(await screen.findByRole('header', { name: DELETE.title })).toBeTruthy();
}

beforeEach(async () => {
  await render(
    <ConfirmProvider>
      <Asker />
    </ConfirmProvider>,
  );
});

describe('ConfirmProvider', () => {
  it("draws the dialog in the app's colors, with a red destructive button and 48dp targets", async () => {
    await ask();

    expect(screen.getByText(DELETE.message)).toHaveStyle({ color: Colors.light.text });
    expect(screen.getByText(DELETE.confirm)).toHaveStyle({ color: DestructiveTextColor.light });
    expect(screen.getByText(Strings.confirm.cancel)).toHaveStyle({ color: Colors.light.text });
    expect(screen.getByRole('button', { name: DELETE.confirm })).toHaveStyle({
      minHeight: MinTouchSize,
    });
  });

  it('answers yes on confirm, no on cancel, and closes', async () => {
    await ask();
    await fireEvent.press(screen.getByRole('button', { name: DELETE.confirm }));
    expect(await screen.findByText('Answer: yes')).toBeTruthy();
    expect(screen.queryByRole('header', { name: DELETE.title })).toBeNull();

    await ask();
    await fireEvent.press(screen.getByRole('button', { name: Strings.confirm.cancel }));
    expect(await screen.findByText('Answer: no')).toBeTruthy();
  });

  it('shows a notice with only OK, and resolves once it is closed', async () => {
    await fireEvent.press(screen.getByRole('button', { name: 'Tell' }));
    expect(await screen.findByRole('header', { name: 'It failed' })).toBeTruthy();
    expect(screen.getByText('Try again.')).toBeTruthy();
    expect(screen.queryByText(Strings.confirm.cancel)).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: Strings.confirm.ok }));
    expect(await screen.findByText('Answer: seen')).toBeTruthy();
    expect(screen.queryByRole('header', { name: 'It failed' })).toBeNull();

    // A tap outside closes it too.
    await fireEvent.press(screen.getByRole('button', { name: 'Tell' }));
    await fireEvent.press(await backdrop(Strings.confirm.close));
    expect(screen.queryByRole('header', { name: 'It failed' })).toBeNull();
  });

  it('answers no when tapped outside it', async () => {
    await ask();
    await fireEvent.press(await backdrop(Strings.confirm.cancel));
    expect(await screen.findByText('Answer: no')).toBeTruthy();
    expect(screen.queryByRole('header', { name: DELETE.title })).toBeNull();
  });
});
