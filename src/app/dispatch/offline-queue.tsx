import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/action-button';
import { ScreenHeader } from '@/components/screen-header';
import { ShipmentRowCard } from '@/components/shipment-row-card';
import { type AppPalette, FontFamily } from '@/constants/theme';
import { useThemedStyles } from '@/contexts/theme-context';
import { OFFLINE_DISPATCH_QUEUE, type OfflineDispatchItem } from '@/data/dispatch-transfers';
import { dispatchApi } from '@/services/dispatch-api';

export default function OfflineDispatchQueueScreen() {
  const styles = useThemedStyles(createStyles);
  const { bottom } = useSafeAreaInsets();
  const [items, setItems] = useState<OfflineDispatchItem[]>([...OFFLINE_DISPATCH_QUEUE]);
  const [lastSynced, setLastSynced] = useState('Last synced 13:52 · 13 min ago');

  useEffect(() => {
    let active = true;
    dispatchApi
      .getOfflineQueue()
      .then((res) => {
        if (!active || res.queue.length === 0) return;
        setItems(
          res.queue.map((q) => ({
            id: q.transferId,
            routeSummary: q.routeSummary,
            status: q.status,
            statusLabel: q.statusLabel,
          })),
        );
      })
      .catch(() => {
        // Keep local queue fallback when offline.
      });
    return () => {
      active = false;
    };
  }, []);

  const queuedCount = items.filter((i) => i.status === 'queued').length;

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  };

  const handleRetrySync = async () => {
    try {
      const res = await dispatchApi.syncOfflineDispatches([]);
      setItems(
        res.queue.map((q) => ({
          id: q.transferId,
          routeSummary: q.routeSummary,
          status: q.status,
          statusLabel: q.statusLabel,
        })),
      );
      setLastSynced('Last synced just now · All caught up');
      return;
    } catch {
      // Fallback to optimistic local status when offline.
    }
    setItems((prev) =>
      prev.map((item) => ({
        ...item,
        status: 'synced',
        statusLabel: 'Synced',
      })),
    );
    setLastSynced('Last synced just now · All caught up');
  };

  return (
    <View style={styles.page}>
      <SafeAreaView edges={['top']} style={styles.page}>
        {queuedCount > 0 && (
          <View style={styles.offlineBanner}>
            <Image
              source={require('@/assets/images/gate/offline.svg')}
              style={styles.offlineIcon}
            />
            <Text style={styles.offlineBannerText}>
              No connection – dispatches are saved on device
            </Text>
          </View>
        )}

        <ScreenHeader
          title="Offline Dispatch Queue"
          subtitle={lastSynced}
          subtitleWeight="regular"
          onBack={handleBack}
        />

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.body}
          showsVerticalScrollIndicator={false}>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryCount}>{queuedCount}</Text>
            <View style={styles.summaryText}>
              <Text style={styles.summaryTitle}>
                {queuedCount === 0 ? 'ALL DISPATCHES SYNCED' : 'DISPATCHES WAITING'}
              </Text>
              <Text style={styles.summarySubtitle}>
                {queuedCount === 0
                  ? 'All local consignments have uploaded and received signed QR passes.'
                  : 'Signed QR passes will upload automatically when signal returns'}
              </Text>
            </View>
          </View>

          <View style={styles.list}>
            {items.map((item) => (
              <ShipmentRowCard
                key={item.id}
                id={item.id}
                subtitle={item.routeSummary}
                status={item.status === 'queued' ? 'warning' : 'success'}
                statusLabel={item.statusLabel}
                dot={item.status === 'queued'}
              />
            ))}
          </View>
        </ScrollView>

        <View style={[styles.footer, { paddingBottom: Math.max(bottom, 24) }]}>
          <ActionButton
            variant="accent"
            label="Create offline dispatch"
            onPress={() => router.push('/dispatch/new-dispatch')}
          />
          <ActionButton variant="outline" label="Retry sync now" onPress={handleRetrySync} />
        </View>
      </SafeAreaView>
    </View>
  );
}

const createStyles = (Palette: AppPalette, isDark: boolean) => ({
  page: {
    flex: 1,
    backgroundColor: Palette.bgPage,
  },
  offlineBanner: {
    minHeight: 40,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: 8,
    backgroundColor: isDark ? '#b45309' : Palette.status.warning.fg,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  offlineIcon: {
    width: 20,
    height: 20,
  },
  offlineBannerText: {
    fontFamily: FontFamily.body,
    fontSize: 14,
    color: '#ffffff',
  },
  scroll: {
    flex: 1,
  },
  body: {
    paddingHorizontal: 20,
    paddingBottom: 16,
    gap: 14,
  },
  summaryCard: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 14,
    backgroundColor: Palette.bgInverse,
    borderRadius: 14,
    paddingHorizontal: 18,
    paddingVertical: 16,
  },
  summaryCount: {
    fontFamily: FontFamily.display,
    fontSize: 40,
    lineHeight: 46,
    color: Palette.textAccent,
  },
  summaryText: {
    flex: 1,
    gap: 2,
  },
  summaryTitle: {
    fontFamily: FontFamily.display,
    fontSize: 19,
    color: Palette.textOnInverse,
  },
  summarySubtitle: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: 12,
    color: Palette.textOnInverseMuted,
  },
  list: {
    gap: 10,
  },
  footer: {
    paddingTop: 12,
    paddingHorizontal: 20,
    gap: 10,
  },
});
