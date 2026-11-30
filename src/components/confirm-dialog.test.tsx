import { fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { Pressable, Text } from 'react-native';

import { ConfirmProvider, useConfirm, type ConfirmOptions } from '@/components/confirm-dialog';
import { Strings } from '@/constants/strings';
import { Colors, DestructiveTextColor, MinTouchSize } from '@/constants/theme';

const DELETE: ConfirmOptions = {
  title: 'Delete it?',
  message: 'It will be gone.',
  confirm: 'Delete',
  destructive: true,
};

/** A screen with an Ask button that asks, and shows the answer once there is one. */
function Asker() {
  const confirm = useConfirm();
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
      <Text>{`Answer: ${answer}`}</Text>
    </>
  );
}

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
    // The backdrop is named Cancel for screen readers too; the dialog's own button is the last.
    await fireEvent.press(screen.getAllByRole('button', { name: Strings.confirm.cancel }).at(-1)!);
    expect(await screen.findByText('Answer: no')).toBeTruthy();
  });

  it('answers no when tapped outside it', async () => {
    await ask();
    await fireEvent.press(screen.getAllByRole('button', { name: Strings.confirm.cancel })[0]);
    expect(await screen.findByText('Answer: no')).toBeTruthy();
    expect(screen.queryByRole('header', { name: DELETE.title })).toBeNull();
  });
});
