import { Image } from 'expo-image';
import { Pressable, Text, View } from 'react-native';

import { type AppPalette, FontFamily } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/theme-context';

type ScreenHeaderProps = {
  title: string;
  subtitle: string;
  subtitleWeight?: 'regular' | 'semibold';
  subtitleMono?: boolean;
  onBack: () => void;
};

export function ScreenHeader({
  title,
  subtitle,
  subtitleWeight = 'semibold',
  subtitleMono = false,
  onBack,
}: ScreenHeaderProps) {
  const { isDark, palette } = useTheme();
  const styles = useThemedStyles(createStyles);

  return (
    <View style={styles.header}>
      <Pressable
        onPress={onBack}
        accessibilityRole="button"
        accessibilityLabel="Go back"
        style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}>
        <Image
          source={require('@/assets/images/dispatch/back.svg')}
          style={styles.backIcon}
          tintColor={isDark ? palette.textPrimary : undefined}
        />
      </Pressable>
      <View style={styles.headerText}>
        <Text style={styles.heading} numberOfLines={1}>
          {title}
        </Text>
        <Text
          style={[
            styles.subheading,
            subtitleWeight === 'regular' && styles.subheadingRegular,
            subtitleMono && styles.subheadingMono,
          ]}
          numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
    </View>
  );
}

const createStyles = (Palette: AppPalette) => ({
  header: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 14,
  },
  backButton: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: Palette.bgSurface,
    borderWidth: 1.6,
    borderColor: Palette.borderStrong,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  backIcon: {
    width: 22,
    height: 22,
  },
  pressed: {
    opacity: 0.8,
  },
  headerText: {
    flex: 1,
  },
  heading: {
    fontFamily: FontFamily.display,
    fontSize: 24,
    lineHeight: 28.8,
    letterSpacing: 0.3,
    color: Palette.textPrimary,
  },
  subheading: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: 13,
    color: Palette.textMuted,
  },
  subheadingRegular: {
    fontFamily: FontFamily.bodyRegular,
  },
  subheadingMono: {
    fontFamily: FontFamily.mono,
    fontSize: 14,
  },
});
