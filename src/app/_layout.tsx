import { Barlow_400Regular, Barlow_600SemiBold, Barlow_700Bold } from '@expo-google-fonts/barlow';
import { BarlowCondensed_800ExtraBold } from '@expo-google-fonts/barlow-condensed';
import { JetBrainsMono_400Regular, JetBrainsMono_700Bold } from '@expo-google-fonts/jetbrains-mono';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { AppOpeningOverlay } from '@/components/app-opening-splash';
import { PersistentTabBar } from '@/components/tab-bar';
import { RoleProvider } from '@/contexts/role-context';
import { AppThemeProvider, useTheme } from '@/contexts/theme-context';

SplashScreen.preventAutoHideAsync();
SplashScreen.setOptions({ duration: 0, fade: false });

const TAB_SCREEN_OPTIONS = {
  animation: 'fade' as const,
  animationDuration: 150,
};

function RootNavigator({ fontsReady }: { fontsReady: boolean }) {
  const { isDark, palette, statusBarStyle, themeReady } = useTheme();

  const navTheme = useMemo(() => {
    const base = isDark ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        background: palette.bgPage,
        card: palette.bgSurface,
        text: palette.textPrimary,
        border: palette.borderDefault,
        primary: palette.bgAccent,
      },
    };
  }, [isDark, palette]);

  return (
    <ThemeProvider value={navTheme}>
      <RoleProvider>
        <StatusBar style={statusBarStyle} />
        <View style={[styles.root, { backgroundColor: palette.bgPage }]}>
          {themeReady ? (
            <>
              <View style={styles.stackWrap}>
                <Stack
                  screenOptions={{
                    headerShown: false,
                    contentStyle: { backgroundColor: palette.bgPage },
                  }}>
                  <Stack.Screen name="index" options={TAB_SCREEN_OPTIONS} />
                  <Stack.Screen name="dispatch/my-dispatches" options={TAB_SCREEN_OPTIONS} />
                  <Stack.Screen name="gate/index" options={TAB_SCREEN_OPTIONS} />
                  <Stack.Screen name="gate/shipments" options={TAB_SCREEN_OPTIONS} />
                  <Stack.Screen name="receiving/index" options={TAB_SCREEN_OPTIONS} />
                  <Stack.Screen name="receiving/incoming" options={TAB_SCREEN_OPTIONS} />
                  <Stack.Screen name="receiving/shipments" options={TAB_SCREEN_OPTIONS} />
                  <Stack.Screen name="manager/index" options={TAB_SCREEN_OPTIONS} />
                  <Stack.Screen name="manager/shipments" options={TAB_SCREEN_OPTIONS} />
                  <Stack.Screen name="manager/alerts" options={TAB_SCREEN_OPTIONS} />
                  <Stack.Screen name="alerts" options={TAB_SCREEN_OPTIONS} />
                  <Stack.Screen name="profile" options={TAB_SCREEN_OPTIONS} />
                </Stack>
              </View>
              <PersistentTabBar />
            </>
          ) : null}
        </View>
        <AppOpeningOverlay ready={fontsReady && themeReady} />
      </RoleProvider>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Barlow_400Regular,
    Barlow_600SemiBold,
    Barlow_700Bold,
    BarlowCondensed_800ExtraBold,
    JetBrainsMono_400Regular,
    JetBrainsMono_700Bold,
  });

  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.documentElement.dataset.hydrated = 'true';
    }
  }, []);

  const fontsReady = fontsLoaded || Boolean(fontError);

  // Splash stays up on native until fonts finish loading; keep SSR tree hydrated on web.
  if (Platform.OS !== 'web' && !fontsReady) return null;

  return (
    <AppThemeProvider>
      <RootNavigator fontsReady={fontsReady} />
    </AppThemeProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  stackWrap: {
    flex: 1,
    minHeight: 0,
  },
});
