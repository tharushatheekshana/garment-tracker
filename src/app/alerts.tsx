import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, Modal, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/action-button';
import { StatusChip } from '@/components/status-chip';
import { type AppPalette, FontFamily } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/theme-context';
import { OFFICER_ALERTS } from '@/data/officer-alerts';
import { dispatchApi } from '@/services/dispatch-api';
import type { OfficerAlertFilter, OfficerAlertRecord } from '@/types/dispatch';

const INITIAL_ALERTS: OfficerAlertRecord[] = OFFICER_ALERTS.map((a) => ({
  ...a,
  transferId: a.id,
  createdAt: '',
  readAt: a.unread ? null : '',
}));

export default function OfficerAlertsScreen() {
  const { palette } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [filter, setFilter] = useState<OfficerAlertFilter>('all');
  const [alerts, setAlerts] = useState<OfficerAlertRecord[]>(INITIAL_ALERTS);
  const [callTarget, setCallTarget] = useState<OfficerAlertRecord | null>(null);

  useEffect(() => {
    let active = true;
    dispatchApi
      .listAlerts('all')
      .then((res) => {
        if (active && res.alerts.length > 0) setAlerts(res.alerts);
      })
      .catch(() => {
        // Keep seeded fallback when offline.
      });
    return () => {
      active = false;
    };
  }, []);

  const unreadCount = alerts.filter((a) => a.unread).length;

  const filterTabs: readonly { id: OfficerAlertFilter; label: string }[] = [
    { id: 'all', label: `All · ${alerts.length}` },
    { id: 'unread', label: `Unread · ${unreadCount}` },
    { id: 'synced', label: 'Synced' },
  ];

  const visibleAlerts = alerts.filter((alert) => {
    if (filter === 'unread') return alert.unread;
    if (filter === 'synced') return alert.synced;
    return true;
  });

  const handleOpenAlert = (alert: OfficerAlertRecord) => {
    if (alert.unread) {
      setAlerts((prev) =>
        prev.map((a) => (a.id === alert.id ? { ...a, unread: false, readAt: new Date().toISOString() } : a)),
      );
      dispatchApi.markAlertRead(alert.id).catch(() => {
        // Optimistic read state already applied.
      });
    }
    router.push({ pathname: '/dispatch/detail', params: { id: alert.transferId } });
  };

  const handleCallSupervisor = async (alert: OfficerAlertRecord) => {
    if (Platform.OS !== 'web') {
      const tel = `tel:${alert.supervisorPhone.replace(/\s+/g, '')}`;
      try {
        await Linking.openURL(tel);
        return;
      } catch {
        // Fall back to modal sheet if tel scheme cannot open.
      }
    }
    setCallTarget(alert);
  };

  return (
    <View style={styles.page}>
      <SafeAreaView edges={['top']} style={styles.page}>
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.heading}>Alerts</Text>
            <Text style={styles.subheading} numberOfLines={1}>
              Main Gate · Sewing Plant Biyagama
            </Text>
          </View>
          {unreadCount > 0 ? (
            <StatusChip label={`${unreadCount} unread`} status="danger" dot />
          ) : (
            <StatusChip label="All read" status="success" dot />
          )}
        </View>

        <View style={styles.tabsRow} accessibilityRole="tablist">
          {filterTabs.map((tab) => {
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
          showsVerticalScrollIndicator={false}>
          {visibleAlerts.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>No alerts in this view</Text>
              <Text style={styles.emptySubtitle}>
                Switch to &ldquo;All&rdquo; to review earlier gate and dispatch notifications.
              </Text>
            </View>
          ) : (
            visibleAlerts.map((alert) => {
              const borderColor = palette.status[alert.status].fg;
              const body = (
                <>
                  <View style={styles.alertTop}>
                    <StatusChip label={alert.chipLabel} status={alert.status} dot />
                    <Text style={styles.timeAgo}>{alert.timeAgo}</Text>
                  </View>

                  <Text style={styles.alertId}>{alert.id}</Text>
                  <Text style={styles.alertSummary}>{alert.summary}</Text>
                  <Text style={styles.alertDetails}>{alert.details}</Text>
                </>
              );

              if (alert.showActions) {
                return (
                  <View key={alert.id} style={[styles.alertCard, { borderColor }]}>
                    <Pressable
                      onPress={() => handleOpenAlert(alert)}
                      accessibilityRole="button"
                      accessibilityLabel={`${alert.id} ${alert.chipLabel}`}
                      style={({ pressed }) => [pressed && styles.cardPressed]}>
                      {body}
                    </Pressable>
                    <View style={styles.alertActions}>
                      <ActionButton
                        size="medium"
                        variant="primary"
                        label="View scan"
                        style={styles.alertActionButton}
                        onPress={() => handleOpenAlert(alert)}
                      />
                      <ActionButton
                        size="medium"
                        variant="outline"
                        label="Call supervisor"
                        style={styles.alertActionButton}
                        onPress={() => handleCallSupervisor(alert)}
                      />
                    </View>
                  </View>
                );
              }

              return (
                <Pressable
                  key={alert.id}
                  onPress={() => handleOpenAlert(alert)}
                  accessibilityRole="button"
                  accessibilityLabel={`${alert.id} ${alert.chipLabel}`}
                  style={({ pressed }) => [
                    styles.alertCard,
                    { borderColor },
                    pressed && styles.cardPressed,
                  ]}>
                  {body}
                </Pressable>
              );
            })
          )}
        </ScrollView>
      </SafeAreaView>

      <Modal
        visible={callTarget !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setCallTarget(null)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setCallTarget(null)}>
          <Pressable style={styles.callCard} onPress={(e) => e.stopPropagation()}>
            <Text style={styles.callEyebrow}>{callTarget?.supervisorRole}</Text>
            <Text style={styles.callName}>{callTarget?.supervisorName}</Text>
            <Text style={styles.callPhone}>{callTarget?.supervisorPhone}</Text>
            <ActionButton
              size="medium"
              variant="primary"
              label="Close"
              onPress={() => setCallTarget(null)}
            />
          </Pressable>
        </Pressable>
      </Modal>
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
    justifyContent: 'space-between' as const,
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 14,
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  heading: {
    fontFamily: FontFamily.display,
    fontSize: 28,
    letterSpacing: 0.3,
    color: Palette.textPrimary,
  },
  subheading: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: 13,
    color: Palette.textMuted,
  },
  tabsRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 8,
    paddingHorizontal: 20,
  },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: Palette.bgSubtle,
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
  pressed: {
    opacity: 0.82,
  },
  scroll: {
    flex: 1,
  },
  list: {
    paddingTop: 16,
    paddingHorizontal: 20,
    paddingBottom: 40,
    gap: 12,
  },
  alertCard: {
    backgroundColor: Palette.bgSurface,
    borderTopWidth: 0.8,
    borderRightWidth: 0.8,
    borderBottomWidth: 0.8,
    borderLeftWidth: 5.6,
    borderRadius: 14,
    padding: 16,
  },
  cardPressed: {
    opacity: 0.92,
  },
  alertTop: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: 8,
  },
  timeAgo: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: 13,
    color: Palette.textMuted,
  },
  alertId: {
    paddingTop: 10,
    fontFamily: FontFamily.mono,
    fontSize: 17,
    color: Palette.textPrimary,
  },
  alertSummary: {
    paddingTop: 2,
    fontFamily: FontFamily.bodyRegular,
    fontSize: 16,
    color: Palette.textSecondary,
  },
  alertDetails: {
    paddingTop: 2,
    fontFamily: FontFamily.bodyRegular,
    fontSize: 14,
    color: Palette.textMuted,
  },
  alertActions: {
    flexDirection: 'row' as const,
    gap: 8,
    paddingTop: 12,
  },
  alertActionButton: {
    flex: 1,
    width: undefined,
    paddingHorizontal: 8,
  },
  emptyCard: {
    backgroundColor: Palette.bgSurface,
    borderWidth: 1.5,
    borderColor: Palette.borderDefault,
    borderRadius: 14,
    padding: 20,
    gap: 4,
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
  modalBackdrop: {
    flex: 1,
    backgroundColor: Palette.backdrop,
    justifyContent: 'center' as const,
    padding: 20,
  },
  callCard: {
    backgroundColor: Palette.bgPage,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: Palette.borderStrong,
    padding: 20,
    gap: 10,
  },
  callEyebrow: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    letterSpacing: 0.9,
    textTransform: 'uppercase' as const,
    color: Palette.textMuted,
  },
  callName: {
    fontFamily: FontFamily.display,
    fontSize: 26,
    color: Palette.textPrimary,
  },
  callPhone: {
    fontFamily: FontFamily.mono,
    fontSize: 16,
    color: Palette.textSecondary,
    paddingBottom: 6,
  },
});
