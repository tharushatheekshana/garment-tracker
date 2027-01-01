import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { FeaturedShipment } from '@/components/gate/featured-shipment';
import { GateScreen, Notice, useGateStyles } from '@/components/gate/screen';
import { ShipmentRowCard } from '@/components/shipment-row-card';
import { type AppPalette, FontFamily } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/theme-context';
import { shipmentSamples } from '@/data/gate-samples';
import { gateApi } from '@/services/gate-api';
import type { Shipment, ShipmentList } from '@/types/gate';
import { matchesShipment } from '@/utils/gate-format';

let cachedShipments: ShipmentList | null = null;

export default function ShipmentsScreen() {
  const { preview } = useLocalSearchParams<{ preview?: string }>();
  const { isDark, palette } = useTheme();
  const styles = useThemedStyles(createStyles);
  const gateStyles = useGateStyles();
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [data, setData] = useState<ShipmentList | null>(() => cachedShipments);
  const [error, setError] = useState(false);
  useEffect(() => {
    if (preview) return;
    let active = true;
    const timer = setTimeout(
      () => {
        gateApi
          .shipments(query)
          .then((value) => {
            if (active) {
              if (!query.trim()) cachedShipments = value;
              setData(value);
              setError(false);
            }
          })
          .catch(() => {
            if (active) setError(true);
          });
      },
      query ? 150 : 0,
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [preview, query]);
  const current = preview ? shipmentSamples : data;
  const shipments = current?.shipments.filter((item) => matchesShipment(query, item)) ?? [];
  const stats = [
    { label: 'In transit', value: current?.summary.inTransit ?? '—', status: 'info' },
    { label: 'Received', value: current?.summary.received ?? '—', status: 'success' },
    { label: 'Flagged', value: current?.summary.flagged ?? '—', status: 'danger' },
  ] as const;

  const openShipment = (item: Shipment) => {
    router.push({
      pathname: item.status === 'awaiting-exit' ? '/gate/exit-check' : '/manager/shipment-detail',
      params: { id: item.id },
    });
  };

  return (
    <GateScreen previewTime={preview ? '10:15' : undefined} showHomeIndicator={false}>
      <View style={styles.header}>
        <View style={styles.titleGroup}>
          <Text accessibilityRole="header" style={styles.title}>
            Shipments
          </Text>
          <Text style={styles.subtitle}>Today · {current?.summary.total ?? '—'} transfers</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={searchOpen ? 'Close search' : 'Search shipments'}
          accessibilityState={{ expanded: searchOpen }}
          onPress={() => {
            setSearchOpen(!searchOpen);
            setQuery('');
          }}
          style={styles.searchButton}>
          <Image
            source={require('@/assets/images/gate/search.svg')}
            style={{ width: 22, height: 22 }}
            tintColor={isDark ? palette.textPrimary : undefined}
          />
        </Pressable>
      </View>
      <View style={gateStyles.body}>
        {searchOpen ? (
          <View style={styles.searchRow}>
            <TextInput
              autoFocus
              value={query}
              onChangeText={setQuery}
              accessibilityLabel="Search by transfer ID, route, or vehicle"
              placeholder="Transfer ID, route, or vehicle"
              placeholderTextColor={palette.textMuted}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
              style={[gateStyles.input, styles.searchInput]}
            />
            {query ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Clear search"
                onPress={() => setQuery('')}
                style={styles.clear}>
                <Text style={gateStyles.strong}>Clear</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
        <View style={styles.stats}>
          {stats.map((stat) => (
            <View
              key={stat.label}
              style={[styles.stat, { backgroundColor: palette.status[stat.status].bg }]}>
              <Text style={[styles.statLabel, { color: palette.status[stat.status].fg }]}>
                {stat.label}
              </Text>
              <Text style={[styles.statValue, { color: palette.status[stat.status].fg }]}>
                {stat.value}
              </Text>
            </View>
          ))}
        </View>
        {error ? (
          <Notice tone="warning">
            Shipments could not be refreshed. Check your connection and try again.
          </Notice>
        ) : null}
        <View style={styles.list}>
          {shipments.map((item) =>
            item.id === 'TRF-2610-0418' && item.status === 'in-transit' ? (
              <FeaturedShipment
                key={item.id}
                shipment={item}
                onPress={() => openShipment(item)}
              />
            ) : (
              <ShipmentRowCard
                key={item.id}
                id={item.id}
                subtitle={item.subtitle ?? `${item.from} → ${item.to} · ${item.vehicle}`}
                status={
                  item.status === 'flagged'
                    ? 'warning'
                    : item.status === 'received'
                      ? 'success'
                      : 'info'
                }
                statusLabel={
                  item.status === 'flagged'
                    ? 'Overdue'
                    : item.status === 'received'
                      ? 'Received'
                      : item.status === 'awaiting-exit'
                        ? 'Awaiting exit'
                        : 'In transit'
                }
                onPress={() => openShipment(item)}
              />
            ),
          )}
          {current && shipments.length === 0 ? (
            <View accessibilityLiveRegion="polite" style={styles.empty}>
              <Text style={styles.emptyTitle}>No shipments found</Text>
              <Text style={gateStyles.text}>
                Try a different transfer ID, route, or vehicle plate.
              </Text>
            </View>
          ) : null}
          {!current && !error ? <Text style={gateStyles.text}>Loading shipments…</Text> : null}
        </View>
      </View>
    </GateScreen>
  );
}
const createStyles = (Palette: AppPalette) => ({
  header: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 14,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 12,
  },
  titleGroup: { flex: 1 },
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
  searchButton: {
    width: 48,
    height: 48,
    borderWidth: 1.6,
    borderColor: Palette.borderStrong,
    backgroundColor: Palette.bgSurface,
    borderRadius: 12,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  stats: { flexDirection: 'row' as const, gap: 8 },
  stat: { flex: 1, minHeight: 70, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 14 },
  statLabel: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    lineHeight: 15,
    letterSpacing: 0.9,
    textTransform: 'uppercase' as const,
  },
  statValue: { fontFamily: FontFamily.display, fontSize: 30, lineHeight: 34 },
  list: { gap: 10, paddingTop: 4 },
  searchRow: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 8 },
  searchInput: { flex: 1, minWidth: 0 },
  clear: { minHeight: 48, justifyContent: 'center' as const, paddingHorizontal: 6 },
  empty: { paddingVertical: 24, gap: 8 },
  emptyTitle: { fontFamily: FontFamily.display, fontSize: 24, color: Palette.textPrimary },
});
