import type { ReactNode } from 'react';
import { Pressable, type StyleProp, Text, type ViewStyle } from 'react-native';

import { type AppPalette, FontFamily } from '@/constants/theme';
import { useThemedStyles } from '@/contexts/theme-context';

export type ActionButtonVariant = 'accent' | 'primary' | 'outline' | 'danger';
export type ActionButtonSize = 'large' | 'medium';

type ActionButtonProps = {
  label: string;
  variant?: ActionButtonVariant;
  size?: ActionButtonSize;
  leadingIcon?: ReactNode;
  onPress?: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function ActionButton({
  label,
  variant = 'accent',
  size = 'large',
  leadingIcon,
  onPress,
  disabled = false,
  style,
}: ActionButtonProps) {
  const styles = useThemedStyles(createStyles);

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.button,
        size === 'medium' && styles.medium,
        variant === 'accent' && styles.accent,
        variant === 'primary' && styles.primary,
        variant === 'outline' && styles.outline,
        variant === 'danger' && styles.danger,
        pressed && !disabled && styles.pressed,
        disabled && (variant === 'primary' ? styles.primaryDisabled : styles.disabled),
        style,
      ]}>
      {leadingIcon}
      <Text
        style={[
          styles.label,
          size === 'medium' && styles.labelMedium,
          variant === 'accent' && styles.labelOnAccent,
          variant === 'primary' && styles.labelOnPrimary,
          variant === 'danger' && styles.labelOnDanger,
          disabled && variant === 'primary' && styles.labelPrimaryDisabled,
        ]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.85}>
        {label}
      </Text>
    </Pressable>
  );
}

const createStyles = (Palette: AppPalette, isDark: boolean) => ({
  button: {
    height: 64,
    width: '100%' as const,
    borderRadius: 14,
    paddingHorizontal: 24,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: 10,
  },
  medium: {
    height: 48,
    paddingHorizontal: 12,
    gap: 8,
  },
  accent: {
    backgroundColor: Palette.bgAccent,
    boxShadow: `inset 0 -4px 0 0 ${Palette.buttonBevel}`,
  },
  primary: {
    backgroundColor: Palette.bgPrimaryButton,
  },
  outline: {
    backgroundColor: Palette.bgSurface,
    borderWidth: 2,
    borderColor: Palette.borderStrong,
  },
  danger: {
    backgroundColor: Palette.bgDangerSolid,
  },
  pressed: {
    opacity: 0.88,
  },
  disabled: {
    opacity: 0.62,
  },
  primaryDisabled: {
    backgroundColor: isDark ? '#27272E' : '#D4D0C7',
  },
  label: {
    fontFamily: FontFamily.display,
    fontSize: 20,
    letterSpacing: 0.8,
    textTransform: 'uppercase' as const,
    color: Palette.textPrimary,
  },
  labelMedium: {
    fontSize: 15,
    letterSpacing: 0.6,
  },
  labelOnAccent: {
    color: Palette.textOnAccent,
  },
  labelOnPrimary: {
    color: Palette.textOnPrimaryButton,
  },
  labelPrimaryDisabled: {
    color: isDark ? '#A1A1AE' : '#4B5059',
  },
  labelOnDanger: {
    color: Palette.textOnDanger,
  },
});
