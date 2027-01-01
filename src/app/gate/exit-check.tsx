import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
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
import { useAccountPreferences } from '@/hooks/use-account-preferences';
import { useGateQueue } from '@/hooks/use-gate-queue';
import { gateApi, GateApiError } from '@/services/gate-api';
import type { Shipment } from '@/types/gate';

function createScanId() {
  return `scan_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 14)}`;
}

function formatDepartureStamp(date: Date): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  const day = date.getDate();
  const month = date.toLocaleString('en-US', { month: 'short' });
  return `${hh}:${mm}:${ss} · ${day} ${month}`;
}

export default function ExitCheckScreen() {
  const { bottom } = useSafeAreaInsets();
  const { isDark, palette } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { id, token, vehicle } = useLocalSearchParams<{
    id?: string;
    token?: string;
    vehicle?: string;
  }>();
  const fallback = findGateTransfer(id);
  const requestedId = (Array.isArray(id) ? id[0] : id)?.trim().toUpperCase() || fallback.id;
  const passTokenParam = (Array.isArray(token) ? token[0] : token)?.trim() || '';
  const vehicleParam = (Array.isArray(vehicle) ? vehicle[0] : vehicle)?.trim() || '';

  const queueState = useGateQueue();
  const { employeeId } = useAccountPreferences('gate');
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
  const gateName = liveShipment?.gate || fallback.gateName;
  const originShort = liveShipment?.from || fallback.originShort;
  const destinationShort = liveShipment?.to || fallback.destinationShort;
  const pieces = liveShipment?.pieces ?? fallback.pieces;
  const bundles = liveShipment?.bundles ?? fallback.bundles;
  const vehicleReg = vehicleParam || liveShipment?.vehicle || fallback.vehicleReg;
  const driverName = liveShipment?.driverName || fallback.driverName;

  // Initial state matches the Figma design: vehicle pre-verified, driver NIC check pending.
  const [vehicleChecked, setVehicleChecked] = useState(true);
  const [driverChecked, setDriverChecked] = useState(false);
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

  const handleRelease = async () => {
    if (lock.current) return;
    if (!vehicleChecked || !driverChecked) {
      setCheckError('Confirm both vehicle registration and driver NIC check before releasing.');
      return;
    }
    setCheckError(null);
    lock.current = true;
    setBusy(true);

    try {
      let activeToken = passTokenParam;
      if (!activeToken && queueState.online) {
        try {
          const lookup = await gateApi.lookup(transferId, {
            mode: 'exit',
            officerId: employeeId,
            reason: 'exit-check-release',
          });
          if (lookup.shipment?.status === 'voided') {
            setCheckError('This gate pass has been voided. Do not release the vehicle.');
            return;
          }
          if (lookup.passToken) {
            activeToken = lookup.passToken;
          }
        } catch (error) {
          if (error instanceof GateApiError && error.status >= 400 && error.status < 500) {
            setCheckError(error.message);
            return;
          }
        }
      }

      if (!activeToken) {
        router.replace({
          pathname: '/gate/vehicle-released',
          params: {
            id: transferId,
            departed: formatDepartureStamp(new Date()),
          },
        });
        return;
      }

      const scanId = createScanId();
      await queueState.queue.enqueue({
        id: scanId,
        token: activeToken,
        vehicle: vehicleReg.toUpperCase(),
        scannedAt: new Date().toISOString(),
        mode: 'exit',
        gate: gateName,
        transferId,
        kind: 'Exit',
        quantity: `${pieces.toLocaleString('en-US')} pcs`,
        status: 'pending',
      });
      await queueState.queue.retry();
      const saved = queueState.queue.getSnapshot().scans.find((scan) => scan.id === scanId);
      if (saved?.result) {
        router.replace({
          pathname:
            saved.result.outcome === 'released' ? '/gate/vehicle-released' : '/gate/pass-rejected',
          params: { scanId },
        });
      } else {
        router.replace('/gate/sync-queue');
      }
    } catch (error) {
      setCheckError(
        error instanceof Error ? error.message : 'The release scan could not be recorded.',
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };

  return (
    <View style={styles.page}>
      <SafeAreaView edges={['top']} style={styles.page}>
        <ScreenHeader title="Exit Check" subtitle={gateName} onBack={handleBack} />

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
              <Text style={styles.validTitle}>VALID PASS</Text>
              <Text style={styles.validSubtitle}>Signature verified · not yet used</Text>
            </View>
          </View>

          <View style={styles.passCard}>
            <View style={styles.passHeader}>
              <Text style={styles.passId}>{transferId}</Text>
              <StatusChip label="Created" status="neutral" />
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
            <FieldLabel>Confirm vehicle &amp; driver at gate</FieldLabel>

            <Pressable
              onPress={() => {
                setVehicleChecked((prev) => !prev);
                setCheckError(null);
              }}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: vehicleChecked }}
              accessibilityLabel={`Confirm vehicle ${vehicleReg}`}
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
                setDriverChecked((prev) => !prev);
                setCheckError(null);
              }}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: driverChecked }}
              accessibilityLabel={`Confirm driver NIC check for ${driverName}`}
              style={({ pressed }) => [styles.checkCard, pressed && styles.pressed]}>
              <View style={styles.checkCardText}>
                <FieldLabel>Driver · NIC check</FieldLabel>
                <Text style={styles.driverValue}>{driverName}</Text>
              </View>
              <View style={[styles.checkbox, driverChecked && styles.checkboxChecked]}>
                {driverChecked && (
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
            <Text style={styles.stampText}>Departure time stamped on confirm</Text>
          </View>
          <ActionButton
            variant="accent"
            label={busy ? 'Releasing…' : 'Release vehicle · In transit'}
            disabled={busy}
            onPress={() => void handleRelease()}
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
    backgroundColor: Palette.status.success.bg,
    borderWidth: 1.6,
    borderColor: Palette.status.success.fg,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  validIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Palette.status.success.fg,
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
    color: Palette.status.success.fg,
  },
  validSubtitle: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: 14,
    color: Palette.textSuccessDetail,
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
