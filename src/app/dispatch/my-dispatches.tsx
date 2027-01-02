import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ShipmentRowCard } from '@/components/shipment-row-card';
import { type AppPalette, FontFamily } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/theme-context';
import { DISPATCH_TRANSFERS, type DispatchTransfer } from '@/data/dispatch-transfers';
import { dispatchApi } from '@/services/dispatch-api';

type FilterKey = 'all' | 'at_gate' | 'flagged';

const FILTERS: readonly { key: FilterKey; label: string }[] = [
  { key: 'all', label: 'All · 42' },
  { key: 'at_gate', label: 'At gate · 2' },
  { key: 'flagged', label: 'Flagged · 2' },
];

export default function MyDispatchesScreen() {
  const { palette } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [filter, setFilter] = useState<FilterKey>('all');
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<readonly DispatchTransfer[]>(DISPATCH_TRANSFERS);

  useEffect(() => {
    let active = true;
    dispatchApi
      .listDispatches()
      .then((res) => {
        if (active && res.dispatches.length > 0) {
          setItems(res.dispatches as unknown as readonly DispatchTransfer[]);
        }
      })
      .catch(() => {
        // Keep seeded fallback when offline.
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (filter !== 'all' && item.filterBucket !== filter) return false;
      if (!q) return true;
      return (
        item.id.toLowerCase().includes(q) ||
        item.vehicleReg.toLowerCase().includes(q) ||
        item.destination.toLowerCase().includes(q)
      );
    });
  }, [filter, query, items]);

  return (
    <View style={styles.page}>
      <SafeAreaView edges={['top']} style={styles.page}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <View style={styles.headerRow}>
            <View style={styles.headerText}>
              <Text style={styles.heading}>My Dispatches</Text>
              <Text style={styles.subheading}>Sewing Plant Biyagama · October</Text>
            </View>
            <Pressable
              onPress={() => router.push('/dispatch/offline-queue')}
              accessibilityRole="button"
              accessibilityLabel="Open offline dispatch queue"
              style={({ pressed }) => [styles.queuePill, pressed && styles.pressed]}>
              <View style={styles.queueDot} />
              <Text style={styles.queuePillText}>Queue · 2</Text>
            </Pressable>
          </View>

          <View style={styles.filters}>
            {FILTERS.map((f) => {
              const active = filter === f.key;
              return (
                <Pressable
                  key={f.key}
                  onPress={() => setFilter(f.key)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  style={({ pressed }) => [
                    styles.filterChip,
                    active && styles.filterChipActive,
                    pressed && styles.pressed,
                  ]}>
                  <Text style={[styles.filterText, active && styles.filterTextActive]}>
                    {f.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.searchBox}>
            <Text style={styles.searchIcon}>⌕</Text>
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search transfer ID or vehicle"
              placeholderTextColor={palette.textMuted}
              autoCapitalize="characters"
              autoCorrect={false}
              style={styles.searchInput}
            />
            {query.length > 0 && (
              <Pressable onPress={() => setQuery('')} hitSlop={8}>
                <Text style={styles.clearText}>Clear</Text>
              </Pressable>
            )}
          </View>

          <View style={styles.list}>
            {filtered.map((item) => (
              <ShipmentRowCard
                key={item.id}
                id={item.id}
                subtitle={item.listSubtitle}
                status={item.status}
                statusLabel={item.statusLabel}
                onPress={() =>
                  router.push({ pathname: '/dispatch/detail', params: { id: item.id } })
                }
              />
            ))}
            {filtered.length === 0 && (
              <View style={styles.emptyBox}>
                <Text style={styles.emptyTitle}>No matching dispatches</Text>
                <Text style={styles.emptySub}>Try another transfer ID, vehicle, or filter.</Text>
              </View>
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
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 24,
    gap: 14,
  },
  headerRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: 12,
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  heading: {
    fontFamily: FontFamily.display,
    fontSize: 28,
    lineHeight: 30,
    color: Palette.textPrimary,
  },
  subheading: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: 13,
    color: Palette.textMuted,
  },
  queuePill: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
    backgroundColor: Palette.status.warning.bg,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  queueDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Palette.status.warning.fg,
  },
  queuePillText: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    letterSpacing: 0.6,
    textTransform: 'uppercase' as const,
    color: Palette.status.warning.fg,
  },
  filters: {
    flexDirection: 'row' as const,
    gap: 8,
    flexWrap: 'wrap' as const,
  },
  filterChip: {
    backgroundColor: Palette.bgSubtle,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  filterChipActive: {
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
  searchBox: {
    height: 50,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 10,
    backgroundColor: Palette.bgSurface,
    borderWidth: 1.5,
    borderColor: Palette.borderInput,
    borderRadius: 12,
    paddingHorizontal: 14,
  },
  searchIcon: {
    fontFamily: FontFamily.body,
    fontSize: 18,
    color: Palette.textMuted,
  },
  searchInput: {
    flex: 1,
    fontFamily: FontFamily.bodyRegular,
    fontSize: 15,
    color: Palette.textPrimary,
    paddingVertical: 0,
  },
  clearText: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: 13,
    color: Palette.textMuted,
  },
  list: {
    gap: 10,
  },
  emptyBox: {
    padding: 24,
    borderRadius: 14,
    backgroundColor: Palette.bgSurface,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    alignItems: 'center' as const,
    gap: 4,
  },
  emptyTitle: {
    fontFamily: FontFamily.body,
    fontSize: 15,
    color: Palette.textPrimary,
  },
  emptySub: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: 13,
    color: Palette.textMuted,
  },
  pressed: {
    opacity: 0.85,
  },
});
