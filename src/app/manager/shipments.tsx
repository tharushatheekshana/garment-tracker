import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { OptionPickerModal, type PickerOption } from '@/components/option-picker-modal';
import { ShipmentRowCard } from '@/components/shipment-row-card';
import { StatusChip } from '@/components/status-chip';
import { type AppPalette, FontFamily } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/theme-context';
import {
  BRANCH_FILTER_OPTIONS,
  MANAGER_SHIPMENT_STATS,
  MANAGER_SHIPMENTS_LIST,
  type ManagerShipmentFilter,
  type ManagerShipmentItem,
  OVERDUE_HIGHLIGHT_SHIPMENT,
} from '@/data/manager-data';

const FILTER_TABS: readonly { id: ManagerShipmentFilter; label: string }[] = [
  { id: 'all', label: 'All · 23' },
  { id: 'in-transit', label: 'In transit · 6' },
  { id: 'issues', label: 'Issues · 3' },
];

function normalizeSearch(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function matchesQuery(query: string, fields: readonly string[]): boolean {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return true;
  const compactQuery = normalizeSearch(trimmed);
  return fields.some((field) => {
    const lower = field.toLowerCase();
    return lower.includes(trimmed) || (compactQuery.length > 0 && normalizeSearch(lower).includes(compactQuery));
  });
}

export default function ManagerShipmentsScreen() {
  const { isDark, palette } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [filter, setFilter] = useState<ManagerShipmentFilter>('all');
  const [branch, setBranch] = useState<PickerOption>(BRANCH_FILTER_OPTIONS[0]);
  const [branchModalOpen, setBranchModalOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');

  const showOverdueCard =
    (filter === 'all' || filter === 'in-transit' || filter === 'issues') &&
    (branch.id === 'all' || OVERDUE_HIGHLIGHT_SHIPMENT.branch === branch.id) &&
    matchesQuery(query, [
      OVERDUE_HIGHLIGHT_SHIPMENT.id,
      OVERDUE_HIGHLIGHT_SHIPMENT.route,
      OVERDUE_HIGHLIGHT_SHIPMENT.vehicleReg,
      OVERDUE_HIGHLIGHT_SHIPMENT.statusLabel,
    ]);

  const visibleRows = MANAGER_SHIPMENTS_LIST.filter((item) => {
    if (filter === 'all' && !query.trim() && branch.id === 'all' && item.id === 'TRF-2610-0402') {
      return false;
    }
    const matchesBucket = filter === 'all' || item.bucket === filter;
    const matchesBranch = branch.id === 'all' || item.branch === branch.id;
    const matchesText = matchesQuery(query, [
      item.id,
      item.subtitle,
      item.vehicleReg,
      item.statusLabel,
    ]);
    return matchesBucket && matchesBranch && matchesText;
  });

  const isEmpty = !showOverdueCard && visibleRows.length === 0;

  const openShipment = (item: ManagerShipmentItem) => {
    router.push({
      pathname: item.target === 'investigate' ? '/manager/investigate' : '/manager/shipment-detail',
      params: { id: item.id },
    });
  };

  const resetFilters = () => {
    setFilter('all');
    setBranch(BRANCH_FILTER_OPTIONS[0]);
    setQuery('');
  };

  return (
    <View style={styles.page}>
      <SafeAreaView edges={['top']} style={styles.page}>
        <View style={styles.header}>
          <View style={styles.titleStack}>
            <Text accessibilityRole="header" style={styles.title}>
              Shipments
            </Text>
            <Text style={styles.subtitle} numberOfLines={1}>
              {branch.id === 'all' ? 'All 4 branches' : branch.label} · 23 active today
            </Text>
          </View>

          <Pressable
            onPress={() => {
              setSearchOpen((prev) => !prev);
              setQuery('');
            }}
            accessibilityRole="button"
            accessibilityLabel={searchOpen ? 'Close shipment search' : 'Search shipments'}
            accessibilityState={{ expanded: searchOpen }}
            style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
            <Image
              source={require('@/assets/images/gate/search.svg')}
              style={styles.headerIcon}
              tintColor={isDark ? palette.textPrimary : undefined}
            />
          </Pressable>

          <Pressable
            onPress={() => setBranchModalOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="Filter shipments by branch"
            style={({ pressed }) => [
              styles.iconButton,
              branch.id !== 'all' && styles.iconButtonActive,
              pressed && styles.pressed,
            ]}>
            <Image
              source={require('@/assets/images/manager/filter.svg')}
              style={styles.headerIcon}
              tintColor={isDark && branch.id === 'all' ? palette.textPrimary : undefined}
            />
          </Pressable>
        </View>

        {searchOpen && (
          <View style={styles.searchWrap}>
            <TextInput
              autoFocus
              value={query}
              onChangeText={setQuery}
              accessibilityLabel="Search shipments by transfer ID, route, or vehicle"
              placeholder="Search transfer ID, route, or vehicle"
              placeholderTextColor={palette.textMuted}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
              style={styles.searchInput}
            />
            {query.length > 0 && (
              <Pressable
                onPress={() => setQuery('')}
                accessibilityRole="button"
                accessibilityLabel="Clear search"
                hitSlop={8}
                style={({ pressed }) => [styles.clearButton, pressed && styles.pressed]}>
                <Text style={styles.clearText}>Clear</Text>
              </Pressable>
            )}
          </View>
        )}

        <View style={styles.statsRow}>
          {MANAGER_SHIPMENT_STATS.map((stat) => {
            const tone = palette.status[stat.status];
            return (
              <Pressable
                key={stat.label}
                onPress={() => setFilter(stat.filter)}
                accessibilityRole="button"
                accessibilityLabel={`${stat.label}: ${stat.value}`}
                style={({ pressed }) => [
                  styles.statCard,
                  { backgroundColor: tone.bg },
                  pressed && styles.pressed,
                ]}>
                <Text style={[styles.statLabel, { color: tone.fg }]} numberOfLines={1}>
                  {stat.label}
                </Text>
                <Text style={[styles.statValue, { color: tone.fg }]} numberOfLines={1}>
                  {stat.value}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.filtersRow} accessibilityRole="tablist">
          {FILTER_TABS.map((tab) => {
            const active = tab.id === filter;
            return (
              <Pressable
                key={tab.id}
                onPress={() => setFilter(tab.id)}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                style={({ pressed }) => [
                  styles.filterPill,
                  active && styles.filterPillActive,
                  pressed && styles.pressed,
                ]}>
                <Text style={[styles.filterPillText, active && styles.filterPillTextActive]}>
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          {showOverdueCard && (
            <Pressable
              onPress={() =>
                router.push({
                  pathname: '/manager/shipment-detail',
                  params: { id: OVERDUE_HIGHLIGHT_SHIPMENT.id },
                })
              }
              accessibilityRole="button"
              accessibilityLabel={`${OVERDUE_HIGHLIGHT_SHIPMENT.id} ${OVERDUE_HIGHLIGHT_SHIPMENT.statusLabel}`}
              style={({ pressed }) => [styles.overdueCard, pressed && styles.cardPressed]}>
              <View style={styles.overdueTop}>
                <Text style={styles.overdueId}>{OVERDUE_HIGHLIGHT_SHIPMENT.id}</Text>
                <StatusChip
                  label={OVERDUE_HIGHLIGHT_SHIPMENT.statusLabel}
                  status="warning"
                  dot
                />
              </View>

              <Text style={styles.overdueRoute} numberOfLines={2}>
                {OVERDUE_HIGHLIGHT_SHIPMENT.route}
              </Text>

              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    { width: `${OVERDUE_HIGHLIGHT_SHIPMENT.progressPercent}%` },
                  ]}
                />
              </View>

              <View style={styles.overdueTimes}>
                <Text style={styles.overdueLeft}>{OVERDUE_HIGHLIGHT_SHIPMENT.leftSummary}</Text>
                <Text style={styles.overdueEta}>{OVERDUE_HIGHLIGHT_SHIPMENT.etaSummary}</Text>
              </View>
            </Pressable>
          )}

          {visibleRows.map((item) => (
            <ShipmentRowCard
              key={item.id}
              id={item.id}
              subtitle={item.subtitle}
              status={item.status}
              statusLabel={item.statusLabel}
              statusDot={item.statusDot}
              onPress={() => openShipment(item)}
            />
          ))}

          {isEmpty && (
            <View accessibilityLiveRegion="polite" style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>No matching shipments</Text>
              <Text style={styles.emptySubtitle}>
                Try another status tab, branch filter, or transfer ID.
              </Text>
              <Pressable
                onPress={resetFilters}
                accessibilityRole="button"
                style={({ pressed }) => [styles.resetLinkWrap, pressed && styles.pressed]}>
                <Text style={styles.resetLink}>Reset filters</Text>
              </Pressable>
            </View>
          )}
        </ScrollView>
      </SafeAreaView>

      <OptionPickerModal
        visible={branchModalOpen}
        title="Filter by branch"
        options={BRANCH_FILTER_OPTIONS}
        selectedId={branch.id}
        onSelect={setBranch}
        onClose={() => setBranchModalOpen(false)}
      />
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
    gap: 8,
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 14,
  },
  titleStack: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontFamily: FontFamily.display,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: 0.3,
    color: Palette.textPrimary,
  },
  subtitle: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: 13,
    lineHeight: 16,
    color: Palette.textMuted,
  },
  iconButton: {
    width: 48,
    height: 48,
    borderRadius: 12,
    borderWidth: 1.6,
    borderColor: Palette.borderStrong,
    backgroundColor: Palette.bgSurface,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  iconButtonActive: {
    backgroundColor: Palette.bgAccent,
  },
  headerIcon: {
    width: 20,
    height: 20,
  },
  searchWrap: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 8,
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    height: 48,
    backgroundColor: Palette.bgSurface,
    borderWidth: 1.5,
    borderColor: Palette.borderInput,
    borderRadius: 12,
    paddingHorizontal: 14,
    fontFamily: FontFamily.bodyRegular,
    fontSize: 15,
    color: Palette.textPrimary,
  },
  clearButton: {
    minHeight: 48,
    justifyContent: 'center' as const,
    paddingHorizontal: 6,
  },
  clearText: {
    fontFamily: FontFamily.body,
    fontSize: 14,
    color: Palette.textPrimary,
  },
  statsRow: {
    flexDirection: 'row' as const,
    gap: 8,
    paddingHorizontal: 20,
  },
  statCard: {
    flex: 1,
    minHeight: 70,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    gap: 2,
  },
  statLabel: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    lineHeight: 14,
    letterSpacing: 0.9,
    textTransform: 'uppercase' as const,
  },
  statValue: {
    fontFamily: FontFamily.display,
    fontSize: 30,
    lineHeight: 34,
  },
  filtersRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 8,
    paddingTop: 12,
    paddingHorizontal: 20,
  },
  filterPill: {
    height: 32,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: Palette.bgSubtle,
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
  },
  filterPillActive: {
    backgroundColor: Palette.bgPrimaryButton,
  },
  filterPillText: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    letterSpacing: 0.6,
    textTransform: 'uppercase' as const,
    color: Palette.textSecondary,
  },
  filterPillTextActive: {
    color: Palette.textOnPrimaryButton,
  },
  scroll: {
    flex: 1,
  },
  list: {
    paddingTop: 12,
    paddingHorizontal: 20,
    paddingBottom: 24,
    gap: 10,
  },
  overdueCard: {
    backgroundColor: Palette.bgSurface,
    borderRadius: 14,
    borderTopWidth: 0.8,
    borderRightWidth: 0.8,
    borderBottomWidth: 0.8,
    borderLeftWidth: 5.6,
    borderColor: Palette.status.warning.fg,
    padding: 16,
    gap: 8,
  },
  overdueTop: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: 8,
  },
  overdueId: {
    fontFamily: FontFamily.mono,
    fontSize: 17,
    color: Palette.textPrimary,
  },
  overdueRoute: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: 14,
    lineHeight: 17,
    color: Palette.textSecondary,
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
    backgroundColor: Palette.status.warning.fg,
  },
  overdueTimes: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: 8,
  },
  overdueLeft: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: 13,
    color: Palette.textMuted,
  },
  overdueEta: {
    fontFamily: FontFamily.body,
    fontSize: 13,
    color: Palette.status.warning.fg,
  },
  emptyCard: {
    backgroundColor: Palette.bgSurface,
    borderWidth: 1.5,
    borderColor: Palette.borderDefault,
    borderRadius: 14,
    padding: 20,
    gap: 6,
  },
  emptyTitle: {
    fontFamily: FontFamily.body,
    fontSize: 15,
    color: Palette.textPrimary,
  },
  emptySubtitle: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: 13,
    color: Palette.textMuted,
  },
  resetLinkWrap: {
    paddingTop: 4,
    alignSelf: 'flex-start' as const,
  },
  resetLink: {
    fontFamily: FontFamily.body,
    fontSize: 13,
    textDecorationLine: 'underline' as const,
    color: Palette.textPrimary,
  },
  pressed: {
    opacity: 0.82,
  },
  cardPressed: {
    opacity: 0.92,
  },
});
