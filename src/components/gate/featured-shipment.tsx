import { Image } from 'expo-image';
import { Pressable, Text, View } from 'react-native';

import { StatusChip } from '@/components/status-chip';
import { type AppPalette, FontFamily } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/theme-context';
import type { Shipment } from '@/types/gate';
import { gateTime } from '@/utils/gate-format';

export function FeaturedShipment({
  shipment,
  onPress,
}: {
  shipment: Shipment;
  onPress?: () => void;
}) {
  const { isDark, palette } = useTheme();
  const styles = useThemedStyles(createStyles);

  const content = (
    <>
      <View style={styles.top}>
        <Text style={styles.id}>{shipment.id}</Text>
        <StatusChip label="In transit" status="info" dot />
      </View>
      <View style={styles.route}>
        <View>
          <Text style={styles.label}>FROM</Text>
          <Text style={styles.place}>{shipment.from}</Text>
          <Text style={styles.time}>{gateTime(shipment.departed)}</Text>
        </View>
        <View style={styles.track} accessibilityLabel={`${shipment.from} to ${shipment.to}`}>
          <View style={styles.line} />
          <View style={styles.truck}>
            <Image
              source={require('@/assets/images/gate/route-truck.svg')}
              style={{ width: 16, height: 16 }}
              tintColor={isDark ? palette.textOnAccent : palette.textOnInverse}
            />
          </View>
        </View>
        <View style={styles.destination}>
          <Text style={styles.label}>TO</Text>
          <Text style={styles.place}>{shipment.to}</Text>
          <Text style={styles.time}>ETA {shipment.expectedArrival}</Text>
        </View>
      </View>
      <View style={styles.bottom}>
        <Text style={styles.quantity}>
          <Text style={styles.bold}>{shipment.pieces.toLocaleString('en-US')}</Text> pcs ·{' '}
          {shipment.style}
        </Text>
        <Text style={styles.plate}>{shipment.vehicle}</Text>
      </View>
    </>
  );

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${shipment.id} In transit`}
        style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
        {content}
      </Pressable>
    );
  }

  return <View style={styles.card}>{content}</View>;
}

const createStyles = (Palette: AppPalette) => ({
  card: {
    padding: 16,
    borderWidth: 1.6,
    borderColor: Palette.borderStrong,
    borderRadius: 14,
    backgroundColor: Palette.bgSurface,
  },
  pressed: { opacity: 0.88 },
  top: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, alignItems: 'center' as const, gap: 8, flexWrap: 'wrap' as const },
  id: { fontFamily: FontFamily.mono, fontSize: 17, lineHeight: 23, color: Palette.textPrimary },
  route: { flexDirection: 'row' as const, gap: 8, alignItems: 'center' as const, paddingTop: 14 },
  label: { fontFamily: FontFamily.body, fontSize: 12, lineHeight: 14, letterSpacing: 0.9, color: Palette.textMuted },
  place: { fontFamily: FontFamily.body, fontSize: 16, lineHeight: 19, color: Palette.textPrimary },
  time: { fontFamily: FontFamily.bodyRegular, fontSize: 13, lineHeight: 16, color: Palette.textMuted },
  destination: { alignItems: 'flex-end' as const },
  track: { flex: 1, height: 30, minWidth: 24 },
  line: { position: 'absolute' as const, left: 0, top: 14, height: 3, width: '62%' as const, backgroundColor: Palette.status.info.fg },
  truck: { position: 'absolute' as const, left: '62%' as const, marginLeft: -14, top: 2, width: 28, height: 28, borderRadius: 14, backgroundColor: Palette.status.info.fg, alignItems: 'center' as const, justifyContent: 'center' as const },
  bottom: { borderTopWidth: 1.5, borderTopColor: Palette.borderDefault, marginTop: 12, paddingTop: 12, flexDirection: 'row' as const, flexWrap: 'wrap' as const, justifyContent: 'space-between' as const, gap: 8 },
  quantity: { fontFamily: FontFamily.bodyRegular, fontSize: 14, lineHeight: 18, color: Palette.textPrimary },
  bold: { fontFamily: FontFamily.body, color: Palette.textPrimary },
  plate: { fontFamily: FontFamily.mono, fontSize: 14, lineHeight: 18, color: Palette.textPrimary },
});
