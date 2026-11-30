import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import { StyleSheet, useColorScheme } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import AppTabs from '@/components/app-tabs';
import { ConfirmProvider } from '@/components/confirm-dialog';
import { AppDatabaseProvider } from '@/data/app-database';

export default function RootLayout() {
  const colorScheme = useColorScheme();
  return (
    // react-native-gesture-handler (a peer of expo-router) needs this at the root.
    <GestureHandlerRootView style={styles.root}>
      <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
        {/* Confirmation dialogs in the app's colors, for any screen (see useConfirm). */}
        <ConfirmProvider>
          <AppDatabaseProvider>
            <AppTabs />
          </AppDatabaseProvider>
        </ConfirmProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
