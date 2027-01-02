import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/action-button';
import { DetailCard, ResultHeading } from '@/components/gate/result';
import { GateButton, GateScreen, Notice, useGateStyles } from '@/components/gate/screen';
import { StatusChip } from '@/components/status-chip';
import { type AppPalette, FontFamily } from '@/constants/theme';
import { useThemedStyles } from '@/contexts/theme-context';
import { findGateTransfer } from '@/data/gate-transfers';
import { useGateResult } from '@/hooks/use-gate-result';
import { departureLabel } from '@/utils/gate-format';

export default function VehicleReleasedScreen() {
  const { id, departed, scanId, preview } = useLocalSearchParams<{
    id?: string;
    departed?: string;
    scanId?: string;
    preview?: string;
  }>();

  if (scanId || preview) {
    return <ScanResultVehicleReleased />;
  }

  return <TransferVehicleReleased id={id} departed={departed} />;
}

function ScanResultVehicleReleased() {
  const { result, preview, error } = useGateResult('released');
  const gateStyles = useGateStyles();
  const shipment = result?.shipment;

  return (
    <GateScreen
      previewTime={preview ? '09:41' : undefined}
      footer={
        <View style={gateStyles.actions}>
          <GateButton label="Scan next vehicle" onPress={() => router.replace('/gate/scan')} />
          <GateButton
            label="Back to home"
            variant="secondary"
            onPress={() => router.replace('/gate')}
          />
        </View>
      }>
      <View style={gateStyles.body}>
        {shipment ? (
          <>
            <ResultHeading
              title="VEHICLE RELEASED"
              description={`${shipment.id} is now in transit to ${shipment.destination}.`}
            />
            <DetailCard
              rows={[
                { label: 'Status', value: <StatusChip label="In transit" status="info" dot /> },
                { label: 'Departed', value: departureLabel(shipment.departed) },
                { label: 'Gate', value: shipment.gate },
                { label: 'Vehicle', value: shipment.vehicle, mono: true },
                {
                  label: 'Pieces',
                  value: `${shipment.pieces.toLocaleString('en-US')} · ${shipment.bundles} bundles`,
                },
                { label: 'Expected arrival', value: shipment.expectedArrival },
              ]}
            />
            <Notice>
              {preview
                ? 'Receiving gate at Washing Plant has been notified. Shortages on arrival are flagged automatically.'
                : 'The departure is recorded. A receiving-gate notification is queued for delivery.'}
            </Notice>
          </>
        ) : (
          <Notice tone="warning">{error ?? 'Loading the release record…'}</Notice>
        )}
      </View>
    </GateScreen>
  );
}

function TransferVehicleReleased({ id, departed }: { id?: string; departed?: string }) {
  const { bottom } = useSafeAreaInsets();
  const styles = useThemedStyles(createStyles);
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
            <Text accessibilityRole="header" style={styles.heading}>
              VEHICLE RELEASED
            </Text>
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
  const styles = useThemedStyles(createStyles);
  return (
    <View style={[styles.detailRow, !last && styles.detailRowBorder]}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={[styles.detailValue, mono && styles.detailValueMono]}>
        {value}
      </Text>
    </View>
  );
}

const createStyles = (Palette: AppPalette) => ({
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
    alignItems: 'center' as const,
    paddingTop: 28,
    paddingBottom: 8,
    gap: 10,
  },
  badgeSlot: {
    width: 104,
    height: 104,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    overflow: 'visible' as const,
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
    textAlign: 'center' as const,
  },
  subtitle: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: 14,
    color: Palette.textSecondary,
    textAlign: 'center' as const,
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
    minHeight: 44,
    paddingVertical: 8,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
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
    flex: 1,
    flexShrink: 1,
    textAlign: 'right' as const,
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
