import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LanguagePicker } from '@/components/language-picker';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';

type ScreenProps = {
  title: string;
  children?: ReactNode;
};

/**
 * The frame every tab screen shares: safe area, a top bar with the title and the language picker,
 * and a readable content width. The tab
 * bar takes care of the bottom edge, so content runs down to it; scroll views add their own
 * bottom padding (ScrollBottomPadding).
 */
export function Screen({ title, children }: ScreenProps) {
  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        <View style={styles.bar}>
          <ThemedText
            type="subtitle"
            accessibilityRole="header"
            style={styles.title}
            numberOfLines={1}>
            {title}
          </ThemedText>
          <LanguagePicker />
        </View>
        {children}
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
  },
  bar: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  title: { flex: 1 },
  safeArea: {
    flex: 1,
    gap: Spacing.three,
    maxWidth: MaxContentWidth,
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
  },
});
