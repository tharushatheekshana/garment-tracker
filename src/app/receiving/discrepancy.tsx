import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/action-button';
import { FieldLabel, TextInputField } from '@/components/form-field';
import { FontFamily, Palette } from '@/constants/theme';
import {
  DEFAULT_RECEIVING_TRANSFER,
  DISCREPANCY_REPORT_DEFAULTS,
  findReceivingTransfer,
} from '@/data/receiving-transfers';
import {
  getCachedReceivingShipment,
  invalidateReceivingCache,
} from '@/hooks/use-receiving-shipments';
import { ApiClientError, loadAuthToken } from '@/services/api-client';
import { receivingApi } from '@/services/receiving-api';

function formatLoggedAtStamp(date: Date): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const day = date.getDate();
  const month = date.toLocaleString('en-US', { month: 'short' });
  return `${hh}:${mm} · ${day} ${month}`;
}

export default function DiscrepancyFlaggedScreen() {
  const { bottom } = useSafeAreaInsets();
  const { id, counted, time } = useLocalSearchParams<{
    id?: string;
    counted?: string;
    time?: string;
  }>();

  const liveShipment = getCachedReceivingShipment(id);
  const transfer = findReceivingTransfer(id, DEFAULT_RECEIVING_TRANSFER);

  const transferId = liveShipment?.id ?? transfer.id;
  const declaredPieces = liveShipment?.declaredPieces ?? transfer.declaredPieces;
  const vehicleReg = liveShipment?.vehiclePlate ?? transfer.vehicleReg;

  const rawCounted = Array.isArray(counted) ? counted[0] : counted;
  const parsedCounted = rawCounted ? Number.parseInt(rawCounted, 10) : Number.NaN;
  const receivedPieces = Number.isFinite(parsedCounted)
    ? parsedCounted
    : (liveShipment?.receivedPieces ?? transfer.initialCount);
  const receivedTime = (Array.isArray(time) ? time[0] : time) || transfer.custody.receivedTimeDefault;

  const [remark, setRemark] = useState(liveShipment?.discrepancy?.remark ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const delta = receivedPieces - declaredPieces;
  const deltaLabel = delta <= 0 ? 'SHORT' : 'OVER';
  const deltaDisplay =
    delta < 0
      ? `\u2212${Math.abs(delta).toLocaleString('en-US')}`
      : delta > 0
        ? `+${delta.toLocaleString('en-US')}`
        : '0';

  const handleSubmitAlert = async () => {
    if (submitting) return;
    setSubmitError(null);
    const trimmedRemark = remark.trim();

    const token = await loadAuthToken();
    if (token) {
      setSubmitting(true);
      try {
        const response = await receivingApi.reportDiscrepancy(transferId, {
          countedPieces: receivedPieces,
          remark: trimmedRemark || undefined,
        });
        invalidateReceivingCache();
        router.replace({
          pathname: '/receiving/discrepancy-reported',
          params: {
            id: response.shipment.id,
            counted: String(response.discrepancy.receivedPieces),
            caseId: response.discrepancy.id,
            loggedAt: response.discrepancy.loggedAtStamp,
            holdBay: response.holdBay,
            ...(response.discrepancy.remark ? { remark: response.discrepancy.remark } : {}),
          },
        });
        return;
      } catch (error) {
        if (error instanceof ApiClientError && !error.isNetworkError && error.status !== 401) {
          setSubmitError(error.message);
          return;
        }
      } finally {
        setSubmitting(false);
      }
    }

    router.replace({
      pathname: '/receiving/discrepancy-reported',
      params: {
        id: transferId,
        counted: String(receivedPieces),
        caseId: DISCREPANCY_REPORT_DEFAULTS.caseId,
        loggedAt: formatLoggedAtStamp(new Date()),
        ...(trimmedRemark ? { remark: trimmedRemark } : {}),
      },
    });
  };

  const handleRecount = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace({
        pathname: '/receiving/piece-count',
        params: { id: transferId },
      });
    }
  };

  return (
    <View style={styles.page}>
      <StatusBar style="dark" />
      <SafeAreaView edges={['top']} style={styles.page}>
        <KeyboardAvoidingView
          style={styles.page}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            <View style={styles.banner}>
              <View style={styles.bannerHeader}>
                <View style={styles.bannerIconBox}>
                  <Image
                    source={require('@/assets/images/receiving/discrepancy-triangle.svg')}
                    style={styles.bannerIcon}
                  />
                </View>
                <View style={styles.bannerTitleGroup}>
                  <Text style={styles.bannerTitle}>DISCREPANCY</Text>
                  <Text style={styles.bannerTransferId}>{transferId}</Text>
                </View>
              </View>

              <View style={styles.metricsRow}>
                <View style={styles.metricTranslucent}>
                  <Text style={styles.metricLabelLight}>DISPATCHED</Text>
                  <Text style={styles.metricValueLight}>
                    {declaredPieces.toLocaleString('en-US')}
                  </Text>
                </View>
                <View style={styles.metricTranslucent}>
                  <Text style={styles.metricLabelLight}>RECEIVED</Text>
                  <Text style={styles.metricValueLight}>
                    {receivedPieces.toLocaleString('en-US')}
                  </Text>
                </View>
                <View style={styles.metricHighlight}>
                  <Text style={styles.metricLabelDanger}>{deltaLabel}</Text>
                  <Text style={styles.metricValueDanger}>{deltaDisplay}</Text>
                </View>
              </View>
            </View>

            <View style={styles.section}>
              <FieldLabel>Chain of custody</FieldLabel>
              <View style={styles.custodyCard}>
                <CustodyStep
                  dotColor={Palette.bgInverse}
                  title={`Dispatched · ${declaredPieces.toLocaleString('en-US')} pcs`}
                  subtitle={`${transfer.custody.dispatchedBy} · ${transfer.custody.dispatchedPlantShort} · ${transfer.custody.dispatchedTime}`}
                />
                <CustodyStep
                  dotColor={Palette.status.info.fg}
                  title={`Gate exit · ${vehicleReg}`}
                  subtitle={`${transfer.custody.gateOfficer} · ${transfer.custody.gateName} · ${transfer.custody.gateExitTime}`}
                />
                <CustodyStep
                  dotColor={Palette.status.danger.fg}
                  title={`Received · ${receivedPieces.toLocaleString('en-US')} pcs`}
                  subtitle={`${transfer.custody.receiverName} · ${transfer.custody.receivedPlantShort} · ${receivedTime}`}
                  danger
                  last
                />
              </View>
            </View>

            <View style={styles.remarkSection}>
              <TextInputField
                label="Officer remark (optional)"
                value={remark}
                onChangeText={(text) => {
                  setRemark(text);
                  setSubmitError(null);
                }}
                placeholder="e.g. 1 bundle missing, seal intact"
                placeholderTextColor={Palette.textSubtle}
                inputBoxStyle={styles.remarkInputBox}
              />
            </View>

            <View style={styles.noticeSection}>
              <View style={styles.noticeBox}>
                <Image
                  source={require('@/assets/images/receiving/alert-bubble.svg')}
                  style={styles.noticeIcon}
                />
                <Text style={styles.noticeText}>
                  Logistics manager &amp; merchandiser will be notified
                </Text>
              </View>
              {submitError ? <Text style={styles.errorText}>{submitError}</Text> : null}
            </View>
          </ScrollView>

          <View style={[styles.footer, { paddingBottom: Math.max(bottom, 40) }]}>
            <ActionButton
              variant="danger"
              label={submitting ? 'Submitting alert...' : 'Submit & raise alert'}
              disabled={submitting}
              onPress={() => {
                void handleSubmitAlert();
              }}
            />
            <ActionButton variant="outline" label="Recount" onPress={handleRecount} />
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

function CustodyStep({
  dotColor,
  title,
  subtitle,
  danger = false,
  last = false,
}: {
  dotColor: string;
  title: string;
  subtitle: string;
  danger?: boolean;
  last?: boolean;
}) {
  return (
    <View style={styles.stepRow}>
      <View style={styles.stepRail}>
        <View style={[styles.stepDot, { backgroundColor: dotColor }]} />
        {!last && <View style={styles.stepLine} />}
      </View>
      <View style={styles.stepContent}>
        <Text style={[styles.stepTitle, danger && styles.stepTitleDanger]} numberOfLines={1}>
          {title}
        </Text>
        <Text style={styles.stepSubtitle} numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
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
  scrollContent: {
    paddingBottom: 16,
  },
  banner: {
    backgroundColor: Palette.status.danger.fg,
    paddingTop: 20,
    paddingBottom: 26,
    paddingHorizontal: 20,
  },
  bannerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  bannerIconBox: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: Palette.bgSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerIcon: {
    width: 30,
    height: 30,
  },
  bannerTitleGroup: {
    flex: 1,
  },
  bannerTitle: {
    fontFamily: FontFamily.display,
    fontSize: 30,
    lineHeight: 30,
    color: Palette.textOnInverse,
  },
  bannerTransferId: {
    marginTop: 2,
    fontFamily: FontFamily.monoRegular,
    fontSize: 16,
    color: Palette.textOnInverse,
    opacity: 0.9,
  },
  metricsRow: {
    marginTop: 20,
    flexDirection: 'row',
    gap: 8,
  },
  metricTranslucent: {
    flex: 1,
    backgroundColor: Palette.dangerOverlay,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  metricHighlight: {
    flex: 1,
    backgroundColor: Palette.bgSurface,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  metricLabelLight: {
    fontFamily: FontFamily.body,
    fontSize: 11,
    letterSpacing: 0.8,
    color: Palette.textOnInverse,
    opacity: 0.85,
  },
  metricValueLight: {
    fontFamily: FontFamily.display,
    fontSize: 32,
    lineHeight: 32,
    color: Palette.textOnInverse,
  },
  metricLabelDanger: {
    fontFamily: FontFamily.body,
    fontSize: 11,
    letterSpacing: 0.8,
    color: Palette.status.danger.fg,
  },
  metricValueDanger: {
    fontFamily: FontFamily.display,
    fontSize: 32,
    lineHeight: 32,
    color: Palette.status.danger.fg,
  },
  section: {
    paddingTop: 16,
    paddingHorizontal: 20,
  },
  custodyCard: {
    marginTop: 10,
    backgroundColor: Palette.bgSurface,
    borderWidth: 0.8,
    borderColor: Palette.borderDefault,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  stepRail: {
    alignItems: 'center',
  },
  stepDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
  },
  stepLine: {
    width: 2,
    height: 40,
    backgroundColor: Palette.borderDefault,
  },
  stepContent: {
    flex: 1,
  },
  stepTitle: {
    fontFamily: FontFamily.body,
    fontSize: 16,
    color: Palette.textPrimary,
  },
  stepTitleDanger: {
    color: Palette.status.danger.fg,
  },
  stepSubtitle: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: 14,
    color: Palette.textMuted,
  },
  remarkSection: {
    paddingTop: 12,
    paddingHorizontal: 20,
  },
  remarkInputBox: {
    height: 64,
  },
  noticeSection: {
    paddingTop: 12,
    paddingHorizontal: 20,
    gap: 8,
  },
  noticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Palette.status.warning.bg,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  noticeIcon: {
    width: 18,
    height: 18,
  },
  noticeText: {
    flex: 1,
    fontFamily: FontFamily.bodySemiBold,
    fontSize: 14,
    color: Palette.status.warning.fg,
  },
  errorText: {
    fontFamily: FontFamily.body,
    fontSize: 13,
    color: Palette.status.danger.fg,
    textAlign: 'center',
  },
  footer: {
    paddingTop: 12,
    paddingHorizontal: 20,
    gap: 10,
  },
});
