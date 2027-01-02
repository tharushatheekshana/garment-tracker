import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Notice } from '@/components/gate/screen';
import { ShipmentRowCard } from '@/components/shipment-row-card';
import { type ChipStatus, StatusChip } from '@/components/status-chip';
import { type AppPalette, FontFamily } from '@/constants/theme';
import { useThemedStyles } from '@/contexts/theme-context';
import { GATE_TRANSFERS } from '@/data/gate-transfers';
import { useAccountPreferences } from '@/hooks/use-account-preferences';
import { useGateQueue } from '@/hooks/use-gate-queue';
import { gateApi } from '@/services/gate-api';
import type { GateSummary, Shipment } from '@/types/gate';

const DEFAULT_GATE_COUNTS = { outToday: 14, inToday: 9, flagged: 1 } as const;

function chipForShipment(item: Shipment): { status: ChipStatus; label: string } {
  if (item.status === 'flagged') return { status: 'danger', label: 'Flagged' };
  if (item.status === 'received') return { status: 'success', label: 'Received' };
  if (item.status === 'arrived') return { status: 'success', label: 'Arrived' };
  if (item.status === 'awaiting-exit') return { status: 'neutral', label: 'Awaiting exit' };
  if (item.status === 'voided') return { status: 'danger', label: 'Voided' };
  return { status: 'info', label: 'In transit' };
}

export default function GateHomeScreen() {
  const styles = useThemedStyles(createStyles);
  const queueState = useGateQueue();
  const { profile, branchShortName, refreshProfile } = useAccountPreferences('gate');
  const [summary, setSummary] = useState<GateSummary | null>(null);
  const [liveShipments, setLiveShipments] = useState<Shipment[] | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void refreshProfile();
      gateApi
        .summary()
        .then((data) => {
          if (active) setSummary(data);
        })
        .catch(() => {});
      gateApi
        .shipments()
        .then((list) => {
          if (active) setLiveShipments(list.shipments);
        })
        .catch(() => {});
      return () => {
        active = false;
      };
    }, [refreshProfile]),
  );

  const firstName = profile.fullName.split(' ')[0] || 'Kasun';

  const gateStats = [
    {
      label: 'Out today',
      value: summary?.outToday ?? DEFAULT_GATE_COUNTS.outToday,
      danger: false,
      route: '/gate/shipments' as const,
    },
    {
      label: 'In today',
      value: summary?.inToday ?? DEFAULT_GATE_COUNTS.inToday,
      danger: false,
      route: '/gate/shipments' as const,
    },
    {
      label: 'Flagged',
      value: summary?.flagged ?? DEFAULT_GATE_COUNTS.flagged,
      danger: true,
      route: '/manager/alerts' as const,
    },
  ] as const;
  const isOffline = queueState.ready && !queueState.online;
  const waiting = queueState.scans.filter((scan) => scan.status === 'pending').length;
  const statusLabel = isOffline
    ? waiting > 0
      ? `Offline · ${waiting} queued`
      : 'Offline'
    : waiting > 0
      ? `Syncing · ${waiting}`
      : 'Online';
  const statusTone = isOffline || waiting > 0 ? 'warning' : 'success';

  return (
    <View style={styles.page}>
      <SafeAreaView edges={['top']} style={styles.page}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.greeting}>
            <View style={styles.greetingText}>
              <Text style={styles.eyebrow}>
                Main Gate · {branchShortName}
              </Text>
              <Text style={styles.heading} numberOfLines={1}>
                Good morning, {firstName}
              </Text>
            </View>
            <Pressable
              onPress={() => router.replace('/profile')}
              accessibilityRole="button"
              accessibilityLabel={`Open ${profile.fullName} profile`}
              style={({ pressed }) => [styles.avatar, pressed && styles.pressed]}>
              <Text style={styles.avatarText}>{profile.initials}</Text>
            </Pressable>
          </View>

          <View style={styles.chips}>
            <Pressable
              onPress={() => router.push('/gate/sync-queue')}
              accessibilityRole="button"
              accessibilityLabel="Open gate sync queue">
              <StatusChip label={statusLabel} status={statusTone} dot />
            </Pressable>
            <Pressable
              onPress={() => router.replace('/receiving')}
              accessibilityRole="button"
              accessibilityLabel="Switch to Receiving view">
              <StatusChip label="Role: Gate Security" status="neutral" />
            </Pressable>
          </View>

          {isOffline ? (
            <View style={styles.offlineNoticeWrap}>
              <Notice tone="warning">
                You can keep scanning offline. Vehicles must stay at the gate until their passes are
                verified.
              </Notice>
            </View>
          ) : null}

          <View style={styles.ctaWrap}>
            <Pressable
              onPress={() => router.push('/gate/scanner')}
              style={({ pressed }) => [styles.cta, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Scan gate pass">
              <View style={styles.ctaIconBox}>
                <Image source={require('@/assets/images/dispatch/scan.svg')} style={styles.ctaIcon} />
              </View>
              <View style={styles.ctaText}>
                <Text style={styles.ctaTitle}>SCAN GATE PASS</Text>
                <Text style={styles.ctaSubtitle}>Exit or entry · tap to open camera</Text>
              </View>
            </Pressable>
          </View>

          <View style={styles.stats}>
            {gateStats.map(({ label, value, danger, route }) => (
              <Pressable
                key={label}
                onPress={() => router.replace(route)}
                accessibilityRole="button"
                accessibilityLabel={`${label}: ${value}`}
                style={({ pressed }) => [
                  styles.stat,
                  danger && styles.statDanger,
                  pressed && styles.pressed,
                ]}>
                <Text style={[styles.statLabel, danger && styles.dangerText]}>
                  {label}
                </Text>
                <Text style={[styles.statValue, danger && styles.dangerText]}>{value}</Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>RECENT AT THIS GATE</Text>
            <Pressable
              onPress={() => router.replace('/gate/shipments')}
              accessibilityRole="link"
              hitSlop={8}>
              <Text style={styles.seeAll}>See all</Text>
            </Pressable>
          </View>

          <View style={styles.list}>
            {liveShipments !== null ? (
              liveShipments.length === 0 ? (
                <Notice>No recent gate transfers recorded yet.</Notice>
              ) : (
                liveShipments.slice(0, 4).map((item) => {
                  const chip = chipForShipment(item);
                  const targetPath =
                    item.status === 'in-transit'
                      ? '/gate/entry-check'
                      : item.status === 'awaiting-exit'
                        ? '/gate/exit-check'
                        : '/manager/shipment-detail';
                  return (
                    <ShipmentRowCard
                      key={item.id}
                      id={item.id}
                      subtitle={item.subtitle ?? `${item.from} → ${item.to} · ${item.vehicle}`}
                      status={chip.status}
                      statusLabel={chip.label}
                      onPress={() =>
                        router.push({
                          pathname: targetPath,
                          params: { id: item.id, vehicle: item.vehicle },
                        })
                      }
                    />
                  );
                })
              )
            ) : (
              GATE_TRANSFERS.map((transfer) => (
                <ShipmentRowCard
                  key={transfer.id}
                  id={transfer.id}
                  subtitle={transfer.homeSubtitle}
                  status={transfer.status}
                  statusLabel={transfer.statusLabel}
                  onPress={() =>
                    router.push({ pathname: '/gate/exit-check', params: { id: transfer.id } })
                  }
                />
              ))
            )}
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const createStyles = (Palette: AppPalette) => ({
  page: {
    flex: 1,
    backgroundColor: Palette.bgPage,
  },
  content: {
    paddingTop: 6,
    paddingBottom: 36,
  },
  greeting: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: 12,
    paddingHorizontal: 20,
  },
  greetingText: {
    flex: 1,
  },
  eyebrow: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    letterSpacing: 0.9,
    textTransform: 'uppercase' as const,
    color: Palette.textMuted,
  },
  statLabel: {
    fontFamily: FontFamily.body,
    fontSize: 11,
    letterSpacing: 0.4,
    textTransform: 'uppercase' as const,
    color: Palette.textMuted,
  },
  heading: {
    fontFamily: FontFamily.display,
    fontSize: 24,
    color: Palette.textPrimary,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Palette.bgInverse,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  avatarText: {
    fontFamily: FontFamily.display,
    fontSize: 18,
    color: Palette.textAccent,
  },
  chips: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 8,
    paddingTop: 12,
    paddingHorizontal: 20,
  },
  offlineNoticeWrap: {
    paddingTop: 12,
    paddingHorizontal: 20,
  },
  ctaWrap: {
    paddingTop: 18,
    paddingHorizontal: 20,
  },
  cta: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 16,
    padding: 20,
    backgroundColor: Palette.bgAccent,
    borderWidth: 2.4,
    borderColor: Palette.borderStrong,
    borderRadius: 20,
  },
  pressed: {
    opacity: 0.86,
  },
  ctaIconBox: {
    width: 64,
    height: 64,
    borderRadius: 16,
    backgroundColor: Palette.bgInverse,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  ctaIcon: {
    width: 34,
    height: 34,
  },
  ctaText: {
    flex: 1,
  },
  ctaTitle: {
    fontFamily: FontFamily.display,
    fontSize: 28,
    lineHeight: 32,
    color: Palette.textOnAccent,
  },
  ctaSubtitle: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: 16,
    paddingTop: 4,
    color: Palette.textOnAccentMuted,
  },
  stats: {
    flexDirection: 'row' as const,
    gap: 10,
    paddingTop: 16,
    paddingHorizontal: 20,
  },
  stat: {
    flex: 1,
    minHeight: 78,
    padding: 12,
    backgroundColor: Palette.bgSurface,
    borderWidth: 0.8,
    borderColor: Palette.borderDefault,
    borderRadius: 14,
  },
  statDanger: {
    backgroundColor: Palette.status.danger.bg,
    borderColor: Palette.status.danger.fg,
  },
  dangerText: {
    color: Palette.status.danger.fg,
  },
  statValue: {
    fontFamily: FontFamily.display,
    fontSize: 34,
    lineHeight: 40,
    paddingTop: 4,
    color: Palette.textPrimary,
  },
  sectionHeader: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    paddingTop: 20,
    paddingHorizontal: 20,
  },
  sectionTitle: {
    fontFamily: FontFamily.display,
    fontSize: 20,
    color: Palette.textPrimary,
  },
  seeAll: {
    fontFamily: FontFamily.body,
    fontSize: 14,
    textDecorationLine: 'underline' as const,
    color: Palette.textPrimary,
  },
  list: {
    gap: 10,
    paddingTop: 10,
    paddingHorizontal: 20,
  },
});
