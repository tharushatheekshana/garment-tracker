import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/action-button';
import { FieldLabel, TextInputField } from '@/components/form-field';
import { FontFamily, Palette } from '@/constants/theme';
import { DEFAULT_RECEIVING_TRANSFER, findReceivingTransfer } from '@/data/receiving-transfers';

export default function DiscrepancyFlaggedScreen() {
  const { bottom } = useSafeAreaInsets();
  const { id, counted, time } = useLocalSearchParams<{
    id?: string;
    counted?: string;
    time?: string;
  }>();

  const transfer = findReceivingTransfer(id, DEFAULT_RECEIVING_TRANSFER);
  const rawCounted = Array.isArray(counted) ? counted[0] : counted;
  const parsedCounted = rawCounted ? Number.parseInt(rawCounted, 10) : Number.NaN;
  const receivedPieces = Number.isFinite(parsedCounted) ? parsedCounted : transfer.initialCount;
  const receivedTime = (Array.isArray(time) ? time[0] : time) || transfer.custody.receivedTimeDefault;

  const [remark, setRemark] = useState('');
  const [alertSubmitted, setAlertSubmitted] = useState(false);

  const delta = receivedPieces - transfer.declaredPieces;
  const deltaLabel = delta <= 0 ? 'SHORT' : 'OVER';
  const deltaDisplay =
    delta < 0
      ? `\u2212${Math.abs(delta).toLocaleString('en-US')}`
      : delta > 0
        ? `+${delta.toLocaleString('en-US')}`
        : '0';

  const handleRecount = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace({
        pathname: '/receiving/piece-count',
        params: { id: transfer.id },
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
                  <Text style={styles.bannerTransferId}>{transfer.id}</Text>
                </View>
              </View>

              <View style={styles.metricsRow}>
                <View style={styles.metricTranslucent}>
                  <Text style={styles.metricLabelLight}>DISPATCHED</Text>
                  <Text style={styles.metricValueLight}>
                    {transfer.declaredPieces.toLocaleString('en-US')}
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
                  title={`Dispatched · ${transfer.declaredPieces.toLocaleString('en-US')} pcs`}
                  subtitle={`${transfer.custody.dispatchedBy} · ${transfer.custody.dispatchedPlantShort} · ${transfer.custody.dispatchedTime}`}
                />
                <CustodyStep
                  dotColor={Palette.status.info.fg}
                  title={`Gate exit · ${transfer.vehicleReg}`}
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
                onChangeText={setRemark}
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
            </View>
          </ScrollView>

          <View style={[styles.footer, { paddingBottom: Math.max(bottom, 40) }]}>
            <ActionButton
              variant="danger"
              label="Submit & raise alert"
              onPress={() => setAlertSubmitted(true)}
            />
            <ActionButton variant="outline" label="Recount" onPress={handleRecount} />
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>

      <Modal
        visible={alertSubmitted}
        transparent
        animationType="fade"
        onRequestClose={() => setAlertSubmitted(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setAlertSubmitted(false)}>
          <Pressable style={styles.modalCard} onPress={(event) => event.stopPropagation()}>
            <Text style={styles.modalEyebrow}>Discrepancy alert raised</Text>
            <Text style={styles.modalHeading}>Alert Sent to Logistics</Text>
            <View style={styles.modalRows}>
              <SummaryRow label="Transfer" value={transfer.id} />
              <SummaryRow
                label="Variance"
                value={`${deltaLabel} ${deltaDisplay} pcs (${receivedPieces.toLocaleString('en-US')}/${transfer.declaredPieces.toLocaleString('en-US')})`}
                danger
              />
              {remark.trim().length > 0 && <SummaryRow label="Remark" value={remark.trim()} />}
            </View>
            <ActionButton
              variant="primary"
              label="Back to receiving"
              onPress={() => {
                setAlertSubmitted(false);
                router.replace('/receiving');
              }}
            />
          </Pressable>
        </Pressable>
      </Modal>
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

function SummaryRow({
  label,
  value,
  danger = false,
}: {
  label: string;
  value: string;
  danger?: boolean;
}) {
  return (
    <View style={styles.modalRow}>
      <Text style={styles.modalRowLabel}>{label}</Text>
      <Text style={[styles.modalRowValue, danger && styles.modalRowDanger]} numberOfLines={2}>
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
  footer: {
    paddingTop: 12,
    paddingHorizontal: 20,
    gap: 10,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: Palette.backdrop,
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: Palette.bgSurface,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: Palette.borderStrong,
    padding: 20,
    gap: 14,
  },
  modalEyebrow: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    letterSpacing: 0.9,
    textTransform: 'uppercase',
    color: Palette.status.danger.fg,
  },
  modalHeading: {
    fontFamily: FontFamily.display,
    fontSize: 26,
    color: Palette.textPrimary,
  },
  modalRows: {
    gap: 8,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: Palette.borderDefault,
    paddingVertical: 12,
  },
  modalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  modalRowLabel: {
    fontFamily: FontFamily.body,
    fontSize: 13,
    textTransform: 'uppercase',
    color: Palette.textMuted,
  },
  modalRowValue: {
    flex: 1,
    textAlign: 'right',
    fontFamily: FontFamily.bodySemiBold,
    fontSize: 14,
    color: Palette.textPrimary,
  },
  modalRowDanger: {
    color: Palette.status.danger.fg,
  },
});
