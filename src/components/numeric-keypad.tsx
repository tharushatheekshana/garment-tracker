import { Image } from 'expo-image';
import { Pressable, Text, View } from 'react-native';

import { type AppPalette, FontFamily } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/theme-context';

export type KeypadKey = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | 'CLEAR' | 'BACKSPACE';

const KEYPAD_ROWS: readonly (readonly KeypadKey[])[] = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['CLEAR', '0', 'BACKSPACE'],
];

type NumericKeypadProps = {
  onKeyPress: (key: KeypadKey) => void;
};

export function NumericKeypad({ onKeyPress }: NumericKeypadProps) {
  const { isDark, palette } = useTheme();
  const styles = useThemedStyles(createStyles);

  return (
    <View style={styles.keypad}>
      {KEYPAD_ROWS.map((row, rowIndex) => (
        <View key={rowIndex} style={styles.keypadRow}>
          {row.map((key) => {
            const isClear = key === 'CLEAR';
            const isBackspace = key === 'BACKSPACE';
            return (
              <Pressable
                key={key}
                onPress={() => onKeyPress(key)}
                accessibilityRole="button"
                accessibilityLabel={
                  isBackspace ? 'Delete digit' : isClear ? 'Clear all' : `Digit ${key}`
                }
                style={({ pressed }) => [styles.key, pressed && styles.keyPressed]}>
                {isBackspace ? (
                  <Image
                    source={require('@/assets/images/gate/backspace.svg')}
                    style={styles.backspaceIcon}
                    tintColor={isDark ? palette.textPrimary : undefined}
                  />
                ) : (
                  <Text style={[styles.keyText, isClear && styles.keyClearText]}>{key}</Text>
                )}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const createStyles = (Palette: AppPalette) => ({
  keypad: {
    gap: 8,
  },
  keypadRow: {
    flexDirection: 'row' as const,
    gap: 8,
  },
  key: {
    flex: 1,
    height: 58,
    backgroundColor: Palette.bgSurface,
    borderWidth: 1.6,
    borderColor: Palette.borderStrong,
    borderRadius: 14,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  keyPressed: {
    backgroundColor: Palette.status.neutral.bg,
  },
  keyText: {
    fontFamily: FontFamily.display,
    fontSize: 28,
    letterSpacing: 0.8,
    textTransform: 'uppercase' as const,
    color: Palette.textPrimary,
  },
  keyClearText: {
    fontSize: 18,
  },
  backspaceIcon: {
    width: 26,
    height: 26,
  },
});
