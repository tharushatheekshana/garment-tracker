import { StyleSheet, Text, View } from 'react-native';

import { type AppPalette, FontFamily } from '@/constants/theme';
import { useTheme } from '@/contexts/theme-context';

export type ChipStatus = keyof AppPalette['status'];

export function StatusChip({
  label,
  status,
  dot,
  outlined,
}: {
  label: string;
  status: ChipStatus;
  dot?: boolean;
  outlined?: boolean;
}) {
  const { palette } = useTheme();
  const { bg, fg } = palette.status[status];
  return (
    <View
      style={[
        styles.chip,
        outlined
          ? { backgroundColor: palette.bgSurface, borderWidth: 1, borderColor: fg }
          : { backgroundColor: bg },
      ]}>
      {dot && <View style={[styles.dot, { backgroundColor: fg }]} />}
      <Text style={[styles.label, { color: fg }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  label: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
});
