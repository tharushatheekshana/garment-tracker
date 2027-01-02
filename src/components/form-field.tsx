import type { ReactNode } from 'react';
import {
  Platform,
  Pressable,
  type StyleProp,
  Text,
  TextInput,
  type TextInputProps,
  View,
  type ViewStyle,
} from 'react-native';

import { type AppPalette, FontFamily } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/theme-context';

export function FieldLabel({ children }: { children: string }) {
  const styles = useThemedStyles(createStyles);
  return (
    <Text style={styles.label} numberOfLines={1}>
      {children}
    </Text>
  );
}

type TextInputFieldProps = Omit<TextInputProps, 'style'> & {
  label: string;
  leading?: ReactNode;
  trailing?: ReactNode;
  containerStyle?: StyleProp<ViewStyle>;
  inputBoxStyle?: StyleProp<ViewStyle>;
};

export function TextInputField({
  label,
  leading,
  trailing,
  containerStyle,
  inputBoxStyle,
  ...inputProps
}: TextInputFieldProps) {
  const { palette } = useTheme();
  const styles = useThemedStyles(createStyles);

  return (
    <View style={[styles.group, containerStyle]}>
      <FieldLabel>{label}</FieldLabel>
      <View style={[styles.inputBox, inputBoxStyle]}>
        {leading}
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={palette.textMuted}
          selectionColor={palette.textPrimary}
          style={[styles.textInput, Platform.OS === 'web' && styles.webTextInput]}
          {...inputProps}
        />
        {trailing}
      </View>
    </View>
  );
}

type SelectFieldProps = {
  label: string;
  value: string;
  onPress: () => void;
  leading?: ReactNode;
  showTrailing?: boolean;
  trailingText?: string;
  containerStyle?: StyleProp<ViewStyle>;
};

export function SelectField({
  label,
  value,
  onPress,
  leading,
  showTrailing = true,
  trailingText = '▾',
  containerStyle,
}: SelectFieldProps) {
  const styles = useThemedStyles(createStyles);

  return (
    <View style={[styles.group, containerStyle]}>
      <FieldLabel>{label}</FieldLabel>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value}`}
        style={({ pressed }) => [styles.inputBox, pressed && styles.pressed]}>
        {leading}
        <Text style={styles.valueText}>
          {value}
        </Text>
        {showTrailing && <Text style={styles.trailing}>{trailingText}</Text>}
      </Pressable>
    </View>
  );
}

const createStyles = (Palette: AppPalette) => ({
  group: {
    gap: 6,
  },
  label: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    letterSpacing: 0.9,
    textTransform: 'uppercase' as const,
    color: Palette.textMuted,
  },
  inputBox: {
    minHeight: 56,
    paddingVertical: 10,
    backgroundColor: Palette.bgSurface,
    borderWidth: 2,
    borderColor: Palette.borderInput,
    borderRadius: 12,
    paddingHorizontal: 14,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 10,
  },
  pressed: {
    opacity: 0.85,
  },
  textInput: {
    flex: 1,
    minWidth: 0,
    fontFamily: FontFamily.bodySemiBold,
    fontSize: 17,
    color: Palette.textPrimary,
    paddingVertical: 0,
  },
  webTextInput: {
    outlineWidth: 0,
  },
  valueText: {
    flex: 1,
    minWidth: 0,
    fontFamily: FontFamily.bodySemiBold,
    fontSize: 17,
    color: Palette.textPrimary,
  },
  trailing: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: 17,
    color: Palette.textMuted,
  },
});
