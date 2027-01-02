import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/action-button';
import { FieldLabel } from '@/components/form-field';
import { ScreenHeader } from '@/components/screen-header';
import { StatusChip } from '@/components/status-chip';
import { type AppPalette, FontFamily } from '@/constants/theme';
import { useThemedStyles } from '@/contexts/theme-context';
import { findDispatchTransfer } from '@/data/dispatch-transfers';
import { dispatchApi } from '@/services/dispatch-api';

const COPY_OPTIONS = [
  { count: 1, sub: 'Vehicle only' },
  { count: 2, sub: 'Vehicle + Gate' },
  { count: 3, sub: '+ Office copy' },
] as const;

const PRINTERS = [
  { name: 'Zebra ZQ520 · Bay 02', meta: 'Battery 84% · Paper roll OK' },
  { name: 'Zebra ZQ520 · Main Office', meta: 'Battery 96% · Paper roll OK' },
] as const;

export default function PrintThermalPassScreen() {
  const styles = useThemedStyles(createStyles);
  const { bottom } = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const transfer = findDispatchTransfer(id);

  const [copies, setCopies] = useState<number>(2);
  const [printerIdx, setPrinterIdx] = useState(0);
  const [printedBanner, setPrintedBanner] = useState<string | null>(null);

  const printer = PRINTERS[printerIdx];

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/dispatch/gate-pass');
    }
  };

  return (
    <View style={styles.page}>
      <SafeAreaView edges={['top']} style={styles.page}>
        <ScreenHeader
          title="Print Thermal Pass"
          subtitle="Bluetooth · 80mm thermal label"
          subtitleWeight="regular"
          onBack={handleBack}
        />

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.body}
          showsVerticalScrollIndicator={false}>
          <View style={styles.printerCard}>
            <View style={styles.printerIconBox}>
              <Text style={styles.printerGlyph}>⎙</Text>
            </View>
            <View style={styles.printerInfo}>
              <Text style={styles.printerName}>{printer.name}</Text>
              <Text style={styles.printerMeta}>{printer.meta}</Text>
            </View>
            <StatusChip label="Ready" status="success" dot />
          </View>

          <View style={styles.previewCard}>
            <View style={styles.previewHeader}>
              <Text style={styles.previewLabel}>LABEL PREVIEW · 80×110MM</Text>
              <StatusChip label="Master QR" status="inverse" />
            </View>

            <View style={styles.receiptBox}>
              <View style={styles.qrBacking}>
                <Image
                  source={require('@/assets/images/dispatch/qr-sample.svg')}
                  style={styles.miniQr}
                  contentFit="contain"
                />
              </View>
              <View style={styles.receiptMeta}>
                <Text style={styles.receiptId}>{transfer.id}</Text>
                <Text style={styles.receiptRoute}>
                  Sewing → {transfer.destinationShort}
                </Text>
                <Text style={styles.receiptLine}>
                  {transfer.pieces.toLocaleString('en-US')} pcs · {transfer.bundles} bundles
                </Text>
                <Text style={styles.receiptSub}>
                  {transfer.vehicleReg} · {transfer.driverName}
                </Text>
                <Text style={styles.receiptSigned}>
                  {transfer.styleNo} {transfer.colour} · Signed
                </Text>
              </View>
            </View>

            <View style={styles.previewFooter}>
              <Text style={styles.footerCaption}>Attach to windscreen &amp; bundle manifest</Text>
              <Text style={styles.footerHash}>{transfer.signedHash}</Text>
            </View>
          </View>

          <View style={styles.section}>
            <FieldLabel>Copies to print</FieldLabel>
            <View style={styles.copiesRow}>
              {COPY_OPTIONS.map((opt) => {
                const active = copies === opt.count;
                return (
                  <Pressable
                    key={opt.count}
                    onPress={() => {
                      setCopies(opt.count);
                      setPrintedBanner(null);
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    style={({ pressed }) => [
                      styles.copyCard,
                      active && styles.copyCardActive,
                      pressed && styles.pressed,
                    ]}>
                    <Text style={[styles.copyNum, active && styles.copyNumActive]}>
                      {opt.count}
                    </Text>
                    <Text style={[styles.copySub, active && styles.copySubActive]}>{opt.sub}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {printedBanner ? (
            <View style={styles.successBanner}>
              <Text style={styles.successBannerText}>{printedBanner}</Text>
            </View>
          ) : (
            <View style={styles.warningBanner}>
              <Text style={styles.warningBannerText}>
                Keep the thermal label flat and dry. Damaged QR passes require supervisor manual
                entry at the gate.
              </Text>
            </View>
          )}
        </ScrollView>

        <View style={[styles.footer, { paddingBottom: Math.max(bottom, 24) }]}>
          <ActionButton
            variant="accent"
            label={`Print ${copies} ${copies === 1 ? 'copy' : 'copies'}`}
            onPress={async () => {
              try {
                await dispatchApi.printDispatch(transfer.id, {
                  copies,
                  printerName: printer.name,
                });
              } catch {
                // Offline fallback still shows local confirmation.
              }
              setPrintedBanner(
                `Sent ${copies} ${copies === 1 ? 'copy' : 'copies'} of ${transfer.id} to ${printer.name}.`,
              );
            }}
          />
          <ActionButton
            variant="outline"
            label="Change printer"
            onPress={() => {
              setPrinterIdx((i) => (i + 1) % PRINTERS.length);
              setPrintedBanner(null);
            }}
          />
        </View>
      </SafeAreaView>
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
    gap: 14,
  },
  printerCard: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: Palette.bgSurface,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: 12,
  },
  printerIconBox: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: Palette.bgInverse,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  printerGlyph: {
    fontSize: 20,
    color: Palette.textAccent,
  },
  printerInfo: {
    flex: 1,
    gap: 2,
  },
  printerName: {
    fontFamily: FontFamily.body,
    fontSize: 14,
    color: Palette.textPrimary,
  },
  printerMeta: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: 12,
    color: Palette.textMuted,
  },
  previewCard: {
    backgroundColor: Palette.bgSurface,
    borderWidth: 1.5,
    borderColor: Palette.borderStrong,
    borderRadius: 14,
    padding: 16,
    gap: 12,
  },
  previewHeader: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
  },
  previewLabel: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    letterSpacing: 0.8,
    color: Palette.textMuted,
  },
  receiptBox: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 14,
    backgroundColor: Palette.bgMap,
    borderWidth: 1,
    borderStyle: 'dashed' as const,
    borderColor: Palette.borderSubtle,
    borderRadius: 10,
    padding: 12,
  },
  qrBacking: {
    backgroundColor: '#ffffff',
    padding: 6,
    borderRadius: 8,
  },
  miniQr: {
    width: 82,
    height: 82,
  },
  receiptMeta: {
    flex: 1,
    gap: 3,
  },
  receiptId: {
    fontFamily: FontFamily.mono,
    fontSize: 14,
    color: Palette.textPrimary,
  },
  receiptRoute: {
    fontFamily: FontFamily.body,
    fontSize: 13,
    color: Palette.textPrimary,
  },
  receiptLine: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: 13,
    color: Palette.textSecondary,
  },
  receiptSub: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: 11,
    color: Palette.textMuted,
  },
  receiptSigned: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: 11,
    color: Palette.status.success.fg,
  },
  previewFooter: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    gap: 8,
  },
  footerCaption: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: 11,
    color: Palette.textMuted,
  },
  footerHash: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: 11,
    color: Palette.textSecondary,
  },
  section: {
    gap: 8,
  },
  copiesRow: {
    flexDirection: 'row' as const,
    gap: 10,
  },
  copyCard: {
    flex: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderRadius: 10,
    backgroundColor: Palette.bgSurface,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    gap: 2,
  },
  copyCardActive: {
    backgroundColor: Palette.bgInverse,
    borderWidth: 2,
    borderColor: Palette.borderStrong,
  },
  copyNum: {
    fontFamily: FontFamily.display,
    fontSize: 22,
    color: Palette.textPrimary,
  },
  copyNumActive: {
    color: Palette.textAccent,
  },
  copySub: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: 11,
    color: Palette.textMuted,
  },
  copySubActive: {
    color: Palette.textOnInverseMuted,
  },
  warningBanner: {
    backgroundColor: Palette.status.warning.bg,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  warningBannerText: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: 12,
    color: Palette.status.warning.fg,
  },
  successBanner: {
    backgroundColor: Palette.status.success.bg,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  successBannerText: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: 12,
    color: Palette.status.success.fg,
  },
  footer: {
    paddingTop: 12,
    paddingHorizontal: 20,
    gap: 10,
  },
  pressed: {
    opacity: 0.85,
  },
});
