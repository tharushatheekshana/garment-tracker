import Constants from 'expo-constants';
import { Image } from 'expo-image';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, useColorScheme, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { type AppPalette, DarkPalette, FontFamily, LightPalette } from '@/constants/theme';
import { useTheme } from '@/contexts/theme-context';

const APP_VERSION = Constants.expoConfig?.version ?? '1.0.0';
const TRACK_WIDTH = 168;

type AppOpeningViewProps = {
  /** Static preview mode keeps the progress bar at the Figma snapshot position without fading out. */
  preview?: boolean;
  /** Optional status label shown under the gold progress bar. */
  statusText?: string;
  /** Optional color-scheme override so the native launch overlay always matches the OS splash background. */
  colorSchemeOverride?: 'light' | 'dark';
  /** Controls when the entrance & progress animation begins (after OS splash hides). */
  started?: boolean;
  /** Fired once the brand mark SVG has decoded and is ready to paint. */
  onLogoReady?: () => void;
};

export function AppOpeningView({
  preview = false,
  statusText = 'Verifying gate session…',
  colorSchemeOverride,
  started = true,
  onLogoReady,
}: AppOpeningViewProps) {
  const theme = useTheme();
  const isDark = colorSchemeOverride ? colorSchemeOverride === 'dark' : theme.isDark;
  const palette = colorSchemeOverride
    ? isDark
      ? DarkPalette
      : LightPalette
    : theme.palette;
  const styles = useMemo(() => StyleSheet.create(createStyles(palette, isDark)), [palette, isDark]);

  const progress = useSharedValue(preview ? 0.43 : 0.14);
  const detailsOpacity = useSharedValue(preview ? 1 : 0);

  useEffect(() => {
    if (preview || !started) return;
    detailsOpacity.value = withTiming(1, {
      duration: 280,
      easing: Easing.out(Easing.cubic),
    });
    progress.value = withTiming(1, {
      duration: 940,
      easing: Easing.inOut(Easing.cubic),
    });
  }, [detailsOpacity, preview, progress, started]);

  const progressBarStyle = useAnimatedStyle(() => ({
    width: Math.round(TRACK_WIDTH * progress.value),
  }));

  const detailsFadeStyle = useAnimatedStyle(() => ({
    opacity: detailsOpacity.value,
  }));

  return (
    <View style={styles.page} accessibilityRole="progressbar" accessibilityLabel="TrendyPass loading">
      <SafeAreaView edges={['top', 'bottom']} style={styles.safeArea}>
        <View style={styles.content}>
          <View style={styles.heroZone}>
            <View style={styles.emblemStage}>
              {/* Smooth studio radial gold halo behind the brand emblem */}
              <Animated.View pointerEvents="none" style={[styles.ambientGlowWrap, detailsFadeStyle]}>
                <Image
                  source={require('@/assets/images/account/opening-glow.svg')}
                  style={[styles.ambientGlow, isDark ? styles.ambientGlowDark : styles.ambientGlowLight]}
                  contentFit="contain"
                  transition={0}
                  cachePolicy="memory-disk"
                />
              </Animated.View>

              {/* Precision corner brackets framing the emblem */}
              <Animated.View pointerEvents="none" style={[styles.bracketsBox, detailsFadeStyle]}>
                <View style={[styles.corner, styles.cornerTL]} />
                <View style={[styles.corner, styles.cornerTR]} />
                <View style={[styles.corner, styles.cornerBL]} />
                <View style={[styles.corner, styles.cornerBR]} />
              </Animated.View>

              <View style={styles.emblemRing}>
                <Image
                  source={require('@/assets/images/account/brand-mark.svg')}
                  style={styles.brandIcon}
                  contentFit="contain"
                  transition={0}
                  cachePolicy="memory-disk"
                  onLoad={onLogoReady}
                  onError={onLogoReady}
                />
              </View>
            </View>

            <Animated.View style={[styles.wordmarkGroup, detailsFadeStyle]}>
              <Text style={styles.wordmark}>TRENDYPASS</Text>
              <Text style={styles.tagline}>Inter-branch garment gate pass</Text>
            </Animated.View>
          </View>

          <Animated.View style={[styles.footer, detailsFadeStyle]}>
            <View style={styles.progressGroup}>
              <View style={styles.progressTrack}>
                <Animated.View style={[styles.progressFill, progressBarStyle]} />
              </View>
              <Text style={styles.statusText}>{statusText}</Text>
            </View>

            <View style={styles.divider} />

            <View style={styles.metaStack}>
              <View style={styles.securityRow}>
                <Image
                  source={require('@/assets/images/account/lock.svg')}
                  style={styles.lockIcon}
                  tintColor={palette.textMuted}
                  transition={0}
                  cachePolicy="memory-disk"
                />
                <Text style={styles.securityText}>Secured with role-based access</Text>
              </View>
              <Text style={styles.versionText}>v{APP_VERSION} · TrendyPass Gate Control</Text>
            </View>
          </Animated.View>
        </View>
      </SafeAreaView>
    </View>
  );
}

/**
 * Full-screen branded TrendyPass opening overlay rendered on native app launch
 * right as the OS splash screen hands off to React Native.
 */
export function AppOpeningOverlay({ ready }: { ready: boolean }) {
  const systemScheme = useColorScheme();
  // Lock the overlay's color scheme on mount to match Android/iOS native splash (`app.json`),
  // preventing a harsh dark-to-light "lightning" flash during native splash handoff.
  const [launchScheme] = useState<'light' | 'dark'>(() =>
    systemScheme === 'dark' ? 'dark' : 'light',
  );
  const [visible, setVisible] = useState(Platform.OS !== 'web');
  const [logoReady, setLogoReady] = useState(false);
  const [started, setStarted] = useState(false);
  const hiddenSplashRef = useRef(false);
  const overlayOpacity = useSharedValue(1);

  const handleLogoReady = useCallback(() => {
    setLogoReady(true);
  }, []);

  // Safety fallback in case onLoad fires synchronously or is skipped on a platform.
  useEffect(() => {
    if (Platform.OS === 'web' || logoReady) return;
    const timer = setTimeout(() => setLogoReady(true), 220);
    return () => clearTimeout(timer);
  }, [logoReady]);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    if (!ready || !logoReady || !visible || hiddenSplashRef.current) return;

    hiddenSplashRef.current = true;
    let cancelled = false;
    let rafId = 0;

    // Wait one animation frame after the brand mark decodes so the first revealed frame
    // already contains the full Option A emblem (never an empty black square).
    rafId = requestAnimationFrame(() => {
      if (cancelled) return;
      setStarted(true);
      void SplashScreen.hideAsync().catch(() => {});

      overlayOpacity.value = withDelay(
        980,
        withTiming(
          0,
          { duration: 360, easing: Easing.out(Easing.quad) },
          (finished) => {
            'worklet';
            if (finished && !cancelled) {
              scheduleOnRN(setVisible, false);
            }
          },
        ),
      );
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [logoReady, overlayOpacity, ready, visible]);

  const fadeStyle = useAnimatedStyle(() => ({
    opacity: overlayOpacity.value,
  }));

  if (Platform.OS === 'web' || !visible) return null;

  return (
    <Animated.View pointerEvents="auto" style={[StyleSheet.absoluteFill, stylesStatic.overlay, fadeStyle]}>
      <StatusBar style={launchScheme === 'dark' ? 'light' : 'dark'} />
      <AppOpeningView
        colorSchemeOverride={launchScheme}
        started={started}
        onLogoReady={handleLogoReady}
      />
    </Animated.View>
  );
}

const stylesStatic = StyleSheet.create({
  overlay: {
    zIndex: 1000,
    elevation: 1000,
  },
});

const createStyles = (Palette: AppPalette, isDark: boolean) => ({
  page: {
    flex: 1,
    backgroundColor: Palette.bgPage,
  },
  safeArea: {
    flex: 1,
  },
  content: {
    flex: 1,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
    paddingHorizontal: 24,
    paddingBottom: 24,
  },
  heroZone: {
    flex: 1,
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
    paddingBottom: 24,
    gap: 28,
  },
  emblemStage: {
    width: 156,
    height: 156,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  ambientGlowWrap: {
    position: 'absolute' as const,
    width: 320,
    height: 320,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  ambientGlow: {
    width: 320,
    height: 320,
  },
  ambientGlowDark: {
    opacity: 0.78,
  },
  ambientGlowLight: {
    opacity: 0.85,
  },
  bracketsBox: {
    position: 'absolute' as const,
    width: 156,
    height: 156,
  },
  corner: {
    position: 'absolute' as const,
    width: 20,
    height: 20,
    borderColor: isDark ? 'rgba(255, 198, 41, 0.42)' : 'rgba(16, 19, 23, 0.22)',
  },
  cornerTL: {
    top: 0,
    left: 0,
    borderTopWidth: 2.2,
    borderLeftWidth: 2.2,
    borderTopLeftRadius: 6,
  },
  cornerTR: {
    top: 0,
    right: 0,
    borderTopWidth: 2.2,
    borderRightWidth: 2.2,
    borderTopRightRadius: 6,
  },
  cornerBL: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 2.2,
    borderLeftWidth: 2.2,
    borderBottomLeftRadius: 6,
  },
  cornerBR: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 2.2,
    borderRightWidth: 2.2,
    borderBottomRightRadius: 6,
  },
  emblemRing: {
    width: 116,
    height: 116,
    borderRadius: 28,
    backgroundColor: isDark ? '#15161C' : '#101317',
    borderWidth: 1.5,
    borderColor: isDark ? Palette.borderDefault : '#101317',
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    shadowColor: isDark ? Palette.bgAccent : '#101317',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: isDark ? 0.16 : 0.18,
    shadowRadius: 24,
    elevation: 10,
  },
  brandIcon: {
    width: 92,
    height: 92,
  },
  wordmarkGroup: {
    alignItems: 'center' as const,
    gap: 6,
  },
  wordmark: {
    fontFamily: FontFamily.display,
    fontSize: 46,
    lineHeight: 52,
    letterSpacing: 1.6,
    color: Palette.textPrimary,
    textAlign: 'center' as const,
  },
  tagline: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: 16,
    lineHeight: 22,
    color: Palette.textMuted,
    textAlign: 'center' as const,
  },
  footer: {
    width: '100%' as const,
    alignItems: 'center' as const,
    gap: 16,
  },
  progressGroup: {
    alignItems: 'center' as const,
    gap: 10,
  },
  progressTrack: {
    width: TRACK_WIDTH,
    height: 5,
    borderRadius: 999,
    backgroundColor: isDark ? Palette.bgInverse : Palette.bgSubtle,
    overflow: 'hidden' as const,
  },
  progressFill: {
    height: 5,
    borderRadius: 999,
    backgroundColor: Palette.bgAccent,
  },
  statusText: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: 13,
    lineHeight: 18,
    color: Palette.textMuted,
    textAlign: 'center' as const,
  },
  divider: {
    width: 220,
    height: 1,
    backgroundColor: Palette.borderDefault,
  },
  metaStack: {
    alignItems: 'center' as const,
    gap: 4,
  },
  securityRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
  },
  lockIcon: {
    width: 13,
    height: 13,
  },
  securityText: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: 13,
    lineHeight: 17,
    color: Palette.textMuted,
  },
  versionText: {
    fontFamily: FontFamily.monoRegular,
    fontSize: 11,
    lineHeight: 15,
    color: Palette.textSubtle,
    textAlign: 'center' as const,
  },
});
