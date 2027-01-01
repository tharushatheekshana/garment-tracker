import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/action-button';
import { FieldLabel } from '@/components/form-field';
import { ScreenHeader } from '@/components/screen-header';
import { StatusChip } from '@/components/status-chip';
import { type AppPalette, FontFamily } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/theme-context';
import { findGateTransfer } from '@/data/gate-transfers';
import { useGateQueue } from '@/hooks/use-gate-queue';
import { gateApi } from '@/services/gate-api';
import type { Shipment } from '@/types/gate';

function createScanId() {
  return `scan_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 14)}`;
}

export default function EntryCheckScreen() {
  const { bottom } = useSafeAreaInsets();
  const { isDark, palette, statusBarStyle } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { id, vehicle, token, seal } = useLocalSearchParams<{
    id?: string;
    vehicle?: string;
    token?: string;
    seal?: string;
  }>();
  const transfer = findGateTransfer(id);
  const requestedId = (Array.isArray(id) ? id[0] : id)?.trim().toUpperCase() || transfer.id;
  const [liveShipment, setLiveShipment] = useState<Shipment | null>(null);

  useEffect(() => {
    let active = true;
    gateApi
      .shipments(requestedId)
      .then((list) => {
        if (!active) return;
        const exact = list.shipments.find((item) => item.id.toUpperCase() === requestedId) ?? null;
        setLiveShipment(exact);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [requestedId]);

  const transferId = liveShipment?.id ?? requestedId;
  const entryGateName = liveShipment?.entryGate || transfer.entryGateName;
  const originShort = liveShipment?.from || transfer.originShort;
  const destinationShort = liveShipment?.to || transfer.destinationShort;
  const pieces = liveShipment?.pieces ?? transfer.pieces;
  const bundles = liveShipment?.bundles ?? transfer.bundles;
  const driverName = liveShipment?.driverName || transfer.driverName;
  const vehicleReg =
    (Array.isArray(vehicle) ? vehicle[0] : vehicle)?.trim() ||
    liveShipment?.vehicle ||
    transfer.vehicleReg;
  const passToken = (Array.isArray(token) ? token[0] : token)?.trim() || '';
  const sealNumber =
    (Array.isArray(seal) ? seal[0] : seal)?.trim() ||
    liveShipment?.sealNumber ||
    transfer.sealNumber;
  const queueState = useGateQueue();

  // Initial state matches the Figma design: vehicle pre-verified, driver & seal check pending.
  const [vehicleChecked, setVehicleChecked] = useState(true);
  const [driverSealChecked, setDriverSealChecked] = useState(false);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/gate');
    }
  };

  const handleAdmit = async () => {
    if (lock.current) return;
    if (!vehicleChecked || !driverSealChecked) {
      setCheckError('Confirm both arriving vehicle and driver & seal check before admitting.');
      return;
    }
    setCheckError(null);

    if (!passToken) {
      router.replace({
        pathname: '/receiving/piece-count',
        params: { id: transferId },
      });
      return;
    }

    lock.current = true;
    setBusy(true);
    const scanId = createScanId();
    try {
      await queueState.queue.enqueue({
        id: scanId,
        token: passToken,
        vehicle: vehicleReg.toUpperCase(),
        scannedAt: new Date().toISOString(),
        mode: 'entry',
        sealNumber,
        sealIntact: driverSealChecked,
        gate: entryGateName,
        transferId,
        kind: 'Entry',
        quantity: `${pieces.toLocaleString('en-US')} pcs`,
        status: 'pending',
      });
      await queueState.queue.retry();
      const saved = queueState.queue.getSnapshot().scans.find((scan) => scan.id === scanId);
      if (saved?.result) {
        if (saved.result.outcome === 'admitted') {
          router.replace({
            pathname: '/receiving/piece-count',
            params: { id: saved.result.transferId },
          });
        } else {
          router.replace({
            pathname: '/gate/pass-rejected',
            params: { scanId },
          });
        }
      } else {
        router.replace('/gate/sync-queue');
      }
    } catch (error) {
      setCheckError(
        error instanceof Error ? error.message : 'The arrival scan could not be saved. Please try again.',
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };

  return (
    <View style={styles.page}>
      <StatusBar style={statusBarStyle} />
      <SafeAreaView edges={['top']} style={styles.page}>
        <ScreenHeader title="Entry Check" subtitle={entryGateName} onBack={handleBack} />

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.body}
          showsVerticalScrollIndicator={false}>
          <View style={styles.validBanner}>
            <View style={styles.validIconCircle}>
              <Image
                source={require('@/assets/images/gate/check-white.svg')}
                style={styles.validIcon}
                tintColor={isDark ? palette.textOnAccent : undefined}
              />
            </View>
            <View style={styles.validText}>
              <Text style={styles.validTitle}>VALID TRANSIT PASS</Text>
              <Text style={styles.validSubtitle}>{transfer.entryExitSummary}</Text>
            </View>
          </View>

          <View style={styles.passCard}>
            <View style={styles.passHeader}>
              <Text style={styles.passId}>{transferId}</Text>
              <StatusChip label="In transit" status="info" dot />
            </View>

            <View style={styles.divider} />

            <View style={styles.routeRow}>
              <Text style={styles.routePlace}>{originShort}</Text>
              <Image
                source={require('@/assets/images/gate/arrow-right.svg')}
                style={styles.routeArrow}
                tintColor={isDark ? palette.textMuted : undefined}
              />
              <Text style={styles.routePlace}>{destinationShort}</Text>
            </View>

            <View style={styles.divider} />

            <View style={styles.metricsRow}>
              <View style={styles.metricCol}>
                <FieldLabel>Declared pieces</FieldLabel>
                <Text style={styles.metricValue}>{pieces.toLocaleString('en-US')}</Text>
              </View>
              <View style={styles.metricCol}>
                <FieldLabel>Bundles</FieldLabel>
                <Text style={styles.metricValue}>{bundles}</Text>
              </View>
            </View>
          </View>

          <View style={styles.checklistSection}>
            <FieldLabel>Confirm arriving vehicle &amp; seal</FieldLabel>

            <Pressable
              onPress={() => {
                setVehicleChecked((prev) => !prev);
                setCheckError(null);
              }}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: vehicleChecked }}
              accessibilityLabel={`Confirm arriving vehicle ${vehicleReg}`}
              style={({ pressed }) => [styles.checkCard, pressed && styles.pressed]}>
              <View style={styles.checkCardText}>
                <FieldLabel>Vehicle</FieldLabel>
                <Text style={styles.vehicleValue}>{vehicleReg}</Text>
              </View>
              <View style={[styles.checkbox, vehicleChecked && styles.checkboxChecked]}>
                {vehicleChecked && (
                  <Image
                    source={require('@/assets/images/gate/check-accent.svg')}
                    style={styles.checkboxIcon}
                  />
                )}
              </View>
            </Pressable>

            <Pressable
              onPress={() => {
                setDriverSealChecked((prev) => !prev);
                setCheckError(null);
              }}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: driverSealChecked }}
              accessibilityLabel={`Confirm driver and seal check for ${driverName}, Seal #${sealNumber}`}
              style={({ pressed }) => [styles.checkCard, pressed && styles.pressed]}>
              <View style={styles.checkCardText}>
                <FieldLabel>Driver &amp; seal check</FieldLabel>
                <Text style={styles.driverValue}>
                  {driverName} · Seal #{sealNumber}
                </Text>
              </View>
              <View style={[styles.checkbox, driverSealChecked && styles.checkboxChecked]}>
                {driverSealChecked && (
                  <Image
                    source={require('@/assets/images/gate/check-accent.svg')}
                    style={styles.checkboxIcon}
                  />
                )}
              </View>
            </Pressable>

            {checkError && <Text style={styles.errorText}>{checkError}</Text>}
          </View>
        </ScrollView>

        <View style={[styles.footer, { paddingBottom: Math.max(bottom, 40) }]}>
          <View style={styles.stampRow}>
            <Image
              source={require('@/assets/images/gate/clock.svg')}
              style={styles.clockIcon}
              tintColor={isDark ? palette.textMuted : undefined}
            />
            <Text style={styles.stampText}>Arrival stamped · notifies Receiving Bay</Text>
          </View>
          <ActionButton
            variant="accent"
            label={busy ? 'Admitting…' : 'Admit vehicle · Receiving'}
            disabled={busy}
            onPress={() => void handleAdmit()}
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
  },
  validBanner: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 12,
    backgroundColor: Palette.status.info.bg,
    borderWidth: 1.6,
    borderColor: Palette.status.info.fg,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  validIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Palette.status.info.fg,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  validIcon: {
    width: 24,
    height: 24,
  },
  validText: {
    flex: 1,
  },
  validTitle: {
    fontFamily: FontFamily.display,
    fontSize: 20,
    color: Palette.status.info.fg,
  },
  validSubtitle: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: 14,
    color: Palette.status.info.fg,
  },
  passCard: {
    marginTop: 14,
    backgroundColor: Palette.bgSurface,
    borderWidth: 0.8,
    borderColor: Palette.borderDefault,
    borderRadius: 14,
    padding: 16,
  },
  passHeader: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: 8,
  },
  passId: {
    fontFamily: FontFamily.mono,
    fontSize: 18,
    color: Palette.textPrimary,
  },
  divider: {
    height: 1.5,
    backgroundColor: Palette.borderDefault,
    marginVertical: 12,
  },
  routeRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 10,
  },
  routePlace: {
    flex: 1,
    fontFamily: FontFamily.body,
    fontSize: 17,
    color: Palette.textPrimary,
  },
  routeArrow: {
    width: 20,
    height: 20,
  },
  metricsRow: {
    flexDirection: 'row' as const,
    gap: 12,
  },
  metricCol: {
    flex: 1,
  },
  metricValue: {
    fontFamily: FontFamily.display,
    fontSize: 36,
    lineHeight: 40,
    color: Palette.textPrimary,
  },
  checklistSection: {
    marginTop: 12,
    gap: 8,
  },
  checkCard: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 12,
    backgroundColor: Palette.bgSurface,
    borderWidth: 0.8,
    borderColor: Palette.borderDefault,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  pressed: {
    opacity: 0.85,
  },
  checkCardText: {
    flex: 1,
    gap: 2,
  },
  vehicleValue: {
    fontFamily: FontFamily.mono,
    fontSize: 18,
    color: Palette.textPrimary,
  },
  driverValue: {
    fontFamily: FontFamily.body,
    fontSize: 18,
    color: Palette.textPrimary,
  },
  checkbox: {
    width: 44,
    height: 44,
    borderRadius: 10,
    borderWidth: 1.6,
    borderColor: Palette.borderInput,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  checkboxChecked: {
    backgroundColor: Palette.bgInverse,
    borderColor: Palette.bgInverse,
    borderWidth: 0,
  },
  checkboxIcon: {
    width: 22,
    height: 22,
  },
  errorText: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: 13,
    color: Palette.status.danger.fg,
  },
  footer: {
    paddingTop: 10,
    paddingHorizontal: 20,
    gap: 10,
  },
  stampRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: 6,
  },
  clockIcon: {
    width: 14,
    height: 14,
  },
  stampText: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: 14,
    color: Palette.textMuted,
  },
});
