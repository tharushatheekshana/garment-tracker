import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/action-button';
import { StatusChip } from '@/components/status-chip';
import { FontFamily, Palette } from '@/constants/theme';
import { findGateTransfer } from '@/data/gate-transfers';

export default function VehicleReleasedScreen() {
  const { bottom } = useSafeAreaInsets();
  const { id, departed } = useLocalSearchParams<{ id?: string; departed?: string }>();
  const transfer = findGateTransfer(id);
  const departedValue = (Array.isArray(departed) ? departed[0] : departed) || transfer.departedDefault;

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
                source={require('@/assets/images/gate/badge-success.svg')}
                style={styles.badgeImage}
              />
            </View>
            <Text style={styles.heading}>VEHICLE RELEASED</Text>
            <Text style={styles.subtitle}>
              {transfer.id} is now in transit to {transfer.destinationFull}.
            </Text>
          </View>

          <View style={styles.detailsCard}>
            <View style={[styles.detailRow, styles.detailRowBorder]}>
              <Text style={styles.detailLabel}>Status</Text>
              <StatusChip label="In transit" status="info" dot />
            </View>

            <DetailRow label="Departed" value={departedValue} />
            <DetailRow label="Gate" value={transfer.gateName} />
            <DetailRow label="Vehicle" value={transfer.vehicleReg} mono />
            <DetailRow
              label="Pieces"
              value={`${transfer.pieces.toLocaleString('en-US')} · ${transfer.bundles} bundles`}
            />
            <DetailRow label="Expected arrival" value={transfer.expectedArrival} last />
          </View>

          <View style={styles.infoNote}>
            <Text style={styles.infoNoteText}>
              Receiving gate at {transfer.destinationUnit} has been notified. Shortages on arrival
              are flagged automatically.
            </Text>
          </View>
        </ScrollView>

        <View style={[styles.footer, { paddingBottom: Math.max(bottom, 24) }]}>
          <ActionButton
            variant="accent"
            label="Scan next vehicle"
            onPress={() => router.replace('/gate/scanner')}
          />
          <ActionButton
            variant="outline"
            label="Back to home"
            onPress={() => router.replace('/gate')}
          />
        </View>
      </SafeAreaView>
    </View>
  );
}

function DetailRow({
  label,
  value,
  mono = false,
  last = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
  last?: boolean;
}) {
  return (
    <View style={[styles.detailRow, !last && styles.detailRowBorder]}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={[styles.detailValue, mono && styles.detailValueMono]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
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
    alignItems: 'center',
    paddingTop: 28,
    paddingBottom: 8,
    gap: 10,
  },
  badgeSlot: {
    width: 104,
    height: 104,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
  },
  badgeImage: {
    width: 124,
    height: 124,
  },
  heading: {
    fontFamily: FontFamily.display,
    fontSize: 28,
    letterSpacing: 0.3,
    color: Palette.status.success.fg,
    textAlign: 'center',
  },
  subtitle: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: 14,
    color: Palette.textSecondary,
    textAlign: 'center',
  },
  detailsCard: {
    backgroundColor: Palette.bgSurface,
    borderWidth: 1.5,
    borderColor: Palette.borderDefault,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 4,
  },
  detailRow: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  detailRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: Palette.borderSubtle,
  },
  detailLabel: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: 14,
    color: Palette.textMuted,
  },
  detailValue: {
    fontFamily: FontFamily.body,
    fontSize: 14,
    color: Palette.textPrimary,
  },
  detailValueMono: {
    fontFamily: FontFamily.mono,
  },
  infoNote: {
    backgroundColor: Palette.status.info.bg,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  infoNoteText: {
    fontFamily: FontFamily.body,
    fontSize: 13,
    color: Palette.status.info.fg,
  },
  footer: {
    paddingTop: 12,
    paddingHorizontal: 20,
    gap: 10,
  },
});
