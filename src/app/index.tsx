import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ShipmentRowCard } from '@/components/shipment-row-card';
import { StatusChip } from '@/components/status-chip';
import { type AppPalette, FontFamily } from '@/constants/theme';
import { useThemedStyles } from '@/contexts/theme-context';
import { DISPATCH_TRANSFERS } from '@/data/dispatch-transfers';
import { useAccountPreferences } from '@/hooks/use-account-preferences';

// shortcut: static sample data from the Figma mock; replace with the dispatch API.
const STATS = [
  { label: 'Created', value: 6 },
  { label: 'At the gate', value: 2 },
  { label: 'Flagged', value: 1, danger: true },
];

const TODAY_DISPATCHES = DISPATCH_TRANSFERS.slice(0, 3);

export default function DispatchHomeScreen() {
  const styles = useThemedStyles(createStyles);
  const { profile, serverProfile, branchShortName, refreshProfile } =
    useAccountPreferences('dispatch');

  useFocusEffect(
    useCallback(() => {
      void refreshProfile();
    }, [refreshProfile]),
  );

  const firstName = profile.fullName.split(' ')[0] || 'Sachini';
  const plantContext = serverProfile?.user.branchName
    ? `Dispatch · ${serverProfile.user.branchName.replace(' – ', ' ')}`
    : `Dispatch · Sewing Plant ${branchShortName}`;

  return (
    <View style={styles.page}>
      <SafeAreaView edges={['top']} style={styles.page}>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.greeting}>
            <View style={styles.greetingText}>
              <Text style={styles.label}>
                {plantContext}
              </Text>
              <Text style={styles.heading} numberOfLines={1}>
                Good morning, {firstName}
              </Text>
            </View>
            <Pressable
              onPress={() => router.replace('/profile')}
              accessibilityRole="button"
              accessibilityLabel={`Open ${profile.fullName} profile`}
              style={({ pressed }) => [styles.avatar, pressed && { opacity: 0.85 }]}>
              <Text style={styles.avatarText}>{profile.initials}</Text>
            </Pressable>
          </View>

          <View style={styles.chips}>
            <Pressable
              onPress={() => router.push('/dispatch/offline-queue')}
              accessibilityRole="button"
              accessibilityLabel="Open offline dispatch queue">
              <StatusChip label="Online" status="success" dot />
            </Pressable>
            <Pressable
              onPress={() => router.replace('/gate')}
              accessibilityRole="button"
              accessibilityLabel="Switch to Gate Security Officer view">
              <StatusChip label="Role: Dispatch" status="neutral" />
            </Pressable>
          </View>

          <View style={styles.body}>
            <Pressable
              onPress={() => router.push('/dispatch/new-dispatch')}
              style={({ pressed }) => [styles.cta, pressed && { opacity: 0.85 }]}
              accessibilityRole="button">
              <View style={styles.ctaIconBox}>
                <Image source={require('@/assets/images/dispatch/scan.svg')} style={styles.ctaIcon} />
              </View>
              <View style={styles.ctaText}>
                <Text style={styles.ctaTitle}>NEW DISPATCH</Text>
                <Text style={styles.ctaSubtitle}>Create consignment & Master QR pass</Text>
              </View>
            </Pressable>

            <View style={styles.stats}>
              {STATS.map(({ label, value, danger }) => (
                <View key={label} style={[styles.stat, danger && styles.statDanger]}>
                  <Text style={[styles.statLabel, danger && styles.dangerText]}>
                    {label}
                  </Text>
                  <Text style={[styles.statValue, danger && styles.dangerText]}>{value}</Text>
                </View>
              ))}
            </View>

            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Today&apos;s dispatches</Text>
              <Pressable
                onPress={() => router.replace('/dispatch/my-dispatches')}
                accessibilityRole="link"
                hitSlop={8}>
                <Text style={styles.seeAll}>See all</Text>
              </Pressable>
            </View>

            {TODAY_DISPATCHES.map((d) => (
              <ShipmentRowCard
                key={d.id}
                id={d.id}
                subtitle={d.homeSubtitle}
                status={d.status}
                statusLabel={d.statusLabel}
                onPress={() =>
                  router.push({ pathname: '/dispatch/detail', params: { id: d.id } })
                }
              />
            ))}
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const createStyles = (Palette: AppPalette) => ({
  page: { flex: 1, backgroundColor: Palette.bgPage },
  content: { gap: 14, paddingTop: 6, paddingBottom: 36 },
  greeting: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12, paddingHorizontal: 20 },
  greetingText: { flex: 1, gap: 2 },
  label: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    letterSpacing: 0.9,
    textTransform: 'uppercase' as const,
    color: Palette.textMuted,
  },
  heading: { fontFamily: FontFamily.display, fontSize: 24, letterSpacing: 0.3, color: Palette.textPrimary },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Palette.bgInverse,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  avatarText: { fontFamily: FontFamily.body, fontSize: 14, color: Palette.textAccent },
  chips: { flexDirection: 'row' as const, gap: 8, paddingHorizontal: 20 },
  body: { gap: 14, paddingHorizontal: 20 },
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
  ctaIconBox: {
    width: 64,
    height: 64,
    borderRadius: 16,
    backgroundColor: Palette.bgInverse,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  ctaIcon: { width: 34, height: 34 },
  ctaText: { flex: 1 },
  ctaTitle: { fontFamily: FontFamily.display, fontSize: 28, lineHeight: 32, color: Palette.textOnAccent },
  ctaSubtitle: { fontFamily: FontFamily.bodySemiBold, fontSize: 16, paddingTop: 4, color: Palette.textOnAccentMuted },
  stats: { flexDirection: 'row' as const, gap: 10 },
  stat: {
    flex: 1,
    gap: 2,
    paddingHorizontal: 10,
    paddingVertical: 10,
    backgroundColor: Palette.bgSurface,
    borderWidth: 1.5,
    borderColor: Palette.borderDefault,
    borderRadius: 14,
  },
  statLabel: {
    fontFamily: FontFamily.body,
    fontSize: 11,
    letterSpacing: 0.4,
    textTransform: 'uppercase' as const,
    color: Palette.textMuted,
  },
  statDanger: { backgroundColor: Palette.status.danger.bg, borderColor: Palette.status.danger.fg },
  dangerText: { color: Palette.status.danger.fg },
  statValue: { fontFamily: FontFamily.display, fontSize: 28, letterSpacing: 0.3, color: Palette.textPrimary },
  sectionHeader: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'space-between' as const },
  sectionTitle: {
    fontFamily: FontFamily.display,
    fontSize: 19,
    letterSpacing: 0.5,
    textTransform: 'uppercase' as const,
    color: Palette.textPrimary,
  },
  seeAll: { fontFamily: FontFamily.body, fontSize: 13, textDecorationLine: 'underline' as const, color: Palette.textPrimary },
});
