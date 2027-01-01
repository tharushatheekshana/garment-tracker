import { useCameraPermissions } from 'expo-camera';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/action-button';
import { OptionPickerModal } from '@/components/option-picker-modal';
import { StatusChip } from '@/components/status-chip';
import { FontFamily, type AppPalette } from '@/constants/theme';
import { type AppRole, useRole } from '@/contexts/role-context';
import {
  APPEARANCE_OPTIONS,
  type ThemePreference,
  useTheme,
  useThemedStyles,
} from '@/contexts/theme-context';
import { LANGUAGE_OPTIONS, ROLE_SWITCH_OPTIONS } from '@/data/account';
import { saveAccountState, useAccountPreferences } from '@/hooks/use-account-preferences';
import { useGateQueue } from '@/hooks/use-gate-queue';
import { authApi, loadAuthToken, profileApi } from '@/services/api-client';
import type { ProfileResponse } from '@/types/backend';

function formatCurrentClock(): string {
  const now = new Date();
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes} · just now`;
}

export default function ProfileScreen() {
  const { role, setRole } = useRole();
  const { preference, preferenceLabel, setPreference, statusBarStyle } = useTheme();
  const styles = useThemedStyles(createStyles);
  const {
    profile,
    employeeId,
    branchShortName,
    language,
    scanSoundEnabled,
    setLanguage,
    toggleScanSound,
  } = useAccountPreferences(role);
  const gateQueue = useGateQueue();
  const [cameraPermission] = useCameraPermissions();

  const [rolePickerOpen, setRolePickerOpen] = useState(false);
  const [languagePickerOpen, setLanguagePickerOpen] = useState(false);
  const [appearancePickerOpen, setAppearancePickerOpen] = useState(false);
  const [lastSyncedLabel, setLastSyncedLabel] = useState('11:41 · just now');
  const [serverProfile, setServerProfile] = useState<ProfileResponse | null>(null);

  useEffect(() => {
    let active = true;
    void loadAuthToken()
      .then((token) => {
        if (!active || !token) return null;
        return profileApi.get();
      })
      .then((res) => {
        if (!active || !res) return;
        setServerProfile(res);
        void saveAccountState({
          languageId: res.user.languageId,
          scanSoundEnabled: res.user.scanSoundEnabled,
        });
      })
      .catch(() => {
        // Offline or unauthenticated preview: keep local role profile defaults.
      });
    return () => {
      active = false;
    };
  }, [role]);

  const activeServerProfile = serverProfile?.user.role === role ? serverProfile : null;
  const displayFullName = activeServerProfile?.user.fullName ?? profile.fullName;
  const displayInitials = activeServerProfile?.user.initials ?? profile.initials;
  const displayEmployeeId = activeServerProfile?.user.employeeId ?? employeeId;
  const displayBranchShortName = activeServerProfile?.user.branchShortName ?? branchShortName;
  const displayStats = activeServerProfile?.stats ?? profile.stats;

  const isOffline = gateQueue.ready && !gateQueue.online;
  const pendingCount = gateQueue.scans.filter((scan) => scan.status === 'pending').length;
  const connectionLabel = isOffline
    ? `Offline · ${pendingCount} queued`
    : `Online · ${pendingCount} queued`;
  const cameraDenied = cameraPermission?.status === 'denied';

  const handleSyncPress = () => {
    void gateQueue.queue.retry();
    setLastSyncedLabel(formatCurrentClock());
  };

  const handleSignOut = () => {
    setServerProfile(null);
    void authApi.logout().finally(() => {
      router.replace('/sign-in');
    });
  };

  return (
    <View style={styles.page}>
      <StatusBar style={statusBarStyle} />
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
              accessibilityLabel={`${displayFullName}, ${displayEmployeeId}. Open account security and reset password.`}
              style={({ pressed }) => [styles.identityCard, pressed && styles.cardPressed]}>
              <View style={styles.identityHeader}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{displayInitials}</Text>
                </View>
                <View style={styles.who}>
                  <Text style={styles.userName} numberOfLines={1}>
                    {displayFullName}
                  </Text>
                  <Text style={styles.employeeCode} numberOfLines={1}>
                    {displayEmployeeId}
                  </Text>
                  <View style={styles.chips}>
                    <StatusChip label={profile.roleLabel} status="neutral" />
                    <StatusChip label={profile.shiftStatus} status="success" dot />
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
                    {displayBranchShortName}
                  </Text>
                </View>
                <View style={styles.detailCol}>
                  <Text style={styles.fieldLabel} numberOfLines={1}>
                    {profile.stationLabel}
                  </Text>
                  <Text style={styles.detailValue} numberOfLines={1}>
                    {profile.stationValue}
                  </Text>
                </View>
                <View style={styles.detailCol}>
                  <Text style={styles.fieldLabel} numberOfLines={1}>
                    Shift
                  </Text>
                  <Text style={styles.detailValue} numberOfLines={1}>
                    {profile.shiftHours}
                  </Text>
                </View>
              </View>
            </Pressable>

            <View style={styles.statsRow}>
              <Pressable
                onPress={() => router.replace(profile.shipmentsRoute)}
                accessibilityRole="button"
                accessibilityLabel={`${displayStats.primary.label}: ${displayStats.primary.value}`}
                style={({ pressed }) => [styles.statCard, pressed && styles.cardPressed]}>
                <Text style={styles.fieldLabel} numberOfLines={1}>
                  {displayStats.primary.label}
                </Text>
                <Text style={styles.statValue}>{displayStats.primary.value}</Text>
              </Pressable>
              <Pressable
                onPress={() => router.replace(profile.shipmentsRoute)}
                accessibilityRole="button"
                accessibilityLabel={`${displayStats.secondary.label}: ${displayStats.secondary.value}`}
                style={({ pressed }) => [styles.statCard, pressed && styles.cardPressed]}>
                <Text style={styles.fieldLabel} numberOfLines={1}>
                  {displayStats.secondary.label}
                </Text>
                <Text style={styles.statValue}>{displayStats.secondary.value}</Text>
              </Pressable>
              <Pressable
                onPress={() => router.replace('/manager/alerts')}
                accessibilityRole="button"
                accessibilityLabel={`${displayStats.flagged.label}: ${displayStats.flagged.value}`}
                style={({ pressed }) => [
                  styles.statCard,
                  styles.statCardDanger,
                  pressed && styles.cardPressed,
                ]}>
                <Text style={[styles.fieldLabel, styles.dangerText]} numberOfLines={1}>
                  {displayStats.flagged.label}
                </Text>
                <Text style={[styles.statValue, styles.dangerText]}>
                  {displayStats.flagged.value}
                </Text>
              </Pressable>
            </View>

            <View style={styles.section}>
              <Text style={styles.fieldLabel}>Device &amp; sync</Text>
              <View style={styles.listCard}>
                <Pressable
                  onPress={() => router.push(profile.syncQueueRoute)}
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
                    status={isOffline ? 'warning' : 'success'}
                    dot
                  />
                </Pressable>

                <Pressable
                  onPress={handleSyncPress}
                  accessibilityRole="button"
                  accessibilityLabel={`Last synced ${lastSyncedLabel}. Tap to sync now.`}
                  style={({ pressed }) => [
                    styles.listRow,
                    profile.showCameraAccess && styles.listRowBorder,
                    pressed && styles.rowPressed,
                  ]}>
                  <Text style={styles.rowLabel}>Last synced</Text>
                  <Text style={styles.rowMutedValue}>{lastSyncedLabel}</Text>
                </Pressable>

                {profile.showCameraAccess ? (
                  <Pressable
                    onPress={() => {
                      if (cameraDenied) router.push('/gate/camera-blocked');
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Camera access: ${cameraDenied ? 'Blocked' : 'Allowed'}`}
                    style={({ pressed }) => [
                      styles.listRow,
                      pressed && cameraDenied && styles.rowPressed,
                    ]}>
                    <Text style={styles.rowLabel}>Camera access</Text>
                    <StatusChip
                      label={cameraDenied ? 'Blocked' : 'Allowed'}
                      status={cameraDenied ? 'warning' : 'success'}
                    />
                  </Pressable>
                ) : null}
              </View>
            </View>

            <View style={styles.section}>
              <Text style={styles.fieldLabel}>Preferences</Text>
              <View style={styles.listCard}>
                <Pressable
                  onPress={() => setRolePickerOpen(true)}
                  accessibilityRole="button"
                  accessibilityLabel={`Active role: ${profile.roleLabel}. Switch role.`}
                  style={({ pressed }) => [
                    styles.listRow,
                    styles.listRowBorder,
                    pressed && styles.rowPressed,
                  ]}>
                  <Text style={styles.rowLabel}>Active role</Text>
                  <Text style={styles.rowStrongValue}>{profile.roleLabel} ▾</Text>
                </Pressable>

                <Pressable
                  onPress={() => setAppearancePickerOpen(true)}
                  accessibilityRole="button"
                  accessibilityLabel={`Appearance: ${preferenceLabel}. Change theme.`}
                  style={({ pressed }) => [
                    styles.listRow,
                    styles.listRowBorder,
                    pressed && styles.rowPressed,
                  ]}>
                  <Text style={styles.rowLabel}>Appearance</Text>
                  <Text style={styles.rowStrongValue}>{preferenceLabel} ▾</Text>
                </Pressable>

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
                  accessibilityLabel={profile.soundPreferenceLabel}
                  aria-checked={scanSoundEnabled}
                  accessibilityState={{ checked: scanSoundEnabled }}
                  style={({ pressed }) => [styles.listRow, pressed && styles.rowPressed]}>
                  <Text style={styles.rowLabel}>{profile.soundPreferenceLabel}</Text>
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

      <OptionPickerModal
        visible={rolePickerOpen}
        title="Active role"
        options={ROLE_SWITCH_OPTIONS}
        selectedId={role}
        onSelect={(option) => setRole(option.id as AppRole)}
        onClose={() => setRolePickerOpen(false)}
      />

      <OptionPickerModal
        visible={appearancePickerOpen}
        title="Appearance"
        options={APPEARANCE_OPTIONS}
        selectedId={preference}
        onSelect={(option) => setPreference(option.id as ThemePreference)}
        onClose={() => setAppearancePickerOpen(false)}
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

const createStyles = (Palette: AppPalette) => ({
  page: {
    flex: 1,
    backgroundColor: Palette.bgPage,
  },
  scroll: {
    flex: 1,
  },
  content: {
    gap: 10,
    paddingBottom: 44,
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
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 14,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Palette.bgInverse,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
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
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: 6,
    paddingTop: 4,
  },
  divider: {
    height: 1.5,
    backgroundColor: Palette.bgSubtle,
  },
  detailsRow: {
    flexDirection: 'row' as const,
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
    textTransform: 'uppercase' as const,
    color: Palette.textMuted,
  },
  detailValue: {
    fontFamily: FontFamily.body,
    fontSize: 14,
    lineHeight: 17,
    color: Palette.textPrimary,
  },
  statsRow: {
    flexDirection: 'row' as const,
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
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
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
    justifyContent: 'center' as const,
  },
  toggleTrackOn: {
    backgroundColor: Palette.bgInverse,
    alignItems: 'flex-end' as const,
  },
  toggleTrackOff: {
    backgroundColor: Palette.borderDefault,
    alignItems: 'flex-start' as const,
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
