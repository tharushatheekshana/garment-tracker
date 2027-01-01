import { Pressable, Text, View } from 'react-native';

import { type ChipStatus, StatusChip } from '@/components/status-chip';
import { type AppPalette, FontFamily } from '@/constants/theme';
import { useThemedStyles } from '@/contexts/theme-context';

type Props = {
  id: string;
  subtitle: string;
  status: ChipStatus;
  statusLabel: string;
  statusDot?: boolean;
  dot?: boolean;
  compact?: boolean;
  onPress?: () => void;
};

export function ShipmentRowCard({
  id,
  subtitle,
  status,
  statusLabel,
  statusDot,
  dot,
  compact,
  onPress,
}: Props) {
  const styles = useThemedStyles(createStyles);

  const content = (
    <>
      <View style={styles.text}>
        <Text style={[styles.id, compact && styles.compactId]}>{id}</Text>
        <Text style={[styles.subtitle, compact && styles.compactSubtitle]}>{subtitle}</Text>
      </View>
      <StatusChip label={statusLabel} status={status} dot={statusDot ?? dot} />
    </>
  );

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${id} ${statusLabel}`}
        style={({ pressed }) => [styles.card, compact && styles.compact, pressed && styles.pressed]}>
        {content}
      </Pressable>
    );
  }

  return <View style={[styles.card, compact && styles.compact]}>{content}</View>;
}

const createStyles = (Palette: AppPalette) => ({
  card: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 12,
    padding: 14,
    backgroundColor: Palette.bgSurface,
    borderWidth: 1.5,
    borderColor: Palette.borderDefault,
    borderRadius: 14,
  },
  pressed: {
    opacity: 0.85,
  },
  text: { flex: 1, gap: 2 },
  compact: { minHeight: 60, paddingVertical: 1.5 },
  compactId: { lineHeight: 18 },
  compactSubtitle: { lineHeight: 17 },
  id: { fontFamily: FontFamily.mono, fontSize: 14, color: Palette.textPrimary },
  subtitle: { fontFamily: FontFamily.bodyRegular, fontSize: 14, color: Palette.textMuted },
});
