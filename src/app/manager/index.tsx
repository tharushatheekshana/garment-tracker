import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ShipmentRowCard } from '@/components/shipment-row-card';
import { StatusChip } from '@/components/status-chip';
import { TabBar, type TabName } from '@/components/tab-bar';
import { FontFamily, Palette } from '@/constants/theme';
import {
  MANAGER_KPI_ROW_1,
  MANAGER_KPI_ROW_2,
  NEEDS_ATTENTION,
} from '@/data/manager-data';

export default function ManagerHomeScreen() {
  const handleTabPress = (tab: TabName) => {
    if (tab === 'Alerts') {
      router.replace('/manager/alerts');
    } else if (tab === 'Shipments') {
      router.push('/manager/shipment-detail');
    } else if (tab === 'Profile') {
      router.push({ pathname: '/profile', params: { role: 'manager' } });
    }
  };

  return (
    <View style={styles.page}>
      <SafeAreaView edges={['top']} style={styles.page}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.greeting}>
            <View style={styles.greetingText}>
              <Text style={styles.eyebrow} numberOfLines={1}>
                Logistics Manager · All branches
              </Text>
              <Text style={styles.heading} numberOfLines={1}>
                Good morning, Dilani
              </Text>
            </View>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>DP</Text>
            </View>
          </View>

          <View style={styles.chips}>
            <StatusChip label="Live" status="success" dot />
            <Pressable
              onPress={() => router.replace('/')}
              accessibilityRole="button"
              accessibilityLabel="Switch to Dispatch view">
              <StatusChip label="4 branches" status="neutral" />
            </Pressable>
          </View>

          <View style={styles.body}>
            <View style={styles.kpiRow}>
              {MANAGER_KPI_ROW_1.map((card) => (
                <Pressable
                  key={card.label}
                  onPress={() => router.push(card.route)}
                  accessibilityRole="button"
                  accessibilityLabel={`${card.label}: ${card.value}, ${card.subtext}`}
                  style={({ pressed }) => [styles.kpiCard, pressed && styles.pressed]}>
                  <Text style={styles.eyebrow} numberOfLines={1}>
                    {card.label}
                  </Text>
                  <Text style={styles.kpiValue} numberOfLines={1}>
                    {card.value}
                  </Text>
                  <Text style={styles.kpiSubtext} numberOfLines={1}>
                    {card.subtext}
                  </Text>
                </Pressable>
              ))}
            </View>

            <View style={styles.kpiRow}>
              {MANAGER_KPI_ROW_2.map((card) => (
                <Pressable
                  key={card.label}
                  onPress={() => router.push(card.route)}
                  accessibilityRole="button"
                  accessibilityLabel={`${card.label}: ${card.value}, ${card.subtext}`}
                  style={({ pressed }) => [
                    styles.kpiCard,
                    card.danger && styles.kpiCardDanger,
                    pressed && styles.pressed,
                  ]}>
                  <Text
                    style={[styles.eyebrow, card.danger && styles.dangerText]}
                    numberOfLines={1}>
                    {card.label}
                  </Text>
                  <Text
                    style={[styles.kpiValue, card.danger && styles.dangerText]}
                    numberOfLines={1}>
                    {card.value}
                  </Text>
                  <Text
                    style={[styles.kpiSubtext, card.danger && styles.dangerText]}
                    numberOfLines={1}>
                    {card.subtext}
                  </Text>
                </Pressable>
              ))}
            </View>

            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Needs attention</Text>
              <Pressable
                onPress={() => router.push('/manager/alerts')}
                accessibilityRole="link"
                hitSlop={8}>
                <Text style={styles.seeAll}>See all</Text>
              </Pressable>
            </View>

            {NEEDS_ATTENTION.map((item) => (
              <ShipmentRowCard
                key={item.id}
                id={item.id}
                subtitle={item.subtitle}
                status={item.status}
                statusLabel={item.statusLabel}
                statusDot={item.statusDot}
                onPress={() =>
                  router.push({
                    pathname:
                      item.target === 'investigate'
                        ? '/manager/investigate'
                        : '/manager/shipment-detail',
                    params: { id: item.id },
                  })
                }
              />
            ))}
          </View>
        </ScrollView>
      </SafeAreaView>
      <TabBar role="manager" active="Home" onTabPress={handleTabPress} />
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: Palette.bgPage,
  },
  content: {
    gap: 14,
    paddingTop: 6,
    paddingBottom: 16,
  },
  greeting: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
  },
  greetingText: {
    flex: 1,
    gap: 2,
  },
  eyebrow: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    letterSpacing: 0.9,
    textTransform: 'uppercase',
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
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontFamily: FontFamily.body,
    fontSize: 14,
    color: Palette.textAccent,
  },
  chips: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
  },
  body: {
    gap: 12,
    paddingHorizontal: 20,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 10,
  },
  kpiCard: {
    flex: 1,
    gap: 2,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: Palette.bgSurface,
    borderWidth: 1.5,
    borderColor: Palette.borderDefault,
    borderRadius: 14,
  },
  kpiCardDanger: {
    backgroundColor: Palette.status.danger.bg,
    borderColor: Palette.status.danger.fg,
  },
  pressed: {
    opacity: 0.85,
  },
  kpiValue: {
    fontFamily: FontFamily.display,
    fontSize: 28,
    letterSpacing: 0.3,
    color: Palette.textPrimary,
  },
  kpiSubtext: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: 13,
    color: Palette.textMuted,
  },
  dangerText: {
    color: Palette.status.danger.fg,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontFamily: FontFamily.display,
    fontSize: 19,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: Palette.textPrimary,
  },
  seeAll: {
    fontFamily: FontFamily.body,
    fontSize: 13,
    textDecorationLine: 'underline',
    color: Palette.textPrimary,
  },
});
