import { Image } from 'expo-image';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/action-button';
import { SelectField, TextInputField } from '@/components/form-field';
import { OptionPickerModal, type PickerOption } from '@/components/option-picker-modal';
import { type AppPalette, FontFamily } from '@/constants/theme';
import { useRole } from '@/contexts/role-context';
import { useTheme, useThemedStyles } from '@/contexts/theme-context';
import { ROLE_PROFILES, SIGN_IN_BRANCH_OPTIONS } from '@/data/account';
import {
  refreshServerProfile,
  saveAccountState,
  setServerUser,
  useAccountPreferences,
} from '@/hooks/use-account-preferences';
import { ApiClientError, authApi, branchesApi } from '@/services/api-client';

export default function SignInScreen() {
  const { bottom } = useSafeAreaInsets();
  const { role, setRole } = useRole();
  const { palette, statusBarStyle } = useTheme();
  const styles = useThemedStyles(createStyles);
  const {
    profile,
    employeeId: initialEmployeeId,
    branch: initialBranch,
    updateSignIn,
  } = useAccountPreferences(role);

  const [employeeId, setEmployeeId] = useState(__DEV__ ? initialEmployeeId : '');
  const [password, setPassword] = useState(__DEV__ ? 'TRD#pass26' : '');
  const [showPassword, setShowPassword] = useState(false);
  const [branchOptions, setBranchOptions] = useState<readonly PickerOption[]>(SIGN_IN_BRANCH_OPTIONS);
  const [branch, setBranch] = useState<PickerOption>(initialBranch);
  const [branchPickerOpen, setBranchPickerOpen] = useState(false);
  const [forgotHint, setForgotHint] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void branchesApi
      .list()
      .then(({ branches }) => {
        if (!active || branches.length === 0) return;
        const nextOptions = branches.map((item) => ({ id: item.id, label: item.name }));
        setBranchOptions(nextOptions);
        setBranch((current) => nextOptions.find((item) => item.id === current.id) ?? nextOptions[0]);
      })
      .catch(() => {
        // Offline or static preview: keep bundled SIGN_IN_BRANCH_OPTIONS.
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSignIn = async () => {
    if (submitting) return;
    const trimmedId = employeeId.trim();
    if (!trimmedId) {
      setError('Enter your Employee ID to sign in.');
      return;
    }
    if (!password) {
      setError('Enter your password to sign in.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const response = await authApi.login({
        employeeId: trimmedId,
        password,
        branchId: branch.id,
        deviceLabel: `TrendyPass ${Platform.OS}`,
      });
      const matchedBranch =
        branchOptions.find((item) => item.id === response.user.branchId) ?? branch;
      setRole(response.user.role);
      setServerUser(response.user);
      updateSignIn(response.user.employeeId, matchedBranch, response.user.role);
      void saveAccountState({
        languageId: response.user.languageId,
        scanSoundEnabled: response.user.scanSoundEnabled,
      });
      void refreshServerProfile();
      router.replace(ROLE_PROFILES[response.user.role].homeRoute);
    } catch (err) {
      if (err instanceof ApiClientError && !err.isNetworkError && err.status >= 400 && err.status < 500) {
        setError(err.message);
        return;
      }
      if (!__DEV__) {
        setError('Unable to reach the TrendyPass server. Check your connection and try again.');
        return;
      }
      // Graceful offline/static-preview fallback in development when the API host is unreachable.
      updateSignIn(trimmedId, branch, role);
      router.replace(profile.homeRoute);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.page}>
      <StatusBar style={statusBarStyle} />
      <SafeAreaView edges={['top']} style={styles.page}>
        <KeyboardAvoidingView
          style={styles.page}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            <View style={styles.brandBox}>
              <Image
                source={require('@/assets/images/account/brand-mark.svg')}
                style={styles.brandIcon}
                contentFit="contain"
              />
            </View>

            <View style={styles.headingWrap}>
              <Text accessibilityRole="header" style={styles.heading}>
                TrendyPass
              </Text>
            </View>

            <View style={styles.subtitleWrap}>
              <Text style={styles.subtitle}>Inter-branch garment gate pass</Text>
            </View>

            <TextInputField
              label="Employee ID"
              value={employeeId}
              onChangeText={(text) => {
                setEmployeeId(text);
                setError(null);
              }}
              placeholder="e.g. TRD-04217"
              autoCapitalize="characters"
              autoCorrect={false}
              returnKeyType="next"
              containerStyle={styles.firstField}
            />

            <TextInputField
              label="Password"
              value={password}
              onChangeText={(text) => {
                setPassword(text);
                setError(null);
              }}
              placeholder="Enter password"
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoCorrect={false}
              textContentType="password"
              returnKeyType="done"
              onSubmitEditing={() => void handleSignIn()}
              containerStyle={styles.field}
              trailing={
                <Pressable
                  onPress={() => setShowPassword((prev) => !prev)}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                  style={({ pressed }) => [pressed && styles.pressed]}>
                  <Text style={styles.trailingAction}>{showPassword ? 'Hide' : 'Show'}</Text>
                </Pressable>
              }
            />

            <SelectField
              label="Signing in at"
              value={branch.label}
              onPress={() => setBranchPickerOpen(true)}
              containerStyle={styles.field}
              leading={
                <Image
                  source={require('@/assets/images/account/building.svg')}
                  style={styles.buildingIcon}
                  tintColor={palette.textMuted}
                />
              }
            />

            <View style={styles.forgotRow}>
              <Pressable
                onPress={() => setForgotHint((prev) => !prev)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Forgot password"
                style={({ pressed }) => [pressed && styles.pressed]}>
                <Text style={styles.forgotLink}>Forgot password?</Text>
              </Pressable>
            </View>

            {forgotHint && (
              <View style={styles.forgotBanner}>
                <Text style={styles.forgotBannerText}>
                  Contact your Site Admin with your Employee ID to receive a one-time reset code.
                </Text>
              </View>
            )}

            {error && (
              <Text accessibilityLiveRegion="polite" style={styles.errorText}>
                {error}
              </Text>
            )}

            <View style={[styles.footer, { paddingBottom: Math.max(bottom, 44) }]}>
              <ActionButton
                variant="primary"
                label={submitting ? 'Signing in…' : 'Sign in'}
                disabled={submitting}
                onPress={() => void handleSignIn()}
              />
              <View style={styles.securityRow}>
                <Image
                  source={require('@/assets/images/account/lock.svg')}
                  style={styles.lockIcon}
                  tintColor={palette.textMuted}
                />
                <Text style={styles.securityText}>Secured with role-based access</Text>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>

      <OptionPickerModal
        visible={branchPickerOpen}
        title="Signing in at"
        options={branchOptions}
        selectedId={branch.id}
        onSelect={setBranch}
        onClose={() => setBranchPickerOpen(false)}
      />
    </View>
  );
}

const createStyles = (Palette: AppPalette, isDark: boolean) => ({
  page: {
    flex: 1,
    backgroundColor: Palette.bgPage,
  },
  scroll: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    paddingTop: 36,
    paddingHorizontal: 20,
  },
  brandBox: {
    width: 72,
    height: 72,
    borderRadius: 18,
    backgroundColor: isDark ? '#15161C' : '#101317',
    borderWidth: 1.5,
    borderColor: isDark ? Palette.borderDefault : '#101317',
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  brandIcon: {
    width: 56,
    height: 56,
  },
  headingWrap: {
    paddingTop: 24,
  },
  heading: {
    fontFamily: FontFamily.display,
    fontSize: 40,
    lineHeight: 44,
    color: Palette.textPrimary,
  },
  subtitleWrap: {
    paddingTop: 6,
  },
  subtitle: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: 17,
    lineHeight: 20,
    color: Palette.textMuted,
  },
  firstField: {
    paddingTop: 36,
  },
  field: {
    paddingTop: 16,
  },
  trailingAction: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: 17,
    color: Palette.textMuted,
  },
  buildingIcon: {
    width: 20,
    height: 20,
  },
  forgotRow: {
    paddingTop: 14,
    alignItems: 'flex-end' as const,
  },
  forgotLink: {
    fontFamily: FontFamily.body,
    fontSize: 13,
    lineHeight: 16,
    color: Palette.textSecondary,
    textDecorationLine: 'underline' as const,
  },
  forgotBanner: {
    marginTop: 12,
    backgroundColor: Palette.status.info.bg,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  forgotBannerText: {
    fontFamily: FontFamily.body,
    fontSize: 13,
    lineHeight: 16,
    color: Palette.status.info.fg,
  },
  pressed: {
    opacity: 0.7,
  },
  errorText: {
    paddingTop: 12,
    fontFamily: FontFamily.bodySemiBold,
    fontSize: 13,
    color: Palette.status.danger.fg,
  },
  footer: {
    flex: 1,
    justifyContent: 'flex-end' as const,
    paddingTop: 24,
    gap: 14,
  },
  securityRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: 6,
  },
  lockIcon: {
    width: 14,
    height: 14,
  },
  securityText: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: 14,
    lineHeight: 17,
    color: Palette.textMuted,
  },
});
