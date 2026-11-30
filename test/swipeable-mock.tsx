import type { ReactNode } from 'react';
import { View } from 'react-native';

/*
 * ReanimatedSwipeable needs Reanimated's native worklets, which Jest doesn't have, and Jest can't
 * swipe anyway. This stand-in shows the row with its actions already revealed, so tests can press
 * them; `close` is a mock they can check.
 */
type Methods = {
  close: () => void;
  openLeft: () => void;
  openRight: () => void;
  reset: () => void;
};

export const swipeableMethods: Methods = {
  close: jest.fn(),
  openLeft: jest.fn(),
  openRight: jest.fn(),
  reset: jest.fn(),
};

export default function Swipeable({
  children,
  renderLeftActions,
  renderRightActions,
}: {
  children?: ReactNode;
  renderLeftActions?: (progress: unknown, translation: unknown, methods: Methods) => ReactNode;
  renderRightActions?: (progress: unknown, translation: unknown, methods: Methods) => ReactNode;
}) {
  return (
    <View>
      {renderLeftActions?.(undefined, undefined, swipeableMethods)}
      {children}
      {renderRightActions?.(undefined, undefined, swipeableMethods)}
    </View>
  );
}

export type SwipeableMethods = Methods;
