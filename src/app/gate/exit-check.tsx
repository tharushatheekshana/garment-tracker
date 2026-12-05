import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/action-button';
import { FieldLabel } from '@/components/form-field';
import { ScreenHeader } from '@/components/screen-header';
import { StatusChip } from '@/components/status-chip';
import { FontFamily, Palette } from '@/constants/theme';
import { findGateTransfer } from '@/data/gate-transfers';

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
  const { id } = useLocalSearchParams<{ id?: string }>();
  const transfer = findGateTransfer(id);

  // Initial state matches the Figma design: vehicle pre-verified, driver NIC check pending.
  const [vehicleChecked, setVehicleChecked] = useState(true);
  const [driverChecked, setDriverChecked] = useState(false);
  const [checkError, setCheckError] = useState<string | null>(null);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/gate');
    }
  };

  const handleRelease = () => {
    if (!vehicleChecked || !driverChecked) {
      setCheckError('Confirm both vehicle registration and driver NIC check before releasing.');
      return;
    }
    setCheckError(null);
    router.replace({
      pathname: '/gate/vehicle-released',
      params: {
        id: transfer.id,
        departed: formatDepartureStamp(new Date()),
      },
    });
  };

  return (
    <View style={styles.page}>
      <SafeAreaView edges={['top']} style={styles.page}>
        <ScreenHeader title="Exit Check" subtitle={transfer.gateName} onBack={handleBack} />

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.body}
          showsVerticalScrollIndicator={false}>
          <View style={styles.validBanner}>
            <View style={styles.validIconCircle}>
              <Image
                source={require('@/assets/images/gate/check-white.svg')}
                style={styles.validIcon}
              />
            </View>
            <View style={styles.validText}>
              <Text style={styles.validTitle}>VALID PASS</Text>
              <Text style={styles.validSubtitle}>Signature verified · not yet used</Text>
            </View>
          </View>

          <View style={styles.passCard}>
            <View style={styles.passHeader}>
              <Text style={styles.passId}>{transfer.id}</Text>
              <StatusChip label="Created" status="neutral" />
            </View>

            <View style={styles.divider} />

            <View style={styles.routeRow}>
              <Text style={styles.routePlace}>{transfer.originShort}</Text>
              <Image
                source={require('@/assets/images/gate/arrow-right.svg')}
                style={styles.routeArrow}
              />
              <Text style={styles.routePlace}>{transfer.destinationShort}</Text>
            </View>

            <View style={styles.divider} />

            <View style={styles.metricsRow}>
              <View style={styles.metricCol}>
                <FieldLabel>Declared pieces</FieldLabel>
                <Text style={styles.metricValue}>{transfer.pieces.toLocaleString('en-US')}</Text>
              </View>
              <View style={styles.metricCol}>
                <FieldLabel>Bundles</FieldLabel>
                <Text style={styles.metricValue}>{transfer.bundles}</Text>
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
              accessibilityLabel={`Confirm vehicle ${transfer.vehicleReg}`}
              style={({ pressed }) => [styles.checkCard, pressed && styles.pressed]}>
              <View style={styles.checkCardText}>
                <FieldLabel>Vehicle</FieldLabel>
                <Text style={styles.vehicleValue}>{transfer.vehicleReg}</Text>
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
              accessibilityLabel={`Confirm driver NIC check for ${transfer.driverName}`}
              style={({ pressed }) => [styles.checkCard, pressed && styles.pressed]}>
              <View style={styles.checkCardText}>
                <FieldLabel>Driver · NIC check</FieldLabel>
                <Text style={styles.driverValue}>{transfer.driverName}</Text>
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
            <Image source={require('@/assets/images/gate/clock.svg')} style={styles.clockIcon} />
            <Text style={styles.stampText}>Departure time stamped on confirm</Text>
          </View>
          <ActionButton
            variant="accent"
            label="Release vehicle · In transit"
            onPress={handleRelease}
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
  body: {
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  validBanner: {
    flexDirection: 'row',
    alignItems: 'center',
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
    alignItems: 'center',
    justifyContent: 'center',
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
    flexDirection: 'row',
    alignItems: 'center',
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
    flexDirection: 'row',
    gap: 12,
  },
  metricCol: {
    flex: 1,
  },
  metricValue: {
    fontFamily: FontFamily.display,
    fontSize: 36,
    lineHeight: 36,
    color: Palette.textPrimary,
  },
  checklistSection: {
    marginTop: 12,
    gap: 8,
  },
  checkCard: {
    flexDirection: 'row',
    alignItems: 'center',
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
    alignItems: 'center',
    justifyContent: 'center',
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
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
