import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/action-button';
import { StatusChip } from '@/components/status-chip';
import { type AppPalette, FontFamily } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/theme-context';
import {
  DEFAULT_RECEIVING_TRANSFER,
  DISCREPANCY_REPORT_DEFAULTS,
  findReceivingTransfer,
  RECEIVING_OFFICER,
} from '@/data/receiving-transfers';
import { getCachedReceivingShipment } from '@/hooks/use-receiving-shipments';

function firstParam(value?: string | string[]): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default function DiscrepancyReportedScreen() {
  const { bottom } = useSafeAreaInsets();
  const { statusBarStyle } = useTheme();
  const styles = useThemedStyles(createStyles);
  const params = useLocalSearchParams<{
    id?: string;
    declared?: string;
    counted?: string;
    caseId?: string;
    loggedAt?: string;
    remark?: string;
    holdBay?: string;
  }>();

  const liveShipment = getCachedReceivingShipment(params.id);
  const transfer = findReceivingTransfer(params.id, DEFAULT_RECEIVING_TRANSFER);
  const requestedId = firstParam(params.id)?.trim().toUpperCase();
  const transferId = liveShipment?.id ?? requestedId ?? transfer.id;

  const rawDeclared = firstParam(params.declared);
  const parsedDeclared = rawDeclared ? Number.parseInt(rawDeclared, 10) : Number.NaN;
  const declaredPieces = Number.isFinite(parsedDeclared)
    ? parsedDeclared
    : (liveShipment?.declaredPieces ?? transfer.declaredPieces);

  const rawCounted = firstParam(params.counted);
  const parsedCounted = rawCounted ? Number.parseInt(rawCounted, 10) : Number.NaN;
  const countedPieces = Number.isFinite(parsedCounted)
    ? parsedCounted
    : (liveShipment?.receivedPieces ?? transfer.initialCount);

  const caseId = firstParam(params.caseId)?.trim() || DISCREPANCY_REPORT_DEFAULTS.caseId;
  const loggedAt = firstParam(params.loggedAt)?.trim() || DISCREPANCY_REPORT_DEFAULTS.loggedAt;
  const remark = firstParam(params.remark)?.trim() || DISCREPANCY_REPORT_DEFAULTS.remark;
  const holdBay = firstParam(params.holdBay)?.trim() || DISCREPANCY_REPORT_DEFAULTS.holdBay;

  const delta = countedPieces - declaredPieces;
  const statusLabel =
    delta < 0
      ? `Short \u2212${Math.abs(delta).toLocaleString('en-US')} pcs`
      : delta > 0
        ? `Over +${delta.toLocaleString('en-US')} pcs`
        : 'Variance logged';

  return (
    <View style={styles.page}>
      <StatusBar style={statusBarStyle} />
      <SafeAreaView edges={['top']} style={styles.page}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.body}
          showsVerticalScrollIndicator={false}>
          <View style={styles.resultHeader}>
            <View style={styles.badgeOuter}>
              <View style={styles.badgeInner}>
                <Image
                  source={require('@/assets/images/receiving/warning-white.svg')}
                  style={styles.badgeIcon}
                />
              </View>
            </View>
            <Text style={styles.heading}>DISCREPANCY REPORTED</Text>
            <Text style={styles.subtitle}>
              Case {caseId} opened for {transferId}. Logistics manager has been alerted.
            </Text>
          </View>

          <View style={styles.varianceCard}>
            <Text style={styles.varianceLabel}>PIECES COUNTED / DECLARED</Text>
            <Text style={styles.varianceValue}>
              {countedPieces.toLocaleString('en-US')} /{' '}
              {declaredPieces.toLocaleString('en-US')}
            </Text>
          </View>

          <View style={styles.detailsCard}>
            <View style={[styles.detailRow, styles.detailRowBorder]}>
              <Text style={styles.detailLabel}>Status</Text>
              <StatusChip label={statusLabel} status="danger" dot />
            </View>

            <DetailRow label="Case ID" value={caseId} mono />
            <DetailRow label="Logged at" value={loggedAt} />
            <DetailRow label="Remark" value={remark} last />
          </View>

          <View style={styles.holdNotice}>
            <Text style={styles.holdNoticeText}>
              Hold consignment aside in {holdBay} until the Logistics Manager completes
              investigation.
            </Text>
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
            label="Back to receiving"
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
  resultHeader: {
    alignItems: 'center' as const,
    paddingTop: 24,
    paddingBottom: 6,
    gap: 10,
  },
  badgeOuter: {
    width: 104,
    height: 104,
    borderRadius: 52,
    backgroundColor: Palette.status.danger.bg,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  badgeInner: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: Palette.bgDangerSolid,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  badgeIcon: {
    width: 42,
    height: 42,
  },
  heading: {
    fontFamily: FontFamily.display,
    fontSize: 28,
    letterSpacing: 0.3,
    color: Palette.status.danger.fg,
    textAlign: 'center' as const,
  },
  subtitle: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: 14,
    color: Palette.textSecondary,
    textAlign: 'center' as const,
  },
  varianceCard: {
    backgroundColor: Palette.bgSurface,
    borderWidth: 1.5,
    borderColor: Palette.status.danger.fg,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    alignItems: 'center' as const,
    gap: 2,
  },
  varianceLabel: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    letterSpacing: 0.9,
    textTransform: 'uppercase' as const,
    color: Palette.status.danger.fg,
    textAlign: 'center' as const,
  },
  varianceValue: {
    fontFamily: FontFamily.display,
    fontSize: 40,
    color: Palette.status.danger.fg,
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
    flexShrink: 1,
    textAlign: 'right' as const,
    fontFamily: FontFamily.body,
    fontSize: 14,
    color: Palette.textPrimary,
  },
  detailValueMono: {
    fontFamily: FontFamily.mono,
  },
  holdNotice: {
    backgroundColor: Palette.status.warning.bg,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  holdNoticeText: {
    fontFamily: FontFamily.body,
    fontSize: 13,
    color: Palette.status.warning.fg,
  },
  footer: {
    paddingTop: 12,
    paddingHorizontal: 20,
    gap: 10,
  },
});
