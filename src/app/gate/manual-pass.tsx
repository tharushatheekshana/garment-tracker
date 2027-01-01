import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/action-button';
import { FieldLabel } from '@/components/form-field';
import { ScreenHeader } from '@/components/screen-header';
import { type AppPalette, FontFamily } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/theme-context';
import { useAccountPreferences } from '@/hooks/use-account-preferences';
import { gateApi, GateApiError } from '@/services/gate-api';

const KEYPAD_ROWS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['CLEAR', '0', 'BACKSPACE'],
] as const;

const MAX_DIGITS = 8;

function formatTransferId(digits: string): string {
  if (!digits) return 'TRF-';
  if (digits.length <= 4) return `TRF-${digits}`;
  return `TRF-${digits.slice(0, 4)}-${digits.slice(4, MAX_DIGITS)}`;
}

export default function ManualPassIdScreen() {
  const { bottom } = useSafeAreaInsets();
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const { isDark, palette } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { employeeId } = useAccountPreferences('gate');
  const [digits, setDigits] = useState('');
  const [busy, setBusy] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);

  const formattedId = formatTransferId(digits);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/gate/scanner');
    }
  };

  const handleKeyPress = (key: string) => {
    setLookupError(null);
    if (key === 'CLEAR') {
      setDigits('');
      return;
    }
    if (key === 'BACKSPACE') {
      setDigits((prev) => prev.slice(0, -1));
      return;
    }
    setDigits((prev) => (prev.length < MAX_DIGITS ? prev + key : prev));
  };

  const handleLookup = async () => {
    if (digits.length < 4 || busy) return;
    const scanMode = mode === 'entry' ? 'entry' : 'exit';
    const pathname = scanMode === 'entry' ? '/gate/entry-check' : '/gate/exit-check';
    setBusy(true);
    setLookupError(null);
    try {
      const result = await gateApi.lookup(formattedId, {
        mode: scanMode,
        officerId: employeeId,
        reason: 'damaged-qr',
      });
      if (!result.found) {
        setLookupError(`Transfer ${result.transferId} was not found.`);
        return;
      }
      if (result.shipment?.status === 'voided') {
        setLookupError('This gate pass has been voided. Do not admit or release the vehicle.');
        return;
      }
      router.push({
        pathname,
        params: {
          id: result.transferId,
          source: 'manual',
          ...(result.passToken ? { token: result.passToken } : {}),
          ...(result.shipment?.vehicle ? { vehicle: result.shipment.vehicle } : {}),
          ...(result.shipment?.sealNumber ? { seal: result.shipment.sealNumber } : {}),
        },
      });
    } catch (error) {
      if (error instanceof GateApiError) {
        setLookupError(error.message);
        return;
      }
      // Graceful offline fallback when the local API is unreachable.
      router.push({
        pathname,
        params: { id: formattedId, source: 'manual' },
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.page}>
      <SafeAreaView edges={['top']} style={styles.page}>
        <ScreenHeader
          title="Enter Pass ID"
          subtitle="Use only if the QR is damaged"
          subtitleWeight="regular"
          onBack={handleBack}
        />

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.body}
          showsVerticalScrollIndicator={false}>
          <View style={styles.fieldGroup}>
            <FieldLabel>Transfer ID</FieldLabel>
            <View style={styles.idInputBox}>
              <Text style={styles.idValue} numberOfLines={1}>
                {formattedId}
              </Text>
              <Pressable
                onPress={() => setDigits('')}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Clear transfer ID"
                style={({ pressed }) => [pressed && styles.pressed]}>
                <Text style={styles.clearInline}>Clear</Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.keypad}>
            {KEYPAD_ROWS.map((row, rowIndex) => (
              <View key={rowIndex} style={styles.keypadRow}>
                {row.map((key) => {
                  const isClear = key === 'CLEAR';
                  const isBackspace = key === 'BACKSPACE';
                  return (
                    <Pressable
                      key={key}
                      onPress={() => handleKeyPress(key)}
                      accessibilityRole="button"
                      accessibilityLabel={isBackspace ? 'Delete digit' : isClear ? 'Clear all' : `Digit ${key}`}
                      style={({ pressed }) => [styles.key, pressed && styles.keyPressed]}>
                      {isBackspace ? (
                        <Image
                          source={require('@/assets/images/gate/backspace.svg')}
                          style={styles.backspaceIcon}
                          tintColor={isDark ? palette.textPrimary : undefined}
                        />
                      ) : (
                        <Text style={[styles.keyText, isClear && styles.keyClearText]}>{key}</Text>
                      )}
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </View>

          {lookupError ? (
            <View style={styles.errorNote}>
              <Text style={styles.errorNoteText}>{lookupError}</Text>
            </View>
          ) : null}

          <View style={styles.warningNote}>
            <Text style={styles.warningText}>
              Manual entries are logged with your ID and checked by the security supervisor.
            </Text>
          </View>
        </ScrollView>

        <View style={[styles.footer, { paddingBottom: Math.max(bottom, 24) }]}>
          <ActionButton
            variant="primary"
            label={busy ? 'Looking up…' : 'Look up pass'}
            disabled={digits.length < 4 || busy}
            onPress={() => void handleLookup()}
          />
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
    gap: 12,
  },
  fieldGroup: {
    gap: 6,
  },
  idInputBox: {
    height: 56,
    backgroundColor: Palette.bgSurface,
    borderWidth: 2,
    borderColor: Palette.borderInput,
    borderRadius: 12,
    paddingHorizontal: 14,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 10,
  },
  idValue: {
    flex: 1,
    fontFamily: FontFamily.mono,
    fontSize: 14,
    color: Palette.textPrimary,
  },
  clearInline: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: 17,
    color: Palette.textMuted,
  },
  pressed: {
    opacity: 0.7,
  },
  keypad: {
    gap: 8,
  },
  keypadRow: {
    flexDirection: 'row' as const,
    gap: 8,
  },
  key: {
    flex: 1,
    height: 58,
    backgroundColor: Palette.bgSurface,
    borderWidth: 1.6,
    borderColor: Palette.borderStrong,
    borderRadius: 14,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  keyPressed: {
    backgroundColor: Palette.status.neutral.bg,
  },
  keyText: {
    fontFamily: FontFamily.display,
    fontSize: 28,
    letterSpacing: 0.8,
    textTransform: 'uppercase' as const,
    color: Palette.textPrimary,
  },
  keyClearText: {
    fontSize: 18,
  },
  backspaceIcon: {
    width: 26,
    height: 26,
  },
  errorNote: {
    backgroundColor: Palette.status.danger.bg,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  errorNoteText: {
    fontFamily: FontFamily.body,
    fontSize: 13,
    color: Palette.status.danger.fg,
  },
  warningNote: {
    backgroundColor: Palette.status.warning.bg,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  warningText: {
    fontFamily: FontFamily.body,
    fontSize: 13,
    color: Palette.status.warning.fg,
  },
  footer: {
    paddingTop: 12,
    paddingHorizontal: 20,
  },
});
