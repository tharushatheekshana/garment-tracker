import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/action-button';
import { StatusChip } from '@/components/status-chip';
import { FontFamily, Palette } from '@/constants/theme';
import {
  DEFAULT_CONFIRMED_TRANSFER,
  findReceivingTransfer,
  RECEIVING_OFFICER,
} from '@/data/receiving-transfers';

export default function ReceiptConfirmedScreen() {
  const { bottom } = useSafeAreaInsets();
  const { id, counted, arrived, transitTime } = useLocalSearchParams<{
    id?: string;
    counted?: string;
    arrived?: string;
    transitTime?: string;
  }>();

  const transfer = findReceivingTransfer(id, DEFAULT_CONFIRMED_TRANSFER);
  const rawCounted = Array.isArray(counted) ? counted[0] : counted;
  const parsedCounted = rawCounted ? Number.parseInt(rawCounted, 10) : Number.NaN;
  const countedPieces = Number.isFinite(parsedCounted) ? parsedCounted : transfer.declaredPieces;
  const arrivedValue = (Array.isArray(arrived) ? arrived[0] : arrived) || transfer.arrivedDefault;
  const transitTimeValue =
    (Array.isArray(transitTime) ? transitTime[0] : transitTime) || transfer.transitTimeShort;

  return (
    <View style={styles.page}>
      <StatusBar style="dark" />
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
            <Text style={styles.heading}>RECEIVED · COUNT MATCHES</Text>
            <Text style={styles.subtitle}>
              {transfer.id} has been marked received. No discrepancy.
            </Text>
          </View>

          <View style={styles.countCard}>
            <Text style={styles.countLabel}>Pieces counted / declared</Text>
            <Text style={styles.countValue}>
              {countedPieces.toLocaleString('en-US')} /{' '}
              {transfer.declaredPieces.toLocaleString('en-US')}
            </Text>
          </View>

          <View style={styles.detailsCard}>
            <View style={[styles.detailRow, styles.detailRowBorder]}>
              <Text style={styles.detailLabel}>Status</Text>
              <StatusChip label="Received" status="success" dot />
            </View>

            <DetailRow label="Arrived" value={arrivedValue} />
            <DetailRow label="Transit time" value={transitTimeValue} />
            <DetailRow label="From" value={transfer.originPlant} />
            <DetailRow label="Vehicle" value={transfer.vehicleReg} mono last />
          </View>
        </ScrollView>

        <View style={[styles.footer, { paddingBottom: Math.max(bottom, 24) }]}>
          <ActionButton
            variant="accent"
            label="Scan next arrival"
            onPress={() =>
              router.replace({
                pathname: '/gate/scanner',
                params: { mode: 'entry', gate: RECEIVING_OFFICER.plantShort },
              })
            }
          />
          <ActionButton
            variant="outline"
            label="Done"
            onPress={() => router.replace('/receiving')}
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
  countCard: {
    backgroundColor: Palette.bgSurface,
    borderWidth: 1.5,
    borderColor: Palette.borderDefault,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    alignItems: 'center',
    gap: 2,
  },
  countLabel: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    letterSpacing: 0.9,
    textTransform: 'uppercase',
    color: Palette.textMuted,
  },
  countValue: {
    fontFamily: FontFamily.display,
    fontSize: 40,
    color: Palette.status.success.fg,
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
  footer: {
    paddingTop: 12,
    paddingHorizontal: 20,
    gap: 10,
  },
});
