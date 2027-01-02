import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/action-button';
import { FieldLabel, TextInputField } from '@/components/form-field';
import { ScreenHeader } from '@/components/screen-header';
import { type AppPalette, FontFamily } from '@/constants/theme';
import { useThemedStyles } from '@/contexts/theme-context';
import { findDispatchTransfer } from '@/data/dispatch-transfers';
import { dispatchApi } from '@/services/dispatch-api';

const REASONS = [
  'Wrong piece count or size breakdown',
  'Vehicle or driver changed',
  'Duplicate gate pass created',
  'Consignment held by merchandiser',
] as const;

export default function CancelDispatchScreen() {
  const styles = useThemedStyles(createStyles);
  const { bottom } = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const transfer = findDispatchTransfer(id ?? 'TRF-2610-0421');

  const [selectedReason, setSelectedReason] = useState<string>(REASONS[0]);
  const [note, setNote] = useState('');

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/dispatch/my-dispatches');
    }
  };

  return (
    <View style={styles.page}>
      <SafeAreaView edges={['top']} style={styles.page}>
        <ScreenHeader
          title="Void Dispatch Pass"
          subtitle="Action cannot be undone"
          subtitleWeight="regular"
          onBack={handleBack}
        />

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.body}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <View style={styles.hero}>
            <View style={styles.dangerCircle}>
              <Text style={styles.dangerGlyph}>✕</Text>
            </View>
            <Text style={styles.heroTitle}>CANCEL {transfer.id}?</Text>
            <Text style={styles.heroSubtitle}>
              {transfer.destinationShort} · {transfer.pieces.toLocaleString('en-US')} pcs ·{' '}
              {transfer.vehicleReg}. Select a reason to invalidate this Master QR pass.
            </Text>
          </View>

          <View style={styles.section}>
            <FieldLabel>Reason for cancellation</FieldLabel>
            {REASONS.map((reason) => {
              const active = selectedReason === reason;
              return (
                <Pressable
                  key={reason}
                  onPress={() => setSelectedReason(reason)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active }}
                  style={({ pressed }) => [
                    styles.reasonRow,
                    active && styles.reasonRowActive,
                    pressed && styles.pressed,
                  ]}>
                  <View style={[styles.radio, active && styles.radioActive]}>
                    {active && <View style={styles.radioDot} />}
                  </View>
                  <Text style={[styles.reasonText, active && styles.reasonTextActive]}>
                    {reason}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <TextInputField
            label="Note for supervisor (optional)"
            value={note}
            onChangeText={setNote}
            placeholder="e.g. Recounted 580 pcs, re-issuing"
          />

          <View style={styles.warningBanner}>
            <Text style={styles.warningText}>
              Voided passes are logged under your officer ID and rejected if scanned at the Main
              Gate.
            </Text>
          </View>
        </ScrollView>

        <View style={[styles.footer, { paddingBottom: Math.max(bottom, 24) }]}>
          <ActionButton
            variant="danger"
            label="Confirm void pass"
            onPress={async () => {
              try {
                await dispatchApi.cancelDispatch(transfer.id, {
                  reason: selectedReason,
                  note: note.trim() || undefined,
                });
              } catch {
                // Proceed even if backend is offline.
              }
              router.replace('/dispatch/my-dispatches');
            }}
          />
          <ActionButton variant="outline" label="Keep active pass" onPress={handleBack} />
        </View>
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
  body: {
    paddingHorizontal: 20,
    paddingBottom: 16,
    gap: 14,
  },
  hero: {
    alignItems: 'center' as const,
    paddingTop: 4,
    gap: 8,
  },
  dangerCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Palette.bgDangerSolid,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  dangerGlyph: {
    fontFamily: FontFamily.body,
    fontSize: 24,
    color: Palette.textOnDanger,
  },
  heroTitle: {
    fontFamily: FontFamily.display,
    fontSize: 26,
    color: Palette.status.danger.fg,
    textAlign: 'center' as const,
  },
  heroSubtitle: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: 13,
    color: Palette.textMuted,
    textAlign: 'center' as const,
    paddingHorizontal: 8,
  },
  section: {
    gap: 8,
  },
  reasonRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 10,
    backgroundColor: Palette.bgSurface,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  reasonRowActive: {
    backgroundColor: Palette.bgRowFlagged,
    borderWidth: 1.5,
    borderColor: Palette.status.danger.fg,
  },
  radio: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: Palette.borderDefault,
    backgroundColor: Palette.bgSurface,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  radioActive: {
    backgroundColor: Palette.bgDangerSolid,
    borderColor: Palette.bgDangerSolid,
  },
  radioDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Palette.textOnDanger,
  },
  reasonText: {
    flex: 1,
    fontFamily: FontFamily.bodyRegular,
    fontSize: 13,
    color: Palette.textPrimary,
  },
  reasonTextActive: {
    fontFamily: FontFamily.body,
    color: Palette.status.danger.fg,
  },
  warningBanner: {
    backgroundColor: Palette.status.warning.bg,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  warningText: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: 12,
    color: Palette.status.warning.fg,
  },
  footer: {
    paddingTop: 12,
    paddingHorizontal: 20,
    gap: 10,
  },
  pressed: {
    opacity: 0.85,
  },
});
