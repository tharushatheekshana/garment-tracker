import { Image } from 'expo-image';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/action-button';
import { SelectField, TextInputField } from '@/components/form-field';
import { OptionPickerModal, type PickerOption } from '@/components/option-picker-modal';
import { FontFamily, Palette } from '@/constants/theme';
import { useRole } from '@/contexts/role-context';
import { SIGN_IN_BRANCH_OPTIONS } from '@/data/account';
import { useAccountPreferences } from '@/hooks/use-account-preferences';

export default function SignInScreen() {
  const { bottom } = useSafeAreaInsets();
  const { role } = useRole();
  const {
    profile,
    employeeId: initialEmployeeId,
    branch: initialBranch,
    updateSignIn,
  } = useAccountPreferences(role);

  const [employeeId, setEmployeeId] = useState(initialEmployeeId);
  const [password, setPassword] = useState('TRD#pass26');
  const [showPassword, setShowPassword] = useState(false);
  const [branch, setBranch] = useState<PickerOption>(initialBranch);
  const [branchPickerOpen, setBranchPickerOpen] = useState(false);
  const [forgotHint, setForgotHint] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSignIn = () => {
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
    updateSignIn(trimmedId, branch, role);
    router.replace(profile.homeRoute);
  };

  return (
    <View style={styles.page}>
      <StatusBar style="dark" />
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
                source={require('@/assets/images/account/brand-qr.svg')}
                style={styles.brandIcon}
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
              onSubmitEditing={handleSignIn}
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
              <ActionButton variant="primary" label="Sign in" onPress={handleSignIn} />
              <View style={styles.securityRow}>
                <Image
                  source={require('@/assets/images/account/lock.svg')}
                  style={styles.lockIcon}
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
        options={SIGN_IN_BRANCH_OPTIONS}
        selectedId={branch.id}
        onSelect={setBranch}
        onClose={() => setBranchPickerOpen(false)}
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
    flexGrow: 1,
    paddingTop: 36,
    paddingHorizontal: 20,
  },
  brandBox: {
    width: 72,
    height: 72,
    borderRadius: 20,
    backgroundColor: Palette.bgAccent,
    borderWidth: 2.4,
    borderColor: Palette.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandIcon: {
    width: 38,
    height: 38,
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
    alignItems: 'flex-end',
  },
  forgotLink: {
    fontFamily: FontFamily.body,
    fontSize: 13,
    lineHeight: 16,
    color: Palette.textSecondary,
    textDecorationLine: 'underline',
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
    justifyContent: 'flex-end',
    paddingTop: 24,
    gap: 14,
  },
  securityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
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
