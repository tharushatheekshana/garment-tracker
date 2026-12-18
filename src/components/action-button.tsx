import { Pressable, type StyleProp, StyleSheet, Text, type ViewStyle } from 'react-native';

import { FontFamily, Palette } from '@/constants/theme';

export type ActionButtonVariant = 'accent' | 'primary' | 'outline' | 'danger';

type ActionButtonProps = {
  label: string;
  variant?: ActionButtonVariant;
  onPress?: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function ActionButton({
  label,
  variant = 'accent',
  onPress,
  disabled = false,
  style,
}: ActionButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.button,
        variant === 'accent' && styles.accent,
        variant === 'primary' && styles.primary,
        variant === 'outline' && styles.outline,
        variant === 'danger' && styles.danger,
        pressed && !disabled && styles.pressed,
        disabled && styles.disabled,
        style,
      ]}>
      <Text
        style={[
          styles.label,
          (variant === 'primary' || variant === 'danger') && styles.labelOnInverse,
        ]}
        numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    height: 64,
    width: '100%',
    borderRadius: 14,
    paddingHorizontal: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  accent: {
    backgroundColor: Palette.bgAccent,
    boxShadow: `inset 0 -4px 0 0 ${Palette.buttonBevel}`,
  },
  primary: {
    backgroundColor: Palette.bgInverse,
  },
  outline: {
    backgroundColor: Palette.bgSurface,
    borderWidth: 2,
    borderColor: Palette.borderStrong,
  },
  danger: {
    backgroundColor: Palette.status.danger.fg,
  },
  pressed: {
    opacity: 0.88,
  },
  disabled: {
    opacity: 0.5,
  },
  label: {
    fontFamily: FontFamily.display,
    fontSize: 20,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: Palette.textPrimary,
  },
  labelOnInverse: {
    color: Palette.textOnInverse,
  },
});
