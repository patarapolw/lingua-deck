import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { useLanguage } from '@/data/context';
import { languageName } from '@/languages/names';

/**
 * The language every tab shows, as a button that opens the list of languages. Shows nothing
 * while there is only one language, since there is nothing to pick.
 */
export function LanguagePicker() {
  const { language, languages, setLanguage } = useLanguage();
  const [open, setOpen] = useState(false);
  if (!language || languages.length < 2) return null;

  const name = languageName(language);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={Strings.languages.picker(name)}
        accessibilityHint={Strings.languages.pickerHint}
        onPress={() => setOpen(true)}
        style={({ pressed }) => pressed && styles.pressed}>
        <ThemedView type="backgroundElement" style={styles.button}>
          <ThemedText type="smallBold">{name} ▾</ThemedText>
        </ThemedView>
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)} accessibilityRole="none">
          <ThemedView type="backgroundElement" style={styles.sheet}>
            <ThemedText type="smallBold" accessibilityRole="header" style={styles.sheetTitle}>
              {Strings.languages.choose}
            </ThemedText>
            {languages.map((option) => {
              const selected = option === language;
              return (
                <Pressable
                  key={option}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  onPress={() => {
                    setLanguage(option);
                    setOpen(false);
                  }}
                  style={({ pressed }) => pressed && styles.pressed}>
                  <ThemedView
                    type={selected ? 'backgroundSelected' : 'backgroundElement'}
                    style={styles.option}>
                    <ThemedText>{languageName(option)}</ThemedText>
                    <View style={styles.check}>{selected && <ThemedText>✓</ThemedText>}</View>
                  </ThemedView>
                </Pressable>
              );
            })}
          </ThemedView>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.7 },
  button: {
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.three,
    borderRadius: Spacing.four,
  },
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: Spacing.four,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
  },
  sheet: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 360,
    padding: Spacing.three,
    borderRadius: Spacing.four,
    gap: Spacing.one,
  },
  sheetTitle: { marginBottom: Spacing.two },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    borderRadius: Spacing.two,
  },
  check: { width: 24, alignItems: 'flex-end' },
});
