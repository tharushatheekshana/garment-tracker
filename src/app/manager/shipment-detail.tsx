import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, Modal, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/action-button';
import { ScreenHeader } from '@/components/screen-header';
import { StatusChip } from '@/components/status-chip';
import { type AppPalette, FontFamily } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/theme-context';
import { findManagedShipment } from '@/data/manager-data';

export default function ShipmentDetailScreen() {
  const { bottom } = useSafeAreaInsets();
  const { isDark, palette } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { id } = useLocalSearchParams<{ id?: string }>();
  const shipment = findManagedShipment(id);
  const [callModalVisible, setCallModalVisible] = useState(false);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/manager');
    }
  };

  const handleCallDriver = async () => {
    if (Platform.OS !== 'web') {
      const tel = `tel:${shipment.driverPhone.replace(/\s+/g, '')}`;
      try {
        await Linking.openURL(tel);
        return;
      } catch {
        // Fall back to contact modal if tel cannot open.
      }
    }
    setCallModalVisible(true);
  };

  const progressColor =
    shipment.status === 'warning' ? palette.status.warning.fg : palette.status.info.fg;

  return (
    <View style={styles.page}>
      <SafeAreaView edges={['top']} style={styles.page}>
        <ScreenHeader title="Shipment" subtitle={shipment.id} subtitleMono onBack={handleBack} />

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.body}
          showsVerticalScrollIndicator={false}>
          <View style={styles.routeCard}>
            <View style={styles.routeTop}>
              <Text style={styles.routeTitle} numberOfLines={1}>
                {shipment.routeShort}
              </Text>
              <StatusChip label={shipment.statusLabel} status={shipment.status} dot />
            </View>

            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  {
                    width: `${Math.min(100, Math.max(0, shipment.progressPercent))}%`,
                    backgroundColor: progressColor,
                  },
                ]}
              />
            </View>

            <View style={styles.timesRow}>
              <Text style={styles.leftTime}>{shipment.leftTime}</Text>
              <Text style={[styles.etaText, { color: progressColor }]}>{shipment.etaSummary}</Text>
            </View>
          </View>

          <View style={styles.timelineCard}>
            {shipment.timeline.map((step, index) => {
              const isPending = step.state === 'pending-end';
              const isLast = index === shipment.timeline.length - 1;
              const dotStyle = isPending
                ? styles.timelineDotPending
                : {
                    backgroundColor:
                      step.state === 'info' ? palette.status.info.fg : palette.textPrimary,
                  };

              return (
                <View key={step.title} style={styles.timelineRow}>
                  <View style={styles.timelineRail}>
                    <View style={[styles.timelineDot, dotStyle]} />
                    {!isLast && <View style={styles.timelineLine} />}
                  </View>
                  <View style={styles.timelineText}>
                    <Text
                      style={[styles.timelineTitle, isPending && styles.timelineTitleMuted]}
                      numberOfLines={1}>
                      {step.title}
                    </Text>
                    <Text style={styles.timelineSubtitle} numberOfLines={1}>
                      {step.subtitle}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>

          <View style={styles.loadCard}>
            <LoadRow label="Style" value={shipment.style} />
            <LoadRow label="Bundles" value={String(shipment.bundles)} />
            <LoadRow label="Vehicle" value={shipment.vehicleReg} mono />
            <LoadRow label="Driver" value={shipment.driverName} last />
          </View>
        </ScrollView>

        <View style={[styles.footer, { paddingBottom: Math.max(bottom, 24) }]}>
          <ActionButton
            variant="outline"
            label="Call driver"
            leadingIcon={
              <Image
                source={require('@/assets/images/manager/person-button.svg')}
                style={styles.callIcon}
                tintColor={isDark ? palette.textPrimary : undefined}
              />
            }
            onPress={handleCallDriver}
          />
        </View>
      </SafeAreaView>

      <Modal
        visible={callModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setCallModalVisible(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setCallModalVisible(false)}>
          <Pressable style={styles.callCard} onPress={(e) => e.stopPropagation()}>
            <Text style={styles.callEyebrow}>Driver contact · {shipment.vehicleReg}</Text>
            <Text style={styles.callName}>{shipment.driverName}</Text>
            <Text style={styles.callPhone}>{shipment.driverPhone}</Text>
            <ActionButton
              size="medium"
              variant="primary"
              label="Close"
              onPress={() => setCallModalVisible(false)}
            />
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

function LoadRow({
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
    <View style={[styles.loadRow, !last && styles.loadRowBorder]}>
      <Text style={styles.loadLabel}>{label}</Text>
      <Text style={[styles.loadValue, mono && styles.loadValueMono]} numberOfLines={1}>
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
  routeCard: {
    backgroundColor: Palette.bgSurface,
    borderWidth: 1.5,
    borderColor: Palette.borderDefault,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  routeTop: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: 8,
  },
  routeTitle: {
    flex: 1,
    fontFamily: FontFamily.bodySemiBold,
    fontSize: 17,
    color: Palette.textPrimary,
  },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: Palette.bgSubtle,
    overflow: 'hidden' as const,
  },
  progressFill: {
    height: 6,
    borderRadius: 3,
  },
  timesRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
  },
  leftTime: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: 13,
    color: Palette.textMuted,
  },
  etaText: {
    fontFamily: FontFamily.body,
    fontSize: 13,
  },
  timelineCard: {
    backgroundColor: Palette.bgSurface,
    borderWidth: 1.5,
    borderColor: Palette.borderDefault,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  timelineRow: {
    flexDirection: 'row' as const,
    alignItems: 'flex-start' as const,
    gap: 12,
  },
  timelineRail: {
    alignItems: 'center' as const,
    paddingTop: 3,
  },
  timelineDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
  },
  timelineDotPending: {
    backgroundColor: Palette.bgSurface,
    borderWidth: 2,
    borderColor: Palette.borderDefault,
  },
  timelineLine: {
    width: 2,
    height: 34,
    backgroundColor: Palette.borderDefault,
  },
  timelineText: {
    flex: 1,
    gap: 1,
  },
  timelineTitle: {
    fontFamily: FontFamily.body,
    fontSize: 14,
    color: Palette.textPrimary,
  },
  timelineTitleMuted: {
    color: Palette.textMuted,
  },
  timelineSubtitle: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: 13,
    color: Palette.textMuted,
  },
  loadCard: {
    backgroundColor: Palette.bgSurface,
    borderWidth: 1.5,
    borderColor: Palette.borderDefault,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 4,
  },
  loadRow: {
    height: 44,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: 12,
  },
  loadRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: Palette.borderSubtle,
  },
  loadLabel: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: 14,
    color: Palette.textMuted,
  },
  loadValue: {
    fontFamily: FontFamily.body,
    fontSize: 14,
    color: Palette.textPrimary,
  },
  loadValueMono: {
    fontFamily: FontFamily.mono,
  },
  footer: {
    paddingTop: 12,
    paddingHorizontal: 20,
  },
  callIcon: {
    width: 20,
    height: 20,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: Palette.backdrop,
    justifyContent: 'center' as const,
    padding: 20,
  },
  callCard: {
    backgroundColor: Palette.bgPage,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: Palette.borderStrong,
    padding: 20,
    gap: 10,
  },
  callEyebrow: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    letterSpacing: 0.9,
    textTransform: 'uppercase' as const,
    color: Palette.textMuted,
  },
  callName: {
    fontFamily: FontFamily.display,
    fontSize: 26,
    color: Palette.textPrimary,
  },
  callPhone: {
    fontFamily: FontFamily.mono,
    fontSize: 16,
    color: Palette.textSecondary,
    paddingBottom: 6,
  },
});
