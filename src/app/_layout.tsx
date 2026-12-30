import { Barlow_400Regular, Barlow_600SemiBold, Barlow_700Bold } from '@expo-google-fonts/barlow';
import { BarlowCondensed_800ExtraBold } from '@expo-google-fonts/barlow-condensed';
import { JetBrainsMono_400Regular, JetBrainsMono_700Bold } from '@expo-google-fonts/jetbrains-mono';
import { useFonts } from 'expo-font';
import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { PersistentTabBar } from '@/components/tab-bar';
import { Palette } from '@/constants/theme';
import { RoleProvider } from '@/contexts/role-context';

SplashScreen.preventAutoHideAsync();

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
    <ThemeProvider value={DefaultTheme}>
      <RoleProvider>
        <View style={styles.root}>
          <View style={styles.stackWrap}>
            <Stack screenOptions={{ headerShown: false }}>
              <Stack.Screen name="index" options={{ animation: 'none' }} />
              <Stack.Screen name="dispatch/my-dispatches" options={{ animation: 'none' }} />
              <Stack.Screen name="gate/index" options={{ animation: 'none' }} />
              <Stack.Screen name="gate/shipments" options={{ animation: 'none' }} />
              <Stack.Screen name="receiving/index" options={{ animation: 'none' }} />
              <Stack.Screen name="manager/index" options={{ animation: 'none' }} />
              <Stack.Screen name="manager/alerts" options={{ animation: 'none' }} />
              <Stack.Screen name="profile" options={{ animation: 'none' }} />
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
