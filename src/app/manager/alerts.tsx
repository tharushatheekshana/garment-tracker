import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Modal, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/action-button';
import { OptionPickerModal, type PickerOption } from '@/components/option-picker-modal';
import { StatusChip } from '@/components/status-chip';
import { type AppPalette, FontFamily } from '@/constants/theme';
import { useRole } from '@/contexts/role-context';
import { useTheme, useThemedStyles } from '@/contexts/theme-context';
import {
  type AlertBucket,
  BRANCH_FILTER_OPTIONS,
  MANAGER_ALERTS,
  type ManagerAlert,
} from '@/data/manager-data';

const BUCKET_TABS: readonly { id: AlertBucket; label: string }[] = [
  { id: 'open', label: 'Open · 3' },
  { id: 'investigating', label: 'Investigating · 2' },
  { id: 'resolved', label: 'Resolved' },
];

export default function ManagerAlertsScreen() {
  const { roleLabel } = useRole();
  const { isDark, palette } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [bucket, setBucket] = useState<AlertBucket>('open');
  const [branch, setBranch] = useState<PickerOption>(BRANCH_FILTER_OPTIONS[0]);
  const [filterVisible, setFilterVisible] = useState(false);
  const [callTarget, setCallTarget] = useState<ManagerAlert | null>(null);

  const visibleAlerts = MANAGER_ALERTS.filter(
    (item) => item.bucket === bucket && (branch.id === 'all' || item.branch === branch.id),
  );

  const handleOpenAlert = (alert: ManagerAlert) => {
    router.push({
      pathname: alert.kind === 'discrepancy' ? '/manager/investigate' : '/manager/shipment-detail',
      params: { id: alert.id },
    });
  };

  const handleCallDriver = async (alert: ManagerAlert) => {
    if (Platform.OS !== 'web') {
      const tel = `tel:${alert.driverPhone.replace(/\s+/g, '')}`;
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
              {roleLabel} · {branch.label}
            </Text>
          </View>
          <Pressable
            onPress={() => setFilterVisible(true)}
            accessibilityRole="button"
            accessibilityLabel="Filter alerts by branch"
            style={({ pressed }) => [styles.filterButton, pressed && styles.pressed]}>
            <Image
              source={require('@/assets/images/manager/filter.svg')}
              style={styles.filterIcon}
              tintColor={isDark ? palette.textPrimary : undefined}
            />
          </Pressable>
        </View>

        <View style={styles.tabsRow} accessibilityRole="tablist">
          {BUCKET_TABS.map((tab) => {
            const active = tab.id === bucket;
            return (
              <Pressable
                key={tab.id}
                onPress={() => setBucket(tab.id)}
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
                Try selecting &ldquo;All branches&rdquo; or another status tab.
              </Text>
            </View>
          ) : (
            visibleAlerts.map((alert) => {
              const borderColor =
                alert.severity === 'danger' ? palette.status.danger.fg : palette.status.warning.fg;
              const body = (
                <>
                  <View style={styles.alertTop}>
                    <StatusChip label={alert.chipLabel} status={alert.severity} />
                    <Text style={styles.timeAgo}>{alert.timeAgo}</Text>
                  </View>

                  <Text style={styles.alertId}>{alert.id}</Text>
                  <Text style={styles.alertRoute}>{alert.route}</Text>
                  {alert.details && <Text style={styles.alertDetails}>{alert.details}</Text>}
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
                        label="Investigate"
                        style={styles.alertActionButton}
                        onPress={() => handleOpenAlert(alert)}
                      />
                      <ActionButton
                        size="medium"
                        variant="outline"
                        label="Call driver"
                        style={styles.alertActionButton}
                        onPress={() => handleCallDriver(alert)}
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

      <OptionPickerModal
        visible={filterVisible}
        title="Filter by branch"
        options={BRANCH_FILTER_OPTIONS}
        selectedId={branch.id}
        onSelect={setBranch}
        onClose={() => setFilterVisible(false)}
      />

      <Modal
        visible={callTarget !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setCallTarget(null)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setCallTarget(null)}>
          <Pressable style={styles.callCard} onPress={(e) => e.stopPropagation()}>
            <Text style={styles.callEyebrow}>Driver contact · {callTarget?.vehicleReg}</Text>
            <Text style={styles.callName}>{callTarget?.driverName}</Text>
            <Text style={styles.callPhone}>{callTarget?.driverPhone}</Text>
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
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 14,
  },
  headerText: {
    flex: 1,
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
  filterButton: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: Palette.bgSurface,
    borderWidth: 1.6,
    borderColor: Palette.borderStrong,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  filterIcon: {
    width: 22,
    height: 22,
  },
  pressed: {
    opacity: 0.82,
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
  scroll: {
    flex: 1,
  },
  list: {
    paddingTop: 16,
    paddingHorizontal: 20,
    paddingBottom: 24,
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
  alertRoute: {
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
