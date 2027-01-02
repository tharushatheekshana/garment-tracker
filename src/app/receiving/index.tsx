import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Notice } from '@/components/gate/screen';
import { ShipmentRowCard } from '@/components/shipment-row-card';
import { StatusChip } from '@/components/status-chip';
import { type AppPalette, FontFamily } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/theme-context';
import {
  INCOMING_TRANSFERS,
  RECEIVING_OFFICER,
  RECEIVING_STATS,
} from '@/data/receiving-transfers';
import { useAccountPreferences } from '@/hooks/use-account-preferences';
import { useGateQueue } from '@/hooks/use-gate-queue';
import { useReceivingShipments } from '@/hooks/use-receiving-shipments';

export default function ReceivingHomeScreen() {
  const { statusBarStyle } = useTheme();
  const styles = useThemedStyles(createStyles);
  const queueState = useGateQueue();
  const { profile, refreshProfile } = useAccountPreferences('receiving');
  const { data: liveReceiving, refresh } = useReceivingShipments();

  useFocusEffect(
    useCallback(() => {
      void refreshProfile();
      void refresh();
    }, [refresh, refreshProfile]),
  );

  const plantContext = liveReceiving
    ? liveReceiving.branch.name.replace(' – ', ' · ')
    : RECEIVING_OFFICER.plantContext;
  const greetingName = profile.fullName.split(' ')[0] || RECEIVING_OFFICER.greetingName;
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

  const stats = liveReceiving
    ? [
        { id: 'expected', label: 'Expected', value: liveReceiving.summary.expected, danger: false },
        { id: 'arrived', label: 'Arrived', value: liveReceiving.summary.arrived, danger: false },
        { id: 'flagged', label: 'Flagged', value: liveReceiving.summary.flagged, danger: true },
      ]
    : RECEIVING_STATS;

  const incomingRows = liveReceiving
    ? liveReceiving.shipments.slice(0, 3).map((item) => ({
        id: item.id,
        subtitle: item.subtitle,
        status: item.statusChipTone,
        statusLabel: item.statusChipLabel,
        statusDot: item.statusChipDot,
      }))
    : INCOMING_TRANSFERS;

  const handleScanArrival = () => {
    router.push({
      pathname: '/gate/scanner',
      params: { mode: 'entry', gate: RECEIVING_OFFICER.plantShort },
    });
  };

  return (
    <View style={styles.page}>
      <StatusBar style={statusBarStyle} />
      <SafeAreaView edges={['top']} style={styles.page}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.greeting}>
            <View style={styles.greetingText}>
              <Text style={styles.label}>
                {plantContext}
              </Text>
              <Text style={styles.heading} numberOfLines={1}>
                Good morning, {greetingName}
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
              accessibilityLabel="Open sync queue">
              <StatusChip label={statusLabel} status={statusTone} dot />
            </Pressable>
            <Pressable
              onPress={() => router.replace('/manager')}
              accessibilityRole="button"
              accessibilityLabel="Switch to Logistics Manager view">
              <StatusChip label={RECEIVING_OFFICER.roleLabel} status="neutral" />
            </Pressable>
          </View>

          <View style={styles.body}>
            <Pressable
              onPress={handleScanArrival}
              style={({ pressed }) => [styles.cta, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Scan arrival. Scan the Master QR on the vehicle.">
              <View style={styles.ctaIconBox}>
                <Image
                  source={require('@/assets/images/dispatch/scan.svg')}
                  style={styles.ctaIcon}
                />
              </View>
              <View style={styles.ctaText}>
                <Text style={styles.ctaTitle}>SCAN ARRIVAL</Text>
                <Text style={styles.ctaSubtitle}>Scan the Master QR on the vehicle</Text>
              </View>
            </Pressable>

            <View style={styles.stats}>
              {stats.map(({ id, label, value, danger }) => (
                <Pressable
                  key={id}
                  onPress={() =>
                    router.replace(danger ? '/manager/alerts' : '/receiving/incoming')
                  }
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
              <Text style={styles.sectionTitle}>Incoming now</Text>
              <Pressable
                onPress={() => router.replace('/receiving/incoming')}
                accessibilityRole="link"
                hitSlop={8}>
                <Text style={styles.seeAll}>See all</Text>
              </Pressable>
            </View>

            {incomingRows.length === 0 ? (
              <Notice>No incoming shipments waiting at this plant right now.</Notice>
            ) : (
              incomingRows.map((transfer) => (
                <ShipmentRowCard
                  key={transfer.id}
                  id={transfer.id}
                  subtitle={transfer.subtitle}
                  status={transfer.status}
                  statusLabel={transfer.statusLabel}
                  statusDot={transfer.statusDot}
                  onPress={() =>
                    router.push({
                      pathname: '/receiving/piece-count',
                      params: { id: transfer.id },
                    })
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
    gap: 14,
    paddingTop: 6,
    paddingBottom: 36,
  },
  greeting: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 12,
    paddingHorizontal: 20,
  },
  greetingText: {
    flex: 1,
    gap: 2,
  },
  label: {
    fontFamily: FontFamily.body,
    fontSize: 11.5,
    letterSpacing: 0.7,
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
    letterSpacing: 0.3,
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
    fontFamily: FontFamily.body,
    fontSize: 14,
    color: Palette.textAccent,
  },
  chips: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 8,
    paddingHorizontal: 20,
  },
  body: {
    gap: 14,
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
    opacity: 0.85,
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
  },
  stat: {
    flex: 1,
    gap: 2,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: Palette.bgSurface,
    borderWidth: 1.5,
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
    fontSize: 28,
    letterSpacing: 0.3,
    color: Palette.textPrimary,
  },
  sectionHeader: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
  },
  sectionTitle: {
    fontFamily: FontFamily.display,
    fontSize: 19,
    letterSpacing: 0.5,
    textTransform: 'uppercase' as const,
    color: Palette.textPrimary,
  },
  seeAll: {
    fontFamily: FontFamily.body,
    fontSize: 13,
    textDecorationLine: 'underline' as const,
    color: Palette.textPrimary,
  },
});
