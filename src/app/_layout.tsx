import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { useLedger } from '../state/store';
import { AppText, Button } from '../ui/primitives';
import { colors, space } from '../ui/theme';

void SplashScreen.preventAutoHideAsync();

const navigationTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: colors.bg,
    card: colors.bgElevated,
    border: colors.border,
    text: colors.text,
    primary: colors.accent,
  },
};

export default function RootLayout() {
  const status = useLedger((state) => state.status);
  const error = useLedger((state) => state.error);
  const init = useLedger((state) => state.init);
  const reload = useLedger((state) => state.reload);

  useEffect(() => {
    void init().finally(() => {
      void SplashScreen.hideAsync();
    });
  }, [init]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') void reload().catch(() => undefined);
    });
    return () => subscription.remove();
  }, [reload]);

  if (status === 'error') {
    return (
      <SafeAreaProvider>
        <View style={styles.boot}>
          <AppText variant="heading">Database tidak bisa dibuka</AppText>
          <AppText variant="body" tone="muted">
            {error ?? 'Coba tutup lalu buka lagi aplikasi ini.'}
          </AppText>
          <Button label="Coba lagi" onPress={() => void init()} style={styles.retry} />
        </View>
      </SafeAreaProvider>
    );
  }

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <ThemeProvider value={navigationTheme}>
          <StatusBar style="light" />
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: colors.bg },
              animation: 'slide_from_right',
            }}
          >
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="entri" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
            <Stack.Screen name="transaksi/[id]" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
            <Stack.Screen name="scan/index" />
            <Stack.Screen name="scan/konfirmasi" />
            <Stack.Screen name="pengaturan" />
          </Stack>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

export const unstable_settings = {
  initialRouteName: '(tabs)',
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  boot: {
    flex: 1,
    backgroundColor: colors.bg,
    justifyContent: 'center',
    padding: space.xxl,
    gap: space.md,
  },
  retry: { marginTop: space.lg },
});
