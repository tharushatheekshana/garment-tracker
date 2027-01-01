import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/action-button';
import { ScreenHeader } from '@/components/screen-header';
import { StatusChip } from '@/components/status-chip';
import { type AppPalette, FontFamily } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/theme-context';
import { findDispatchTransfer } from '@/data/dispatch-transfers';

const SIZES = ['XS', 'S', 'M', 'L', 'XL'] as const;

export default function DispatchDetailScreen() {
  const { bottom } = useSafeAreaInsets();
  const { isDark, palette } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { id } = useLocalSearchParams<{ id?: string }>();
  const transfer = findDispatchTransfer(id ?? 'TRF-2610-0421');

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/dispatch/my-dispatches');
    }
  };

  return (
    <View style={styles.page}>
      <SafeAreaView edges={['top']} style={styles.page}>
        <ScreenHeader
          title="Dispatch Detail"
          subtitle={transfer.createdAt}
          subtitleWeight="regular"
          onBack={handleBack}
        />

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.body}
          showsVerticalScrollIndicator={false}>
          <View style={styles.card}>
            <View style={styles.idRow}>
              <Text style={styles.transferId}>{transfer.id}</Text>
              <StatusChip label={transfer.statusLabel} status={transfer.status} />
            </View>
            <View style={styles.divider} />
            <View style={styles.routeRow}>
              <View style={styles.routeCol}>
                <Text style={styles.caption}>FROM</Text>
                <Text style={styles.routeName}>{transfer.origin}</Text>
              </View>
              <Image
                source={require('@/assets/images/dispatch/arrow-right.svg')}
                style={styles.routeArrow}
                tintColor={isDark ? palette.textMuted : undefined}
              />
              <View style={styles.routeCol}>
                <Text style={styles.caption}>TO</Text>
                <Text style={styles.routeName}>{transfer.destinationShort}</Text>
              </View>
            </View>
          </View>

          <View style={styles.card}>
            <View style={styles.specsRow}>
              <View style={styles.specCompact}>
                <Text style={styles.caption}>DECLARED PIECES</Text>
                <Text style={styles.specValue}>{transfer.pieces.toLocaleString('en-US')} pcs</Text>
              </View>
              <View style={styles.specCompact}>
                <Text style={styles.caption}>BUNDLES</Text>
                <Text style={styles.specValue}>{transfer.bundles}</Text>
              </View>
              <View style={styles.specFlex}>
                <Text style={styles.caption}>STYLE · COLOUR</Text>
                <Text style={styles.specValue} numberOfLines={1}>
                  {transfer.styleNo} · {transfer.colour}
                </Text>
              </View>
            </View>

            <View style={styles.sizeGrid}>
              {SIZES.map((sz) => (
                <View key={sz} style={styles.sizePill}>
                  <Text style={styles.sizeLabel}>{sz}</Text>
                  <Text style={styles.sizeCount}>{transfer.sizes[sz]}</Text>
                </View>
              ))}
            </View>
          </View>

          <View style={styles.detailsCard}>
            <DetailRow label="Vehicle reg." value={transfer.vehicleReg} mono />
            <DetailRow label="Driver" value={`${transfer.driverName} · ${transfer.driverPhone}`} />
            <DetailRow label="Gate status" value={transfer.gateStatus} />
            <DetailRow label="Thermal print" value={transfer.thermalPrintStatus} last />
          </View>
        </ScrollView>

        <View style={[styles.footer, { paddingBottom: Math.max(bottom, 24) }]}>
          <ActionButton
            variant="accent"
            label="View master QR pass"
            onPress={() =>
              router.push({ pathname: '/dispatch/gate-pass', params: { id: transfer.id } })
            }
          />
          <View style={styles.secondaryRow}>
            <ActionButton
              variant="outline"
              size="medium"
              label="Edit details"
              onPress={() => router.push('/dispatch/new-dispatch')}
              style={styles.halfButton}
            />
            <ActionButton
              variant="danger"
              size="medium"
              label="Void pass"
              onPress={() =>
                router.push({ pathname: '/dispatch/cancel-dispatch', params: { id: transfer.id } })
              }
              style={styles.halfButton}
            />
          </View>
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
    <View style={[styles.kvRow, !last && styles.kvRowBorder]}>
      <Text style={styles.kvLabel}>{label}</Text>
      <Text style={[styles.kvValue, mono && styles.kvMono]} numberOfLines={1}>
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
  card: {
    backgroundColor: Palette.bgSurface,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: 14,
    padding: 16,
    gap: 10,
  },
  idRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: 8,
  },
  transferId: {
    fontFamily: FontFamily.mono,
    fontSize: 16,
    color: Palette.textPrimary,
  },
  divider: {
    height: 1,
    backgroundColor: Palette.borderSubtle,
  },
  routeRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 10,
  },
  routeCol: {
    flex: 1,
    gap: 2,
  },
  routeArrow: {
    width: 18,
    height: 18,
  },
  caption: {
    fontFamily: FontFamily.body,
    fontSize: 11,
    letterSpacing: 0.7,
    textTransform: 'uppercase' as const,
    color: Palette.textMuted,
  },
  routeName: {
    fontFamily: FontFamily.body,
    fontSize: 14,
    color: Palette.textPrimary,
  },
  specsRow: {
    flexDirection: 'row' as const,
    gap: 18,
  },
  specCompact: {
    gap: 2,
  },
  specFlex: {
    flex: 1,
    gap: 2,
  },
  specValue: {
    fontFamily: FontFamily.body,
    fontSize: 14,
    color: Palette.textPrimary,
  },
  sizeGrid: {
    flexDirection: 'row' as const,
    gap: 6,
  },
  sizePill: {
    flex: 1,
    backgroundColor: Palette.bgSubtle,
    borderRadius: 8,
    paddingVertical: 7,
    alignItems: 'center' as const,
    gap: 1,
  },
  sizeLabel: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: 11,
    color: Palette.textMuted,
  },
  sizeCount: {
    fontFamily: FontFamily.body,
    fontSize: 13,
    color: Palette.textPrimary,
  },
  detailsCard: {
    backgroundColor: Palette.bgSurface,
    borderWidth: 1.5,
    borderColor: Palette.borderDefault,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 4,
  },
  kvRow: {
    height: 44,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: 12,
  },
  kvRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: Palette.borderSubtle,
  },
  kvLabel: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: 14,
    color: Palette.textMuted,
  },
  kvValue: {
    flex: 1,
    textAlign: 'right' as const,
    fontFamily: FontFamily.body,
    fontSize: 14,
    color: Palette.textPrimary,
  },
  kvMono: {
    fontFamily: FontFamily.mono,
  },
  footer: {
    paddingTop: 12,
    paddingHorizontal: 20,
    gap: 10,
  },
  secondaryRow: {
    flexDirection: 'row' as const,
    gap: 10,
  },
  halfButton: {
    flex: 1,
  },
});
