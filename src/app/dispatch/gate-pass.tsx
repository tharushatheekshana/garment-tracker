import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/action-button';
import { StatusChip } from '@/components/status-chip';
import { type AppPalette, FontFamily } from '@/constants/theme';
import { useThemedStyles } from '@/contexts/theme-context';
import { findDispatchTransfer } from '@/data/dispatch-transfers';
import { dispatchApi } from '@/services/dispatch-api';
import type { PassDetailResponse } from '@/types/dispatch';

export default function MasterQrGatePassScreen() {
  const { bottom } = useSafeAreaInsets();
  const styles = useThemedStyles(createStyles);
  const params = useLocalSearchParams<{
    id?: string;
    destination?: string;
    style?: string;
    colour?: string;
    pieces?: string;
    bundles?: string;
    vehicle?: string;
    driver?: string;
  }>();

  const base = findDispatchTransfer(params.id);
  const [livePass, setLivePass] = useState<PassDetailResponse | null>(null);

  useEffect(() => {
    let active = true;
    dispatchApi
      .getPass(base.id)
      .then((res) => {
        if (active) setLivePass(res);
      })
      .catch(() => {
        // Keep local fallback when offline.
      });
    return () => {
      active = false;
    };
  }, [base.id]);

  const live = livePass?.dispatch;
  const destination =
    (Array.isArray(params.destination) ? params.destination[0] : params.destination) ||
    live?.destinationShort ||
    base.destinationShort;
  const styleNo =
    (Array.isArray(params.style) ? params.style[0] : params.style) || live?.styleNo || base.styleNo;
  const colour =
    (Array.isArray(params.colour) ? params.colour[0] : params.colour) || live?.colour || base.colour;
  const pieces =
    Number(Array.isArray(params.pieces) ? params.pieces[0] : params.pieces) ||
    live?.pieces ||
    base.pieces;
  const bundles =
    Number(Array.isArray(params.bundles) ? params.bundles[0] : params.bundles) ||
    live?.bundles ||
    base.bundles;
  const vehicle =
    (Array.isArray(params.vehicle) ? params.vehicle[0] : params.vehicle) ||
    live?.vehicleReg ||
    base.vehicleReg;
  const driver =
    (Array.isArray(params.driver) ? params.driver[0] : params.driver) ||
    live?.driverName ||
    base.driverName;
  const signedHash = livePass?.signedHash || base.signedHash;

  const handleClose = () => {
    router.replace('/');
  };

  return (
    <View style={styles.page}>
      <SafeAreaView edges={['top']} style={styles.page}>
        <View style={styles.header}>
          <Pressable
            onPress={handleClose}
            accessibilityRole="button"
            accessibilityLabel="Close gate pass"
            style={({ pressed }) => [styles.closeButton, pressed && styles.pressed]}>
            <Text style={styles.closeGlyph}>✕</Text>
          </Pressable>
          <View style={styles.headerText}>
            <Text style={styles.heading} numberOfLines={1}>
              Gate Pass Ready
            </Text>
            <Text style={styles.subheading} numberOfLines={1}>
              Step 2 of 2 · Print &amp; attach to vehicle
            </Text>
          </View>
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.body}
          showsVerticalScrollIndicator={false}>
          <View style={styles.passCard}>
            <View style={styles.passBanner}>
              <Text style={styles.passBannerTitle}>MASTER TRANSFER PASS</Text>
              <StatusChip label="Created" status="neutral" />
            </View>

            <View style={styles.qrBlock}>
              <View style={styles.qrBacking}>
                <Image
                  source={require('@/assets/images/dispatch/qr-sample.svg')}
                  style={styles.qrImage}
                  contentFit="contain"
                />
              </View>
              <Text style={styles.passId}>{base.id}</Text>
              <View style={styles.signedRow}>
                <View style={styles.signedDot} />
                <Text style={styles.signedText}>Signed · {signedHash}</Text>
              </View>
            </View>

            <View style={styles.divider} />

            <View style={styles.metaGrid}>
              <View style={styles.metaRow}>
                <MetaCell label="From" value={base.origin} />
                <MetaCell label="To" value={destination} />
              </View>
              <View style={styles.metaRow}>
                <MetaCell
                  label="Pieces"
                  value={`${pieces.toLocaleString('en-US')} · ${bundles} bundles`}
                />
                <MetaCell label="Style" value={`${styleNo} ${colour}`} />
              </View>
              <View style={styles.metaRow}>
                <MetaCell label="Vehicle" value={vehicle} mono />
                <MetaCell label="Driver" value={driver} />
              </View>
            </View>
          </View>
        </ScrollView>

        <View style={[styles.footer, { paddingBottom: Math.max(bottom, 24) }]}>
          <ActionButton
            variant="primary"
            label="Print thermal pass"
            onPress={() =>
              router.push({ pathname: '/dispatch/print-pass', params: { id: base.id } })
            }
          />
          <ActionButton
            variant="outline"
            label="Share digital pass"
            onPress={() =>
              router.push({ pathname: '/dispatch/share-pass', params: { id: base.id } })
            }
          />
        </View>
      </SafeAreaView>
    </View>
  );
}

function MetaCell({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.metaCell}>
      <Text style={styles.metaLabel}>{label}</Text>
      <Text style={[styles.metaValue, mono && styles.metaMono]} numberOfLines={2}>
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
  header: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 14,
  },
  closeButton: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: Palette.bgSurface,
    borderWidth: 1.6,
    borderColor: Palette.borderStrong,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  closeGlyph: {
    fontFamily: FontFamily.body,
    fontSize: 18,
    color: Palette.textPrimary,
  },
  pressed: {
    opacity: 0.8,
  },
  headerText: {
    flex: 1,
  },
  heading: {
    fontFamily: FontFamily.display,
    fontSize: 24,
    lineHeight: 28.8,
    letterSpacing: 0.3,
    color: Palette.textPrimary,
  },
  subheading: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: 13,
    color: Palette.textMuted,
  },
  scroll: {
    flex: 1,
  },
  body: {
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  passCard: {
    backgroundColor: Palette.bgSurface,
    borderWidth: 1.8,
    borderColor: Palette.borderStrong,
    borderRadius: 18,
    overflow: 'hidden' as const,
  },
  passBanner: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    backgroundColor: Palette.bgInverse,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  passBannerTitle: {
    fontFamily: FontFamily.display,
    fontSize: 16,
    letterSpacing: 0.8,
    color: Palette.textOnInverse,
  },
  qrBlock: {
    alignItems: 'center' as const,
    paddingTop: 20,
    paddingBottom: 16,
    paddingHorizontal: 16,
    gap: 8,
  },
  qrBacking: {
    backgroundColor: '#ffffff',
    padding: 10,
    borderRadius: 12,
  },
  qrImage: {
    width: 176,
    height: 176,
  },
  passId: {
    fontFamily: FontFamily.mono,
    fontSize: 18,
    color: Palette.textPrimary,
  },
  signedRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
  },
  signedDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Palette.status.success.fg,
  },
  signedText: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: 12,
    color: Palette.status.success.fg,
  },
  divider: {
    height: 1,
    backgroundColor: Palette.borderSubtle,
    marginHorizontal: 16,
  },
  metaGrid: {
    padding: 16,
    gap: 12,
  },
  metaRow: {
    flexDirection: 'row' as const,
    gap: 14,
  },
  metaCell: {
    flex: 1,
    gap: 2,
  },
  metaLabel: {
    fontFamily: FontFamily.body,
    fontSize: 11,
    letterSpacing: 0.8,
    textTransform: 'uppercase' as const,
    color: Palette.textMuted,
  },
  metaValue: {
    fontFamily: FontFamily.body,
    fontSize: 14,
    color: Palette.textPrimary,
  },
  metaMono: {
    fontFamily: FontFamily.mono,
  },
  footer: {
    paddingTop: 12,
    paddingHorizontal: 20,
    gap: 10,
  },
});
