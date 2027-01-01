import { Barlow_400Regular, Barlow_600SemiBold, Barlow_700Bold } from '@expo-google-fonts/barlow';
import { BarlowCondensed_800ExtraBold } from '@expo-google-fonts/barlow-condensed';
import { JetBrainsMono_400Regular, JetBrainsMono_700Bold } from '@expo-google-fonts/jetbrains-mono';
import { useFonts } from 'expo-font';
import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { PersistentTabBar } from '@/components/tab-bar';
import { Palette } from '@/constants/theme';
import { RoleProvider } from '@/contexts/role-context';

SplashScreen.preventAutoHideAsync();

const NAV_THEME = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: Palette.bgPage,
  },
};

const TAB_SCREEN_OPTIONS = {
  animation: 'fade' as const,
  animationDuration: 150,
};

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

  // Splash stays up on native until fonts finish loading; keep SSR tree hydrated on web.
  if (Platform.OS !== 'web' && !fontsLoaded && !fontError) return null;

  return (
    <ThemeProvider value={NAV_THEME}>
      <RoleProvider>
        <StatusBar style="dark" />
        <View style={styles.root}>
          <View style={styles.stackWrap}>
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: Palette.bgPage },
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
        </View>
        <AnimatedSplashOverlay />
      </RoleProvider>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Palette.bgPage,
  },
  stackWrap: {
    flex: 1,
    minHeight: 0,
  },
});
