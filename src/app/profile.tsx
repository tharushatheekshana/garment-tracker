import { useCameraPermissions } from 'expo-camera';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/action-button';
import { OptionPickerModal } from '@/components/option-picker-modal';
import { StatusChip } from '@/components/status-chip';
import { TabBar, type TabBarRole, type TabName } from '@/components/tab-bar';
import { FontFamily, Palette } from '@/constants/theme';
import { DEFAULT_USER_PROFILE, LANGUAGE_OPTIONS } from '@/data/account';
import { useAccountPreferences } from '@/hooks/use-account-preferences';
import { useGateQueue } from '@/hooks/use-gate-queue';

function formatCurrentClock(): string {
  const now = new Date();
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes} · just now`;
}

export default function ProfileScreen() {
  const { role } = useLocalSearchParams<{ role?: string }>();
  const tabRole: TabBarRole = role === 'manager' ? 'manager' : 'officer';

  const { employeeId, branchShortName, language, scanSoundEnabled, setLanguage, toggleScanSound } =
    useAccountPreferences();
  const gateQueue = useGateQueue();
  const [cameraPermission] = useCameraPermissions();

  const [languagePickerOpen, setLanguagePickerOpen] = useState(false);
  const [lastSyncedLabel, setLastSyncedLabel] = useState('11:41 · just now');

  const pendingCount = gateQueue.scans.filter((scan) => scan.status === 'pending').length;
  const connectionLabel = gateQueue.online
    ? `Online · ${pendingCount} queued`
    : `Offline · ${pendingCount} queued`;
  const cameraDenied = cameraPermission?.status === 'denied';

  const handleTabPress = (tab: TabName) => {
    if (tab === 'Home') {
      router.replace(tabRole === 'manager' ? '/manager' : '/gate');
      return;
    }
    if (tab === 'Shipments') {
      router.push(tabRole === 'manager' ? '/manager/shipment-detail' : '/shipments');
      return;
    }
    if (tab === 'Alerts') {
      router.push('/manager/alerts');
    }
  };

  const handleSyncPress = () => {
    void gateQueue.queue.retry();
    setLastSyncedLabel(formatCurrentClock());
  };

  const handleSignOut = () => {
    router.replace('/sign-in');
  };

  return (
    <View style={styles.page}>
      <StatusBar style="dark" />
      <SafeAreaView edges={['top']} style={styles.page}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}>
          <View style={styles.appBar}>
            <Text accessibilityRole="header" style={styles.heading}>
              Profile
            </Text>
            <Text style={styles.subheading}>Account, device &amp; preferences</Text>
          </View>

          <View style={styles.body}>
            <Pressable
              onPress={() => router.push('/reset-password')}
              accessibilityRole="button"
              accessibilityLabel={`${DEFAULT_USER_PROFILE.fullName}, ${employeeId}. Open account security and reset password.`}
              style={({ pressed }) => [styles.identityCard, pressed && styles.cardPressed]}>
              <View style={styles.identityHeader}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{DEFAULT_USER_PROFILE.initials}</Text>
                </View>
                <View style={styles.who}>
                  <Text style={styles.userName} numberOfLines={1}>
                    {DEFAULT_USER_PROFILE.fullName}
                  </Text>
                  <Text style={styles.employeeCode} numberOfLines={1}>
                    {employeeId}
                  </Text>
                  <View style={styles.chips}>
                    <StatusChip label={DEFAULT_USER_PROFILE.roleLabel} status="neutral" />
                    <StatusChip label={DEFAULT_USER_PROFILE.shiftStatus} status="success" dot />
                  </View>
                </View>
              </View>

              <View style={styles.divider} />

              <View style={styles.detailsRow}>
                <View style={styles.detailCol}>
                  <Text style={styles.fieldLabel} numberOfLines={1}>
                    Branch
                  </Text>
                  <Text style={styles.detailValue} numberOfLines={1}>
                    {branchShortName}
                  </Text>
                </View>
                <View style={styles.detailCol}>
                  <Text style={styles.fieldLabel} numberOfLines={1}>
                    Gate
                  </Text>
                  <Text style={styles.detailValue} numberOfLines={1}>
                    {DEFAULT_USER_PROFILE.gate}
                  </Text>
                </View>
                <View style={styles.detailCol}>
                  <Text style={styles.fieldLabel} numberOfLines={1}>
                    Shift
                  </Text>
                  <Text style={styles.detailValue} numberOfLines={1}>
                    {DEFAULT_USER_PROFILE.shiftHours}
                  </Text>
                </View>
              </View>
            </Pressable>

            <View style={styles.statsRow}>
              <View style={styles.statCard}>
                <Text style={styles.fieldLabel} numberOfLines={1}>
                  Scans today
                </Text>
                <Text style={styles.statValue}>{DEFAULT_USER_PROFILE.stats.scansToday}</Text>
              </View>
              <View style={styles.statCard}>
                <Text style={styles.fieldLabel} numberOfLines={1}>
                  This week
                </Text>
                <Text style={styles.statValue}>{DEFAULT_USER_PROFILE.stats.thisWeek}</Text>
              </View>
              <View style={[styles.statCard, styles.statCardDanger]}>
                <Text style={[styles.fieldLabel, styles.dangerText]} numberOfLines={1}>
                  Flagged
                </Text>
                <Text style={[styles.statValue, styles.dangerText]}>
                  {DEFAULT_USER_PROFILE.stats.flagged}
                </Text>
              </View>
            </View>

            <View style={styles.section}>
              <Text style={styles.fieldLabel}>Device &amp; sync</Text>
              <View style={styles.listCard}>
                <Pressable
                  onPress={() => router.push('/sync-queue')}
                  accessibilityRole="button"
                  accessibilityLabel={`Connection: ${connectionLabel}. View sync queue.`}
                  style={({ pressed }) => [
                    styles.listRow,
                    styles.listRowBorder,
                    pressed && styles.rowPressed,
                  ]}>
                  <Text style={styles.rowLabel}>Connection</Text>
                  <StatusChip
                    label={connectionLabel}
                    status={gateQueue.online ? 'success' : 'warning'}
                    dot
                  />
                </Pressable>

                <Pressable
                  onPress={handleSyncPress}
                  accessibilityRole="button"
                  accessibilityLabel={`Last synced ${lastSyncedLabel}. Tap to sync now.`}
                  style={({ pressed }) => [
                    styles.listRow,
                    styles.listRowBorder,
                    pressed && styles.rowPressed,
                  ]}>
                  <Text style={styles.rowLabel}>Last synced</Text>
                  <Text style={styles.rowMutedValue}>{lastSyncedLabel}</Text>
                </Pressable>

                <Pressable
                  onPress={() => {
                    if (cameraDenied) router.push('/gate/camera-blocked');
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`Camera access: ${cameraDenied ? 'Blocked' : 'Allowed'}`}
                  style={({ pressed }) => [styles.listRow, pressed && cameraDenied && styles.rowPressed]}>
                  <Text style={styles.rowLabel}>Camera access</Text>
                  <StatusChip
                    label={cameraDenied ? 'Blocked' : 'Allowed'}
                    status={cameraDenied ? 'warning' : 'success'}
                  />
                </Pressable>
              </View>
            </View>

            <View style={styles.section}>
              <Text style={styles.fieldLabel}>Preferences</Text>
              <View style={styles.listCard}>
                <Pressable
                  onPress={() => setLanguagePickerOpen(true)}
                  accessibilityRole="button"
                  accessibilityLabel={`Language: ${language.label}. Change language.`}
                  style={({ pressed }) => [
                    styles.listRow,
                    styles.listRowBorder,
                    pressed && styles.rowPressed,
                  ]}>
                  <Text style={styles.rowLabel}>Language</Text>
                  <Text style={styles.rowStrongValue}>{language.label} ▾</Text>
                </Pressable>

                <Pressable
                  onPress={toggleScanSound}
                  accessibilityRole="switch"
                  accessibilityLabel="Scan sound and vibration"
                  aria-checked={scanSoundEnabled}
                  accessibilityState={{ checked: scanSoundEnabled }}
                  style={({ pressed }) => [styles.listRow, pressed && styles.rowPressed]}>
                  <Text style={styles.rowLabel}>Scan sound &amp; vibration</Text>
                  <View
                    style={[
                      styles.toggleTrack,
                      scanSoundEnabled ? styles.toggleTrackOn : styles.toggleTrackOff,
                    ]}>
                    <View
                      style={[
                        styles.toggleKnob,
                        scanSoundEnabled ? styles.toggleKnobOn : styles.toggleKnobOff,
                      ]}
                    />
                  </View>
                </Pressable>
              </View>
            </View>

            <ActionButton variant="outline" label="Sign out" onPress={handleSignOut} />
          </View>
        </ScrollView>
      </SafeAreaView>

      <TabBar
        active="Profile"
        role={tabRole}
        onTabPress={handleTabPress}
        onScanPress={() => router.push('/gate/scanner')}
      />

      <OptionPickerModal
        visible={languagePickerOpen}
        title="Language"
        options={LANGUAGE_OPTIONS}
        selectedId={language.id}
        onSelect={setLanguage}
        onClose={() => setLanguagePickerOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: Palette.bgPage,
  },
  scroll: {
    flex: 1,
  },
  content: {
    gap: 10,
    paddingBottom: 12,
  },
  appBar: {
    paddingTop: 8,
    paddingHorizontal: 20,
    gap: 2,
  },
  heading: {
    fontFamily: FontFamily.display,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: 0.3,
    color: Palette.textPrimary,
  },
  subheading: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: 13,
    lineHeight: 16,
    color: Palette.textMuted,
  },
  body: {
    paddingHorizontal: 20,
    gap: 10,
  },
  identityCard: {
    backgroundColor: Palette.bgSurface,
    borderWidth: 1.5,
    borderColor: Palette.borderDefault,
    borderRadius: 14,
    padding: 16,
    gap: 14,
  },
  cardPressed: {
    opacity: 0.92,
  },
  identityHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Palette.bgInverse,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontFamily: FontFamily.display,
    fontSize: 24,
    letterSpacing: 0.3,
    color: Palette.textAccent,
  },
  who: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  userName: {
    fontFamily: FontFamily.display,
    fontSize: 24,
    lineHeight: 29,
    letterSpacing: 0.3,
    color: Palette.textPrimary,
  },
  employeeCode: {
    fontFamily: FontFamily.mono,
    fontSize: 14,
    lineHeight: 18,
    color: Palette.textMuted,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    paddingTop: 4,
  },
  divider: {
    height: 1.5,
    backgroundColor: Palette.bgSubtle,
  },
  detailsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  detailCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  fieldLabel: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    lineHeight: 14,
    letterSpacing: 0.9,
    textTransform: 'uppercase',
    color: Palette.textMuted,
  },
  detailValue: {
    fontFamily: FontFamily.body,
    fontSize: 14,
    lineHeight: 17,
    color: Palette.textPrimary,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  statCard: {
    flex: 1,
    minWidth: 0,
    gap: 2,
    paddingLeft: 12,
    paddingRight: 6,
    paddingVertical: 10,
    backgroundColor: Palette.bgSurface,
    borderWidth: 1.5,
    borderColor: Palette.borderDefault,
    borderRadius: 14,
  },
  statCardDanger: {
    backgroundColor: Palette.status.danger.bg,
    borderColor: Palette.status.danger.fg,
  },
  statValue: {
    fontFamily: FontFamily.display,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: 0.3,
    color: Palette.textPrimary,
  },
  dangerText: {
    color: Palette.status.danger.fg,
  },
  section: {
    gap: 8,
  },
  listCard: {
    backgroundColor: Palette.bgSurface,
    borderWidth: 1.5,
    borderColor: Palette.borderDefault,
    borderRadius: 14,
    paddingHorizontal: 16,
  },
  listRow: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  listRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: Palette.borderSubtle,
  },
  rowPressed: {
    opacity: 0.72,
  },
  rowLabel: {
    flexShrink: 1,
    fontFamily: FontFamily.bodySemiBold,
    fontSize: 17,
    lineHeight: 20,
    color: Palette.textPrimary,
  },
  rowMutedValue: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: 14,
    lineHeight: 17,
    color: Palette.textMuted,
  },
  rowStrongValue: {
    fontFamily: FontFamily.body,
    fontSize: 14,
    lineHeight: 17,
    color: Palette.textPrimary,
  },
  toggleTrack: {
    width: 52,
    height: 30,
    borderRadius: 15,
    padding: 3,
    justifyContent: 'center',
  },
  toggleTrackOn: {
    backgroundColor: Palette.bgInverse,
    alignItems: 'flex-end',
  },
  toggleTrackOff: {
    backgroundColor: Palette.borderDefault,
    alignItems: 'flex-start',
  },
  toggleKnob: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  toggleKnobOn: {
    backgroundColor: Palette.bgAccent,
  },
  toggleKnobOff: {
    backgroundColor: Palette.bgSurface,
  },
});
