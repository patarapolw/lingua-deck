import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Fragment, useRef, useState, type ComponentProps, type ComponentRef } from 'react';
import { Modal, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Strings } from '@/constants/strings';
import { DestructiveTextColor, MinTouchSize, Spacing } from '@/constants/theme';
import { useSchemeName, useTheme } from '@/hooks/use-theme';

export type HeaderMenuItem = {
  label: string;
  /** A Material icon before the label. */
  icon: ComponentProps<typeof MaterialIcons>['name'];
  /**
   * Deletes or otherwise can't be undone: red, with a line above it to set it apart from the items
   * before it.
   */
  destructive?: boolean;
  onPress: () => void;
};

/** Where the menu opens: under its button, lined up with the button's right edge. */
type Anchor = { top: number; right: number };

const IconSize = 24;

/**
 * A header's More button, which opens a menu of the screen's actions under it. Drawn in React
 * Native, so it works the same on Android, iOS and the web. Tapping an item, or anywhere outside
 * the menu, closes it; an item's action runs once it has closed.
 *
 * Accessible by design: the button and each item are at least 48dp tall, a destructive item is
 * told apart by its icon and a line as well as its color, a press shows as a background rather
 * than fading the text, and the menu has a border, since shadows don't show in dark mode.
 */
export function HeaderMenu({ items }: { items: HeaderMenuItem[] }) {
  const button = useRef<ComponentRef<typeof View>>(null);
  const [anchor, setAnchor] = useState<Anchor | null>(null);
  const { width } = useWindowDimensions();
  const theme = useTheme();
  const destructive = DestructiveTextColor[useSchemeName()];

  const open = () => {
    // Opens at a fallback place at once; measuring moves it under the button.
    setAnchor({ top: Spacing.six, right: Spacing.three });
    button.current?.measureInWindow((x, y, buttonWidth, height) => {
      setAnchor({ top: y + height, right: width - (x + buttonWidth) });
    });
  };
  const close = () => setAnchor(null);

  return (
    <>
      <Pressable
        ref={button}
        accessibilityRole="button"
        accessibilityLabel={Strings.menu.more}
        accessibilityState={{ expanded: anchor !== null }}
        onPress={open}
        style={({ pressed }) => [
          styles.button,
          pressed && { backgroundColor: theme.backgroundSelected },
        ]}>
        <MaterialIcons name="more-vert" size={IconSize} color={theme.text} />
      </Pressable>
      <Modal visible={anchor !== null} transparent animationType="fade" onRequestClose={close}>
        <Pressable
          style={styles.backdrop}
          onPress={close}
          accessibilityRole="button"
          accessibilityLabel={Strings.menu.close}
        />
        {anchor && (
          <View
            accessibilityRole="menu"
            style={[
              styles.menu,
              {
                top: anchor.top,
                right: anchor.right,
                backgroundColor: theme.backgroundElement,
                borderColor: theme.backgroundSelected,
              },
            ]}>
            {items.map((item, index) => {
              const color = item.destructive ? destructive : theme.text;
              return (
                <Fragment key={item.label}>
                  {item.destructive && index > 0 && (
                    <View style={[styles.divider, { backgroundColor: theme.backgroundSelected }]} />
                  )}
                  <Pressable
                    accessibilityRole="menuitem"
                    // Named by its label alone: the icon is a font glyph, which would be read too.
                    accessibilityLabel={item.label}
                    onPress={() => {
                      close();
                      item.onPress();
                    }}
                    style={({ pressed }) => [
                      styles.item,
                      pressed && { backgroundColor: theme.backgroundSelected },
                    ]}>
                    <MaterialIcons name={item.icon} size={IconSize} color={color} />
                    <ThemedText style={{ color }}>{item.label}</ThemedText>
                  </Pressable>
                </Fragment>
              );
            })}
          </View>
        )}
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  // Padded so the tap area is 48dp around the 24dp icon.
  button: {
    padding: (MinTouchSize - IconSize) / 2,
    borderRadius: MinTouchSize / 2,
  },
  backdrop: StyleSheet.absoluteFill,
  menu: {
    position: 'absolute',
    minWidth: 180,
    paddingVertical: Spacing.one,
    borderRadius: Spacing.two,
    borderWidth: 1,
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: Spacing.two,
    shadowOffset: { width: 0, height: Spacing.half },
  },
  // A floor, not a fixed height, so a large system font grows the item instead of clipping it.
  item: {
    minHeight: MinTouchSize,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
  },
  divider: { height: 1, marginVertical: Spacing.one },
});
