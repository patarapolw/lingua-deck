import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useRef, useState, type ComponentRef } from 'react';
import { Modal, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type HeaderMenuItem = { label: string; onPress: () => void };

/** Where the menu opens: under its button, lined up with the button's right edge. */
type Anchor = { top: number; right: number };

/**
 * A header's More button, which opens a menu of the screen's actions under it. Drawn in React
 * Native, so it works the same on Android, iOS and the web. Tapping an item, or anywhere outside
 * the menu, closes it; an item's action runs once it has closed.
 */
export function HeaderMenu({ items }: { items: HeaderMenuItem[] }) {
  const button = useRef<ComponentRef<typeof View>>(null);
  const [anchor, setAnchor] = useState<Anchor | null>(null);
  const { width } = useWindowDimensions();
  const theme = useTheme();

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
        hitSlop={Spacing.two}
        style={({ pressed }) => pressed && styles.pressed}>
        <MaterialIcons name="more-vert" size={24} color={theme.text} />
      </Pressable>
      <Modal visible={anchor !== null} transparent animationType="fade" onRequestClose={close}>
        <Pressable
          style={styles.backdrop}
          onPress={close}
          accessibilityRole="button"
          accessibilityLabel={Strings.menu.close}
        />
        {anchor && (
          <ThemedView
            type="backgroundElement"
            accessibilityRole="menu"
            style={[styles.menu, { top: anchor.top, right: anchor.right }]}>
            {items.map((item) => (
              <Pressable
                key={item.label}
                accessibilityRole="menuitem"
                onPress={() => {
                  close();
                  item.onPress();
                }}
                style={({ pressed }) => [styles.item, pressed && styles.pressed]}>
                <ThemedText>{item.label}</ThemedText>
              </Pressable>
            ))}
          </ThemedView>
        )}
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: StyleSheet.absoluteFill,
  menu: {
    position: 'absolute',
    minWidth: 160,
    paddingVertical: Spacing.one,
    borderRadius: Spacing.two,
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: Spacing.two,
    shadowOffset: { width: 0, height: Spacing.half },
  },
  item: { paddingVertical: Spacing.two, paddingHorizontal: Spacing.three },
  pressed: { opacity: 0.7 },
});
