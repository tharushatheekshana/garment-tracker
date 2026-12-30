import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/action-button';
import { StatusChip } from '@/components/status-chip';
import { TabBar, type TabName } from '@/components/tab-bar';
import { FontFamily, Palette } from '@/constants/theme';
import {
  OFFICER_ALERTS,
  type OfficerAlert,
  type OfficerAlertFilter,
} from '@/data/officer-alerts';

export default function OfficerAlertsScreen() {
  const [filter, setFilter] = useState<OfficerAlertFilter>('all');
  const [readIds, setReadIds] = useState<Record<string, boolean>>({});
  const [callTarget, setCallTarget] = useState<OfficerAlert | null>(null);

  const isUnread = (alert: OfficerAlert) => alert.unread && !readIds[alert.id];
  const unreadCount = OFFICER_ALERTS.filter(isUnread).length;

  const filterTabs: readonly { id: OfficerAlertFilter; label: string }[] = [
    { id: 'all', label: `All · ${OFFICER_ALERTS.length}` },
    { id: 'unread', label: `Unread · ${unreadCount}` },
    { id: 'synced', label: 'Synced' },
  ];

  const visibleAlerts = OFFICER_ALERTS.filter((alert) => {
    if (filter === 'unread') return isUnread(alert);
    if (filter === 'synced') return alert.synced;
    return true;
  });

  const handleTabPress = (tab: TabName) => {
    if (tab === 'Home') {
      router.replace('/');
    } else if (tab === 'Shipments') {
      router.push('/dispatch/my-dispatches');
    }
  };

  const handleOpenAlert = (alert: OfficerAlert) => {
    setReadIds((prev) => ({ ...prev, [alert.id]: true }));
    router.push({ pathname: '/dispatch/detail', params: { id: alert.id } });
  };

  const handleCallSupervisor = async (alert: OfficerAlert) => {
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
              const borderColor = Palette.status[alert.status].fg;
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

      <TabBar
        role="officer"
        active="Alerts"
        onTabPress={handleTabPress}
        onScanPress={() => router.push('/gate/scanner')}
      />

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

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: Palette.bgPage,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
    flexDirection: 'row',
    alignItems: 'center',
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
    backgroundColor: Palette.bgInverse,
  },
  filterPillText: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: Palette.textSecondary,
  },
  filterPillTextActive: {
    color: Palette.textOnInverse,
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
    paddingBottom: 20,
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
    flexDirection: 'row',
    gap: 8,
    paddingTop: 12,
  },
  alertActionButton: {
    flex: 1,
    width: undefined,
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
    justifyContent: 'center',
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
    textTransform: 'uppercase',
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
