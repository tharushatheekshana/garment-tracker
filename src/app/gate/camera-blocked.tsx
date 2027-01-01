import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Platform, ScrollView, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/action-button';
import { type AppPalette, FontFamily } from '@/constants/theme';
import { useThemedStyles } from '@/contexts/theme-context';

const PERMISSION_STEPS = [
  { num: '1', text: 'Open Chrome menu ⋮ → Settings' },
  { num: '2', text: 'Site settings → Camera' },
  { num: '3', text: 'Allow for trendypass.app, then come back' },
] as const;

export default function CameraBlockedScreen() {
  const { bottom } = useSafeAreaInsets();
  const styles = useThemedStyles(createStyles);
  const [settingsHint, setSettingsHint] = useState(false);

  const handleOpenSettings = async () => {
    if (Platform.OS === 'web') {
      setSettingsHint(true);
      return;
    }
    try {
      await Linking.openSettings();
    } catch {
      setSettingsHint(true);
    }
  };

  return (
    <View style={styles.page}>
      <SafeAreaView edges={['top']} style={styles.page}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.body}
          showsVerticalScrollIndicator={false}>
          <View style={styles.result}>
            <View style={styles.badgeSlot}>
              <Image
                source={require('@/assets/images/gate/badge-warning.svg')}
                style={styles.badgeImage}
              />
            </View>
            <Text style={styles.heading}>CAMERA ACCESS NEEDED</Text>
            <Text style={styles.subtitle}>
              TrendyPass needs the camera to scan Master QR passes at the gate.
            </Text>
          </View>

          <View style={styles.stepsCard}>
            {PERMISSION_STEPS.map((step, index) => (
              <View
                key={step.num}
                style={[
                  styles.stepRow,
                  index < PERMISSION_STEPS.length - 1 && styles.stepRowBorder,
                ]}>
                <View style={styles.stepNum}>
                  <Text style={styles.stepNumText}>{step.num}</Text>
                </View>
                <Text style={styles.stepText}>{step.text}</Text>
              </View>
            ))}
          </View>

          {settingsHint && (
            <View style={styles.hintBanner}>
              <Text style={styles.hintText}>
                Open your browser or device site settings to enable camera access, then return to
                the scanner.
              </Text>
            </View>
          )}
        </ScrollView>

        <View style={[styles.footer, { paddingBottom: Math.max(bottom, 24) }]}>
          <ActionButton variant="primary" label="Open settings" onPress={handleOpenSettings} />
          <ActionButton
            variant="outline"
            label="Enter ID manually"
            onPress={() => router.push('/gate/manual-pass')}
          />
        </View>
      </SafeAreaView>
    </View>
  );
}

const createStyles = (Palette: AppPalette) => ({
  page: {
    flex: 1,
    backgroundColor: Palette.bgPage,
  },
  scroll: {
    flex: 1,
  },
  body: {
    paddingHorizontal: 20,
    paddingBottom: 16,
    gap: 12,
  },
  result: {
    alignItems: 'center' as const,
    paddingTop: 28,
    paddingBottom: 8,
    gap: 10,
  },
  badgeSlot: {
    width: 104,
    height: 104,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    overflow: 'visible' as const,
  },
  badgeImage: {
    width: 124,
    height: 124,
  },
  heading: {
    fontFamily: FontFamily.display,
    fontSize: 28,
    letterSpacing: 0.3,
    color: Palette.status.warning.fg,
    textAlign: 'center' as const,
  },
  subtitle: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: 14,
    color: Palette.textSecondary,
    textAlign: 'center' as const,
  },
  stepsCard: {
    backgroundColor: Palette.bgSurface,
    borderWidth: 1.5,
    borderColor: Palette.borderDefault,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  stepRow: {
    minHeight: 48,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 12,
    paddingVertical: 8,
  },
  stepRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: Palette.borderSubtle,
  },
  stepNum: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Palette.bgInverse,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  stepNumText: {
    fontFamily: FontFamily.body,
    fontSize: 13,
    color: Palette.textAccent,
  },
  stepText: {
    flex: 1,
    fontFamily: FontFamily.body,
    fontSize: 14,
    color: Palette.textPrimary,
  },
  hintBanner: {
    backgroundColor: Palette.status.warning.bg,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  hintText: {
    fontFamily: FontFamily.body,
    fontSize: 13,
    color: Palette.status.warning.fg,
  },
  footer: {
    paddingTop: 12,
    paddingHorizontal: 20,
    gap: 10,
  },
});
