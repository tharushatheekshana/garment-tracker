import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/action-button';
import { type KeypadKey, NumericKeypad } from '@/components/numeric-keypad';
import { ScreenHeader } from '@/components/screen-header';
import { FontFamily, Palette } from '@/constants/theme';
import { findReceivingTransfer } from '@/data/receiving-transfers';

const MAX_COUNT_DIGITS = 6;

function formatArrivalStamp(date: Date): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const day = date.getDate();
  const month = date.toLocaleString('en-US', { month: 'short' });
  return `${hh}:${mm} · ${day} ${month}`;
}

export default function ReceivePieceCountScreen() {
  const { bottom } = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const transfer = findReceivingTransfer(id);

  // Initial count matches the Figma state (e.g. 1,480 counted vs 1,500 declared).
  const [digits, setDigits] = useState(String(transfer.initialCount));
  const [confirmed, setConfirmed] = useState(false);

  const hasCount = digits.length > 0;
  const countedPieces = hasCount ? Number.parseInt(digits, 10) : 0;
  const formattedCount = hasCount ? countedPieces.toLocaleString('en-US') : '0';
  const difference = countedPieces - transfer.declaredPieces;

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/receiving');
    }
  };

  const handleKeyPress = (key: KeypadKey) => {
    if (key === 'CLEAR') {
      setDigits('');
      return;
    }
    if (key === 'BACKSPACE') {
      setDigits((prev) => prev.slice(0, -1));
      return;
    }
    setDigits((prev) => {
      if (prev === '0') return key;
      return prev.length < MAX_COUNT_DIGITS ? prev + key : prev;
    });
  };

  const discrepancySummary =
    difference < 0
      ? `${Math.abs(difference).toLocaleString('en-US')} fewer than declared`
      : difference > 0
        ? `${difference.toLocaleString('en-US')} more than declared`
        : 'Matches declared count';

  const handleConfirm = () => {
    if (!hasCount) return;
    if (difference === 0) {
      router.replace({
        pathname: '/receiving/receipt-confirmed',
        params: {
          id: transfer.id,
          counted: String(countedPieces),
          arrived: formatArrivalStamp(new Date()),
        },
      });
      return;
    }
    setConfirmed(true);
  };

  return (
    <View style={styles.page}>
      <StatusBar style="dark" />
      <SafeAreaView edges={['top']} style={styles.page}>
        <ScreenHeader
          title="Receive Shipment"
          subtitle={`${transfer.id} · ${transfer.vehicleReg}`}
          onBack={handleBack}
        />

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}>
          <View style={styles.summaryWrap}>
            <View style={styles.summaryCard}>
              <View style={styles.summaryCol}>
                <Text style={styles.fieldLabel}>In transit</Text>
                <Text style={styles.summaryValue}>{transfer.inTransitDuration}</Text>
              </View>
              <View style={[styles.summaryCol, styles.summaryColRight]}>
                <Text style={[styles.fieldLabel, styles.textRight]}>Declared</Text>
                <Text style={[styles.summaryValue, styles.textRight]}>
                  {transfer.declaredPieces.toLocaleString('en-US')} pcs
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.countSection}>
            <Text style={[styles.fieldLabel, styles.textCenter]}>
              Physically counted pieces
            </Text>

            <View
              style={styles.countBox}
              accessibilityLabel={`Physically counted pieces: ${formattedCount}`}>
              <Text style={styles.countText} numberOfLines={1}>
                {formattedCount}
              </Text>
              <View style={styles.cursorWrap}>
                <View style={styles.cursor} />
              </View>
            </View>

            <View style={styles.varianceRow} accessibilityLiveRegion="polite">
              {!hasCount ? (
                <Text style={styles.varianceNeutral}>Enter counted pieces</Text>
              ) : difference !== 0 ? (
                <>
                  <Image
                    source={require('@/assets/images/receiving/warning-triangle.svg')}
                    style={styles.warningIcon}
                  />
                  <Text style={styles.varianceDanger}>{discrepancySummary}</Text>
                </>
              ) : (
                <Text style={styles.varianceSuccess}>{discrepancySummary}</Text>
              )}
            </View>
          </View>

          <View style={styles.keypadWrap}>
            <NumericKeypad onKeyPress={handleKeyPress} />
          </View>
        </ScrollView>

        <View style={[styles.footer, { paddingBottom: Math.max(bottom, 40) }]}>
          <ActionButton
            variant="primary"
            label="Confirm count"
            disabled={!hasCount}
            onPress={handleConfirm}
          />
        </View>
      </SafeAreaView>

      <Modal
        visible={confirmed}
        transparent
        animationType="fade"
        onRequestClose={() => setConfirmed(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setConfirmed(false)}>
          <Pressable style={styles.modalCard} onPress={(event) => event.stopPropagation()}>
            <Text style={styles.modalEyebrow}>
              {difference === 0 ? 'Count verified' : 'Discrepancy flagged'}
            </Text>
            <Text style={styles.modalHeading}>
              {difference === 0 ? 'Shipment Count Confirmed' : 'Shortage / Variance Logged'}
            </Text>

            <View style={styles.modalRows}>
              <ModalRow label="Transfer" value={`${transfer.id} · ${transfer.vehicleReg}`} />
              <ModalRow
                label="Declared"
                value={`${transfer.declaredPieces.toLocaleString('en-US')} pcs`}
              />
              <ModalRow label="Counted" value={`${formattedCount} pcs`} />
              <ModalRow
                label="Status"
                value={discrepancySummary}
                danger={difference !== 0}
              />
            </View>

            <View style={styles.modalActions}>
              <Pressable
                onPress={() => setConfirmed(false)}
                accessibilityRole="button"
                style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}>
                <Text style={styles.secondaryButtonText}>Edit count</Text>
              </Pressable>
              <ActionButton
                variant="primary"
                label="Back to receiving"
                onPress={() => {
                  setConfirmed(false);
                  router.replace('/receiving');
                }}
              />
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

function ModalRow({
  label,
  value,
  danger,
}: {
  label: string;
  value: string;
  danger?: boolean;
}) {
  return (
    <View style={styles.modalRow}>
      <Text style={styles.modalRowLabel}>{label}</Text>
      <Text style={[styles.modalRowValue, danger && styles.modalRowDanger]} numberOfLines={1}>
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
  summaryWrap: {
    paddingHorizontal: 20,
  },
  summaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Palette.bgSurface,
    borderWidth: 0.8,
    borderColor: Palette.borderDefault,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  summaryCol: {
    alignItems: 'flex-start',
  },
  summaryColRight: {
    alignItems: 'flex-end',
  },
  fieldLabel: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    letterSpacing: 0.9,
    textTransform: 'uppercase',
    color: Palette.textMuted,
  },
  summaryValue: {
    fontFamily: FontFamily.body,
    fontSize: 17,
    color: Palette.textPrimary,
  },
  textRight: {
    textAlign: 'right',
  },
  textCenter: {
    textAlign: 'center',
  },
  countSection: {
    paddingTop: 18,
    paddingHorizontal: 20,
  },
  countBox: {
    marginTop: 8,
    height: 96,
    backgroundColor: Palette.bgSurface,
    borderWidth: 2.4,
    borderColor: Palette.borderStrong,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  countText: {
    fontFamily: FontFamily.display,
    fontSize: 64,
    letterSpacing: 2,
    color: Palette.textPrimary,
    textAlign: 'center',
  },
  cursorWrap: {
    paddingLeft: 6,
  },
  cursor: {
    width: 3,
    height: 56,
    backgroundColor: Palette.bgInverse,
  },
  varianceRow: {
    paddingTop: 10,
    minHeight: 29,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  warningIcon: {
    width: 18,
    height: 18,
  },
  varianceDanger: {
    fontFamily: FontFamily.body,
    fontSize: 16,
    color: Palette.status.danger.fg,
    textAlign: 'center',
  },
  varianceSuccess: {
    fontFamily: FontFamily.body,
    fontSize: 16,
    color: Palette.status.success.fg,
    textAlign: 'center',
  },
  varianceNeutral: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: 15,
    color: Palette.textMuted,
    textAlign: 'center',
  },
  keypadWrap: {
    paddingTop: 16,
    paddingHorizontal: 20,
  },
  footer: {
    paddingTop: 12,
    paddingHorizontal: 20,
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
    color: Palette.textMuted,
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
  modalActions: {
    gap: 10,
  },
  secondaryButton: {
    height: 48,
    borderRadius: 12,
    borderWidth: 1.6,
    borderColor: Palette.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButtonText: {
    fontFamily: FontFamily.body,
    fontSize: 15,
    color: Palette.textPrimary,
  },
  pressed: {
    opacity: 0.8,
  },
});
