import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/action-button';
import { ScreenHeader } from '@/components/screen-header';
import { StatusChip } from '@/components/status-chip';
import { FontFamily, Palette } from '@/constants/theme';
import { OFFLINE_DISPATCH_QUEUE, type OfflineDispatchItem } from '@/data/dispatch-transfers';

export default function OfflineDispatchQueueScreen() {
  const { bottom } = useSafeAreaInsets();
  const [items, setItems] = useState<OfflineDispatchItem[]>([...OFFLINE_DISPATCH_QUEUE]);
  const [lastSynced, setLastSynced] = useState('Last synced 13:52 · 13 min ago');

  const queuedCount = items.filter((i) => i.status === 'queued').length;

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  };

  const handleRetrySync = () => {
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
              <View key={item.id} style={styles.rowCard}>
                <View style={styles.rowText}>
                  <Text style={styles.rowId}>{item.id}</Text>
                  <Text style={styles.rowMeta}>{item.routeSummary}</Text>
                </View>
                <StatusChip
                  label={item.statusLabel}
                  status={item.status === 'queued' ? 'warning' : 'success'}
                  dot={item.status === 'queued'}
                />
              </View>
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

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: Palette.bgPage,
  },
  offlineBanner: {
    backgroundColor: Palette.status.warning.fg,
    paddingHorizontal: 20,
    paddingVertical: 10,
    alignItems: 'center',
  },
  offlineBannerText: {
    fontFamily: FontFamily.body,
    fontSize: 13,
    color: Palette.textOnInverse,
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: Palette.bgInverse,
    borderRadius: 14,
    paddingHorizontal: 18,
    paddingVertical: 16,
  },
  summaryCount: {
    fontFamily: FontFamily.display,
    fontSize: 40,
    lineHeight: 42,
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
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Palette.bgSurface,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  rowId: {
    fontFamily: FontFamily.mono,
    fontSize: 14,
    color: Palette.textPrimary,
  },
  rowMeta: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: 12,
    color: Palette.textMuted,
  },
  footer: {
    paddingTop: 12,
    paddingHorizontal: 20,
    gap: 10,
  },
});
