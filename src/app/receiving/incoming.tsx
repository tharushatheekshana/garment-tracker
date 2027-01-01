import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/action-button';
import { ShipmentRowCard } from '@/components/shipment-row-card';
import { StatusChip } from '@/components/status-chip';
import { type AppPalette, FontFamily } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/theme-context';
import {
  FEATURED_INCOMING_SHIPMENT,
  INCOMING_FILTER_PILLS,
  INCOMING_SHIPMENTS_LIST,
  INCOMING_SUMMARY_STATS,
  INCOMING_TOTAL_TODAY,
  type IncomingFilterId,
  type IncomingShipmentListItem,
  RECEIVING_OFFICER,
} from '@/data/receiving-transfers';
import { useReceivingShipments } from '@/hooks/use-receiving-shipments';
import type { ReceivingShipmentDto } from '@/types/receiving';

function mapLiveRow(item: ReceivingShipmentDto): IncomingShipmentListItem {
  const routeTarget: IncomingShipmentListItem['routeTarget'] =
    item.status === 'flagged'
      ? 'discrepancy'
      : item.status === 'received'
        ? 'receipt-confirmed'
        : 'piece-count';
  return {
    id: item.id,
    subtitle: item.subtitle,
    status: item.statusChipTone,
    statusLabel: item.statusChipLabel,
    statusDot: item.statusChipDot,
    countedPieces: item.receivedPieces ?? undefined,
    routeTarget,
    searchText: `${item.id} ${item.originBranchName} ${item.vehiclePlate}`.toLowerCase(),
    filterTags: ['all'],
  };
}

export default function IncomingShipmentsScreen() {
  const { isDark, palette, statusBarStyle } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [activeFilter, setActiveFilter] = useState<IncomingFilterId>('all');
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');

  const { data: liveData, refresh } = useReceivingShipments({ filter: activeFilter, query });
  const normalizedQuery = query.trim().toLowerCase();

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  const plantName = liveData ? liveData.branch.name.replace(' – ', ' ') : RECEIVING_OFFICER.plantName;
  const totalToday = liveData ? liveData.summary.totalToday : INCOMING_TOTAL_TODAY;

  const summaryStats = useMemo(() => {
    if (!liveData) return INCOMING_SUMMARY_STATS;
    return [
      { id: 'expected' as const, label: 'EXPECTED', value: liveData.summary.expected, tone: 'info' as const },
      { id: 'received' as const, label: 'RECEIVED', value: liveData.summary.received, tone: 'success' as const },
      { id: 'flagged' as const, label: 'FLAGGED', value: liveData.summary.flagged, tone: 'danger' as const },
    ];
  }, [liveData]);

  const filterPills = useMemo(() => {
    if (!liveData) return INCOMING_FILTER_PILLS;
    return [
      { id: 'all' as const, label: `All · ${liveData.filters.all}` },
      { id: 'arriving' as const, label: `Arriving · ${liveData.filters.arriving}` },
      { id: 'flagged' as const, label: `Flagged · ${liveData.filters.flagged}` },
    ];
  }, [liveData]);

  const featuredCard = useMemo(() => {
    if (liveData) {
      if (!liveData.featured) return null;
      return {
        id: liveData.featured.id,
        status: liveData.featured.statusChipTone,
        statusLabel: liveData.featured.statusChipLabel,
        routeLine: liveData.featured.featuredRouteLine,
        manifestLine: liveData.featured.featuredManifestLine,
      };
    }
    const matchesFilter = FEATURED_INCOMING_SHIPMENT.filterTags.includes(activeFilter);
    const matchesQuery =
      !normalizedQuery || FEATURED_INCOMING_SHIPMENT.searchText.includes(normalizedQuery);
    return matchesFilter && matchesQuery ? FEATURED_INCOMING_SHIPMENT : null;
  }, [liveData, activeFilter, normalizedQuery]);

  const visibleShipments = useMemo(() => {
    if (liveData) {
      const featuredId = liveData.featured?.id;
      return liveData.shipments
        .filter((item) => item.id !== featuredId)
        .map(mapLiveRow);
    }
    return INCOMING_SHIPMENTS_LIST.filter(
      (item) =>
        item.filterTags.includes(activeFilter) &&
        (!normalizedQuery || item.searchText.includes(normalizedQuery)),
    );
  }, [liveData, activeFilter, normalizedQuery]);

  const handleStatPress = (statId: 'expected' | 'received' | 'flagged') => {
    if (statId === 'flagged') {
      setActiveFilter((prev) => (prev === 'flagged' ? 'all' : 'flagged'));
      return;
    }
    if (statId === 'expected') {
      setActiveFilter((prev) => (prev === 'arriving' ? 'all' : 'arriving'));
      return;
    }
    setActiveFilter('all');
  };

  const handleOpenShipment = (item: IncomingShipmentListItem) => {
    if (item.routeTarget === 'discrepancy') {
      router.push({
        pathname: '/receiving/discrepancy',
        params: {
          id: item.id,
          ...(item.countedPieces !== undefined ? { counted: String(item.countedPieces) } : {}),
        },
      });
      return;
    }
    if (item.routeTarget === 'receipt-confirmed') {
      router.push({
        pathname: '/receiving/receipt-confirmed',
        params: {
          id: item.id,
          ...(item.countedPieces !== undefined ? { counted: String(item.countedPieces) } : {}),
        },
      });
      return;
    }
    router.push({
      pathname: '/receiving/piece-count',
      params: { id: item.id },
    });
  };

  return (
    <View style={styles.page}>
      <StatusBar style={statusBarStyle} />
      <SafeAreaView edges={['top']} style={styles.page}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.header}>
            <View style={styles.titleGroup}>
              <Text accessibilityRole="header" style={styles.title} numberOfLines={1}>
                Incoming
              </Text>
              <Text style={styles.subtitle} numberOfLines={1}>
                {plantName} · {totalToday} today
              </Text>
            </View>
            <Pressable
              onPress={() => {
                setSearchOpen((prev) => !prev);
                setQuery('');
              }}
              accessibilityRole="button"
              accessibilityLabel={searchOpen ? 'Close search' : 'Search incoming shipments'}
              accessibilityState={{ expanded: searchOpen }}
              style={({ pressed }) => [styles.searchButton, pressed && styles.pressed]}>
              <Image
                source={require('@/assets/images/receiving/search.svg')}
                style={styles.searchIcon}
                tintColor={isDark ? palette.textPrimary : undefined}
              />
            </Pressable>
          </View>

          {searchOpen ? (
            <View style={styles.searchRow}>
              <TextInput
                autoFocus
                value={query}
                onChangeText={setQuery}
                accessibilityLabel="Search by transfer ID, origin, or vehicle"
                placeholder="Transfer ID, plant, or vehicle"
                placeholderTextColor={palette.textMuted}
                selectionColor={palette.textPrimary}
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="search"
                style={[styles.searchInput, Platform.OS === 'web' && styles.webSearchInput]}
              />
              {query.length > 0 ? (
                <Pressable
                  onPress={() => setQuery('')}
                  accessibilityRole="button"
                  accessibilityLabel="Clear search"
                  style={styles.clearButton}>
                  <Text style={styles.clearText}>Clear</Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}

          <View style={styles.stats}>
            {summaryStats.map((stat) => {
              const tone = palette.status[stat.tone];
              return (
                <Pressable
                  key={stat.id}
                  onPress={() => handleStatPress(stat.id)}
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
                  <Text style={[styles.statValue, { color: tone.fg }]}>{stat.value}</Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.filters} accessibilityRole="tablist">
            {filterPills.map((pill) => {
              const isSelected = pill.id === activeFilter;
              return (
                <Pressable
                  key={pill.id}
                  onPress={() => setActiveFilter(pill.id)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: isSelected }}
                  style={({ pressed }) => [
                    styles.filterPill,
                    isSelected && styles.filterPillActive,
                    pressed && !isSelected && styles.pressed,
                  ]}>
                  <Text style={[styles.filterText, isSelected && styles.filterTextActive]}>
                    {pill.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.list}>
            {featuredCard ? (
              <View style={styles.featuredCard}>
                <View style={styles.featuredTop}>
                  <Text style={styles.featuredId}>{featuredCard.id}</Text>
                  <StatusChip
                    label={featuredCard.statusLabel}
                    status={featuredCard.status}
                    dot
                  />
                </View>

                <Text style={styles.featuredRoute}>{featuredCard.routeLine}</Text>

                <View style={styles.featuredDivider} />

                <View style={styles.featuredBottom}>
                  <Text style={styles.featuredManifest} numberOfLines={2}>
                    {featuredCard.manifestLine}
                  </Text>
                  <ActionButton
                    variant="accent"
                    size="medium"
                    label="Count now"
                    style={styles.countNowButton}
                    onPress={() =>
                      router.push({
                        pathname: '/receiving/piece-count',
                        params: { id: featuredCard.id },
                      })
                    }
                  />
                </View>
              </View>
            ) : null}

            {visibleShipments.map((item) => (
              <ShipmentRowCard
                key={item.id}
                id={item.id}
                subtitle={item.subtitle}
                status={item.status}
                statusLabel={item.statusLabel}
                statusDot={item.statusDot}
                onPress={() => handleOpenShipment(item)}
              />
            ))}

            {!featuredCard && visibleShipments.length === 0 ? (
              <View style={styles.emptyState} accessibilityLiveRegion="polite">
                <Text style={styles.emptyTitle}>No incoming shipments</Text>
                <Text style={styles.emptySubtitle}>
                  Try another transfer ID, plant name, or filter.
                </Text>
              </View>
            ) : null}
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
    paddingBottom: 36,
  },
  header: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 14,
  },
  titleGroup: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontFamily: FontFamily.display,
    fontSize: 28,
    letterSpacing: 0.3,
    color: Palette.textPrimary,
  },
  subtitle: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: 13,
    color: Palette.textMuted,
  },
  searchButton: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: Palette.bgSurface,
    borderWidth: 1.6,
    borderColor: Palette.borderStrong,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  searchIcon: {
    width: 20,
    height: 20,
  },
  searchRow: {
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
    borderWidth: 2,
    borderColor: Palette.borderInput,
    borderRadius: 12,
    paddingHorizontal: 14,
    fontFamily: FontFamily.bodySemiBold,
    fontSize: 16,
    color: Palette.textPrimary,
  },
  webSearchInput: {
    outlineWidth: 0,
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
  stats: {
    flexDirection: 'row' as const,
    gap: 8,
    paddingHorizontal: 20,
  },
  statCard: {
    flex: 1,
    minHeight: 70,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 2,
  },
  statLabel: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    letterSpacing: 0.9,
    textTransform: 'uppercase' as const,
  },
  statValue: {
    fontFamily: FontFamily.display,
    fontSize: 30,
    lineHeight: 34,
    letterSpacing: 0.3,
  },
  filters: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 8,
    paddingTop: 12,
    paddingHorizontal: 20,
  },
  filterPill: {
    backgroundColor: Palette.status.neutral.bg,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 9,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  filterPillActive: {
    backgroundColor: Palette.bgPrimaryButton,
  },
  filterText: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    letterSpacing: 0.6,
    textTransform: 'uppercase' as const,
    color: Palette.textSecondary,
  },
  filterTextActive: {
    color: Palette.textOnPrimaryButton,
  },
  list: {
    gap: 10,
    paddingTop: 12,
    paddingHorizontal: 20,
  },
  featuredCard: {
    backgroundColor: Palette.bgSurface,
    borderWidth: 1.6,
    borderColor: Palette.borderStrong,
    borderRadius: 14,
    padding: 16,
    gap: 10,
  },
  featuredTop: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: 12,
  },
  featuredId: {
    fontFamily: FontFamily.mono,
    fontSize: 17,
    color: Palette.textPrimary,
  },
  featuredRoute: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: 13,
    color: Palette.textSecondary,
  },
  featuredDivider: {
    height: 1.5,
    backgroundColor: Palette.borderSubtle,
  },
  featuredBottom: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: 10,
  },
  featuredManifest: {
    flex: 1,
    fontFamily: FontFamily.body,
    fontSize: 13,
    color: Palette.textPrimary,
  },
  countNowButton: {
    width: 120,
    boxShadow: 'none',
  },
  emptyState: {
    paddingVertical: 24,
    alignItems: 'center' as const,
    gap: 4,
  },
  emptyTitle: {
    fontFamily: FontFamily.display,
    fontSize: 22,
    color: Palette.textPrimary,
  },
  emptySubtitle: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: 14,
    color: Palette.textMuted,
    textAlign: 'center' as const,
  },
  pressed: {
    opacity: 0.85,
  },
});
