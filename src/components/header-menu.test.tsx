import { fireEvent, render, screen } from '@testing-library/react-native';

import { HeaderMenu } from '@/components/header-menu';
import { Strings } from '@/constants/strings';
import { Colors, DestructiveTextColor, MinTouchSize } from '@/constants/theme';

describe('HeaderMenu', () => {
  const items = () => [
    { label: 'Related…', icon: 'list' as const, onPress: jest.fn() },
    { label: 'Delete', icon: 'delete' as const, destructive: true, onPress: jest.fn() },
  ];

  it('has 48dp tap areas, and sets a destructive item apart by a line and its color', async () => {
    const [related, remove] = items();
    await render(<HeaderMenu items={[related, remove]} />);

    const more = screen.getByRole('button', { name: Strings.menu.more });
    expect(more).toHaveStyle({ padding: (MinTouchSize - 24) / 2 });
    await fireEvent.press(more);

    const relatedItem = screen.getByRole('menuitem', { name: 'Related…' });
    const deleteItem = screen.getByRole('menuitem', { name: 'Delete' });
    for (const item of [relatedItem, deleteItem]) {
      expect(item).toHaveStyle({ minHeight: MinTouchSize });
    }
    expect(screen.getByText('Delete')).toHaveStyle({ color: DestructiveTextColor.light });
    expect(screen.getByText('Related…')).toHaveStyle({ color: Colors.light.text });

    // A line just before Delete, and nowhere else.
    const menu = deleteItem.parent!;
    expect(menu.props.accessibilityRole).toBe('menu');
    const children = menu.children as { props: Record<string, unknown> }[];
    expect(children).toHaveLength(3);
    expect(children[1]).toHaveStyle({ height: 1 });
    expect(children[2]).toBe(deleteItem);
  });

  it('closes, then runs the picked item', async () => {
    const [related, remove] = items();
    await render(<HeaderMenu items={[related, remove]} />);

    await fireEvent.press(screen.getByRole('button', { name: Strings.menu.more }));
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Delete' }));

    expect(remove.onPress).toHaveBeenCalledTimes(1);
    expect(related.onPress).not.toHaveBeenCalled();
    expect(screen.queryByRole('menuitem', { name: 'Delete' })).toBeNull();
  });
});
