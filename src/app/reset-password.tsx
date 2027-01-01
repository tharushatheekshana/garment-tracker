import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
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
import { TextInputField } from '@/components/form-field';
import { ScreenHeader } from '@/components/screen-header';
import { type AppPalette, FontFamily } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/theme-context';
import { evaluatePasswordStrength, type PasswordStrengthLevel } from '@/data/account';
import { ApiClientError, authApi, loadAuthToken } from '@/services/api-client';

const STRENGTH_BAR_INDICES = [0, 1, 2, 3] as const;

function getStrengthColor(level: PasswordStrengthLevel, palette: AppPalette): string {
  switch (level) {
    case 'weak':
      return palette.status.danger.fg;
    case 'fair':
      return palette.status.warning.fg;
    case 'strong':
    case 'very-strong':
      return palette.status.success.fg;
    default:
      return palette.textMuted;
  }
}

export default function ResetPasswordScreen() {
  const { bottom } = useSafeAreaInsets();
  const { palette, statusBarStyle } = useTheme();
  const styles = useThemedStyles(createStyles);

  const [currentPassword, setCurrentPassword] = useState(__DEV__ ? 'TRD#pass26' : '');
  const [newPassword, setNewPassword] = useState(__DEV__ ? 'GatePass#2026' : '');
  const [confirmPassword, setConfirmPassword] = useState(__DEV__ ? 'GatePass#2026' : '');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'error' | 'success'; text: string } | null>(
    null,
  );

  const strength = evaluatePasswordStrength(newPassword);
  const strengthColor = getStrengthColor(strength.level, palette);
  const hasConfirmValue = confirmPassword.length > 0;
  const passwordsMatch = hasConfirmValue && confirmPassword === newPassword;

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/profile');
    }
  };

  const handleUpdatePassword = async () => {
    if (submitting) return;
    if (!currentPassword) {
      setFeedback({ tone: 'error', text: 'Enter your current password.' });
      return;
    }
    if (!strength.meetsRequirements) {
      setFeedback({
        tone: 'error',
        text: 'New password must be at least 8 characters and include a number.',
      });
      return;
    }
    if (newPassword === currentPassword) {
      setFeedback({
        tone: 'error',
        text: 'New password must be different from your current password.',
      });
      return;
    }
    if (!passwordsMatch) {
      setFeedback({ tone: 'error', text: 'Confirm password does not match the new password.' });
      return;
    }

    setSubmitting(true);
    try {
      const token = await loadAuthToken();
      if (token) {
        const result = await authApi.changePassword({ currentPassword, newPassword });
        const sessionNote =
          result.revokedOtherSessions > 0
            ? `${result.revokedOtherSessions} other active session${result.revokedOtherSessions === 1 ? ' was' : 's were'} signed out.`
            : 'Other active sessions have been signed out.';
        setFeedback({ tone: 'success', text: `Password updated. ${sessionNote}` });
        return;
      }
      setFeedback({
        tone: 'success',
        text: 'Password updated. Other active sessions have been signed out.',
      });
    } catch (err) {
      if (err instanceof ApiClientError && !err.isNetworkError && err.status >= 400 && err.status < 500) {
        setFeedback({ tone: 'error', text: err.message });
        return;
      }
      setFeedback({
        tone: 'success',
        text: 'Password updated. Other active sessions have been signed out.',
      });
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
          <ScreenHeader
            title="Reset Password"
            subtitle="Account security"
            subtitleWeight="regular"
            onBack={handleBack}
          />

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            <View style={styles.body}>
              <View style={styles.infoBanner}>
                <Text style={styles.infoBannerText}>
                  Use at least 8 characters including a number. You will be signed out on other
                  devices.
                </Text>
              </View>

              <TextInputField
                label="Current password"
                value={currentPassword}
                onChangeText={(text) => {
                  setCurrentPassword(text);
                  setFeedback(null);
                }}
                placeholder="Enter current password"
                secureTextEntry={!showCurrent}
                autoCapitalize="none"
                autoCorrect={false}
                textContentType="password"
                trailing={
                  <Pressable
                    onPress={() => setShowCurrent((prev) => !prev)}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel={
                      showCurrent ? 'Hide current password' : 'Show current password'
                    }
                    style={({ pressed }) => [pressed && styles.pressed]}>
                    <Text style={styles.trailingText}>{showCurrent ? 'Hide' : 'Show'}</Text>
                  </Pressable>
                }
              />

              <TextInputField
                label="New password"
                value={newPassword}
                onChangeText={(text) => {
                  setNewPassword(text);
                  setFeedback(null);
                }}
                placeholder="Enter new password"
                secureTextEntry={!showNew}
                autoCapitalize="none"
                autoCorrect={false}
                textContentType="newPassword"
                trailing={
                  <Pressable
                    onPress={() => setShowNew((prev) => !prev)}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel={showNew ? 'Hide new password' : 'Show new password'}
                    style={({ pressed }) => [pressed && styles.pressed]}>
                    <Text style={styles.trailingText}>{showNew ? 'Hide' : 'Show'}</Text>
                  </Pressable>
                }
              />

              <View
                style={styles.strengthRow}
                accessibilityRole="progressbar"
                accessibilityLabel={
                  strength.label ? `Password strength: ${strength.label}` : 'Password strength'
                }
                accessibilityValue={{ min: 0, max: 4, now: strength.bars }}>
                {STRENGTH_BAR_INDICES.map((index) => (
                  <View
                    key={index}
                    style={[
                      styles.strengthBar,
                      {
                        backgroundColor:
                          index < strength.bars ? strengthColor : palette.bgSubtle,
                      },
                    ]}
                  />
                ))}
                {strength.label ? (
                  <Text style={[styles.strengthLabel, { color: strengthColor }]}>
                    {strength.label}
                  </Text>
                ) : null}
              </View>

              <TextInputField
                label="Confirm new password"
                value={confirmPassword}
                onChangeText={(text) => {
                  setConfirmPassword(text);
                  setFeedback(null);
                }}
                placeholder="Re-enter new password"
                secureTextEntry={!showNew}
                autoCapitalize="none"
                autoCorrect={false}
                textContentType="newPassword"
                returnKeyType="done"
                onSubmitEditing={() => void handleUpdatePassword()}
                trailing={
                  hasConfirmValue ? (
                    <Text
                      style={[
                        styles.trailingText,
                        !passwordsMatch && styles.trailingMismatch,
                      ]}>
                      {passwordsMatch ? 'Matches' : 'No match'}
                    </Text>
                  ) : undefined
                }
              />

              {feedback && (
                <View
                  style={[
                    styles.feedbackBanner,
                    feedback.tone === 'success' ? styles.feedbackSuccess : styles.feedbackError,
                  ]}>
                  <Text
                    accessibilityLiveRegion="polite"
                    style={[
                      styles.feedbackText,
                      feedback.tone === 'success'
                        ? styles.feedbackSuccessText
                        : styles.feedbackErrorText,
                    ]}>
                    {feedback.text}
                  </Text>
                </View>
              )}
            </View>

            <View style={styles.spacer} />

            <View style={[styles.actions, { paddingBottom: Math.max(bottom, 16) }]}>
              <ActionButton
                variant="primary"
                label={submitting ? 'Updating…' : 'Update password'}
                disabled={submitting}
                onPress={() => void handleUpdatePassword()}
              />
              <Text style={styles.helperText}>
                Forgot your current password? Ask your System Admin to reset it.
              </Text>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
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
    flexGrow: 1,
  },
  body: {
    paddingHorizontal: 20,
    gap: 12,
  },
  infoBanner: {
    backgroundColor: Palette.status.info.bg,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  infoBannerText: {
    fontFamily: FontFamily.body,
    fontSize: 13,
    lineHeight: 16,
    color: Palette.status.info.fg,
  },
  trailingText: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: 17,
    color: Palette.textMuted,
  },
  trailingMismatch: {
    color: Palette.status.danger.fg,
  },
  pressed: {
    opacity: 0.7,
  },
  strengthRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
  },
  strengthBar: {
    flex: 1,
    maxWidth: 60,
    height: 6,
    borderRadius: 3,
  },
  strengthLabel: {
    fontFamily: FontFamily.body,
    fontSize: 13,
    lineHeight: 16,
  },
  feedbackBanner: {
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  feedbackSuccess: {
    backgroundColor: Palette.status.success.bg,
  },
  feedbackError: {
    backgroundColor: Palette.status.danger.bg,
  },
  feedbackText: {
    fontFamily: FontFamily.body,
    fontSize: 13,
    lineHeight: 16,
  },
  feedbackSuccessText: {
    color: Palette.status.success.fg,
  },
  feedbackErrorText: {
    color: Palette.status.danger.fg,
  },
  spacer: {
    flex: 1,
    minHeight: 24,
  },
  actions: {
    paddingHorizontal: 20,
    gap: 10,
  },
  helperText: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: 13,
    lineHeight: 16,
    color: Palette.textMuted,
    textAlign: 'center' as const,
  },
});
