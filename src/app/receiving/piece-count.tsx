import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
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

function formatTimeShort(date: Date): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export default function ReceivePieceCountScreen() {
  const { bottom } = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const transfer = findReceivingTransfer(id);

  // Initial count matches the Figma state (e.g. 1,480 counted vs 1,500 declared).
  const [digits, setDigits] = useState(String(transfer.initialCount));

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
    const now = new Date();
    if (difference === 0) {
      router.replace({
        pathname: '/receiving/receipt-confirmed',
        params: {
          id: transfer.id,
          counted: String(countedPieces),
          arrived: formatArrivalStamp(now),
        },
      });
      return;
    }
    router.push({
      pathname: '/receiving/discrepancy',
      params: {
        id: transfer.id,
        counted: String(countedPieces),
        time: formatTimeShort(now),
      },
    });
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
});
