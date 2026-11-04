import { Image } from 'expo-image';
import { router } from 'expo-router';
import { type ComponentRef, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/action-button';
import { FieldLabel, SelectField, TextInputField } from '@/components/form-field';
import { OptionPickerModal, type PickerOption } from '@/components/option-picker-modal';
import { FontFamily, Palette } from '@/constants/theme';

const SIZES = ['XS', 'S', 'M', 'L', 'XL'] as const;
type GarmentSize = (typeof SIZES)[number];

// shortcut: static sample options matching the Figma mock; replace with master-data APIs.
const DESTINATION_OPTIONS: readonly PickerOption[] = [
  { id: 'washing-katunayake', label: 'Washing Plant – Katunayake' },
  { id: 'embroidery-biyagama', label: 'Embroidery Sub. – Biyagama' },
  { id: 'finishing-kandy', label: 'Finishing Plant – Kandy' },
  { id: 'printing-ekala', label: 'Printing Unit – Ekala' },
];

const COLOUR_OPTIONS: readonly (PickerOption & { swatchColor: string })[] = [
  { id: 'navy', label: 'Navy', swatchColor: '#1e3a5f' },
  { id: 'charcoal', label: 'Charcoal', swatchColor: '#2b3038' },
  { id: 'olive', label: 'Olive', swatchColor: '#4b5a3c' },
  { id: 'crimson', label: 'Crimson', swatchColor: '#a6262c' },
  { id: 'ivory', label: 'Ivory', swatchColor: '#eceae3' },
];

const DRIVER_OPTIONS: readonly PickerOption[] = [
  { id: 'nimal', label: 'Nimal Perera · 077 123 4567' },
  { id: 'kasun', label: 'Kasun Silva · 071 845 2210' },
  { id: 'ruwan', label: 'Ruwan Bandara · 076 309 8841' },
];

type ActivePicker = 'destination' | 'colour' | 'driver' | null;

export default function NewDispatchScreen() {
  const { bottom } = useSafeAreaInsets();
  const [destination, setDestination] = useState<PickerOption>(DESTINATION_OPTIONS[0]);
  const [styleNo, setStyleNo] = useState('ST-7781');
  const [colour, setColour] = useState(COLOUR_OPTIONS[0]);
  const [sizes, setSizes] = useState<Record<GarmentSize, string>>({
    XS: '150',
    S: '350',
    M: '500',
    L: '350',
    XL: '150',
  });
  const [activeSize, setActiveSize] = useState<GarmentSize>('M');
  const [vehicleReg, setVehicleReg] = useState('WP LB-4521');
  const [bundles, setBundles] = useState('30');
  const [driver, setDriver] = useState<PickerOption>(DRIVER_OPTIONS[0]);
  const [activePicker, setActivePicker] = useState<ActivePicker>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [passGenerated, setPassGenerated] = useState(false);

  const sizeInputRefs = useRef<Partial<Record<GarmentSize, ComponentRef<typeof TextInput> | null>>>({});

  const totalPieces = SIZES.reduce((sum, size) => sum + (parseInt(sizes[size], 10) || 0), 0);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  };

  const handleSizeChange = (size: GarmentSize, raw: string) => {
    const digitsOnly = raw.replace(/[^0-9]/g, '');
    setSizes((prev) => ({ ...prev, [size]: digitsOnly }));
    setValidationError(null);
  };

  const handleGenerateGatePass = () => {
    if (!styleNo.trim()) {
      setValidationError('Enter a style number to generate a gate pass.');
      return;
    }
    if (totalPieces <= 0) {
      setValidationError('Enter at least one piece in the size breakdown.');
      return;
    }
    if (!vehicleReg.trim()) {
      setValidationError('Enter a vehicle registration number.');
      return;
    }
    setValidationError(null);
    setPassGenerated(true);
  };

  return (
    <View style={styles.page}>
      <SafeAreaView edges={['top']} style={styles.page}>
        <KeyboardAvoidingView
          style={styles.page}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.header}>
            <Pressable
              onPress={handleBack}
              accessibilityRole="button"
              accessibilityLabel="Go back"
              style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}>
              <Image source={require('@/assets/images/dispatch/back.svg')} style={styles.backIcon} />
            </Pressable>
            <View style={styles.headerText}>
              <Text style={styles.heading} numberOfLines={1}>
                New Dispatch
              </Text>
              <Text style={styles.subheading} numberOfLines={1}>
                Step 1 of 2 · Consignment
              </Text>
            </View>
          </View>

          <View style={styles.progressBar} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 2, now: 1 }}>
            <View style={[styles.progressSegment, styles.progressActive]} />
            <View style={[styles.progressSegment, styles.progressInactive]} />
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.form}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            <SelectField
              label="Destination branch"
              value={destination.label}
              onPress={() => setActivePicker('destination')}
            />

            <View style={styles.styleColourRow}>
              <TextInputField
                label="Style no."
                value={styleNo}
                onChangeText={(text) => {
                  setStyleNo(text);
                  setValidationError(null);
                }}
                autoCapitalize="characters"
                autoCorrect={false}
                containerStyle={styles.styleCol}
              />
              <SelectField
                label="Colour"
                value={colour.label}
                showTrailing={false}
                onPress={() => setActivePicker('colour')}
                containerStyle={styles.colourCol}
                leading={
                  <View style={styles.swatchSlot}>
                    <View style={[styles.swatch, { backgroundColor: colour.swatchColor }]} />
                  </View>
                }
              />
            </View>

            <View style={styles.sizeSection}>
              <FieldLabel>Size breakdown (pcs)</FieldLabel>
              <View style={styles.sizeGrid}>
                {SIZES.map((size) => {
                  const isActive = activeSize === size;
                  return (
                    <Pressable
                      key={size}
                      onPress={() => {
                        setActiveSize(size);
                        sizeInputRefs.current[size]?.focus();
                      }}
                      style={[styles.sizeCard, isActive && styles.sizeCardActive]}>
                      <Text style={styles.sizeLabel}>{size}</Text>
                      <TextInput
                        ref={(node) => {
                          sizeInputRefs.current[size] = node;
                        }}
                        value={sizes[size]}
                        onFocus={() => setActiveSize(size)}
                        onChangeText={(text) => handleSizeChange(size, text)}
                        keyboardType="number-pad"
                        selectTextOnFocus
                        maxLength={5}
                        accessibilityLabel={`Size ${size} pieces`}
                        style={[styles.sizeValue, Platform.OS === 'web' && styles.webInput]}
                      />
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.totalCard}>
              <Text style={styles.totalLabel}>Total pieces</Text>
              <Text style={styles.totalValue}>{totalPieces.toLocaleString('en-US')}</Text>
            </View>

            <View style={styles.equalRow}>
              <TextInputField
                label="Vehicle reg."
                value={vehicleReg}
                onChangeText={(text) => {
                  setVehicleReg(text);
                  setValidationError(null);
                }}
                autoCapitalize="characters"
                autoCorrect={false}
                containerStyle={styles.halfCol}
              />
              <TextInputField
                label="Bundles"
                value={bundles}
                onChangeText={(text) => setBundles(text.replace(/[^0-9]/g, ''))}
                keyboardType="number-pad"
                maxLength={4}
                containerStyle={styles.halfCol}
              />
            </View>

            <SelectField
              label="Driver"
              value={driver.label}
              onPress={() => setActivePicker('driver')}
              leading={
                <Image
                  source={require('@/assets/images/dispatch/person.svg')}
                  style={styles.driverIcon}
                />
              }
            />

            {validationError && <Text style={styles.errorText}>{validationError}</Text>}
          </ScrollView>

          <View style={[styles.footer, { paddingBottom: Math.max(bottom, 40) }]}>
            <ActionButton label="Generate gate pass →" onPress={handleGenerateGatePass} />
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>

      <OptionPickerModal
        visible={activePicker === 'destination'}
        title="Destination branch"
        options={DESTINATION_OPTIONS}
        selectedId={destination.id}
        onSelect={setDestination}
        onClose={() => setActivePicker(null)}
      />

      <OptionPickerModal
        visible={activePicker === 'colour'}
        title="Garment colour"
        options={COLOUR_OPTIONS}
        selectedId={colour.id}
        onSelect={(opt) => {
          const match = COLOUR_OPTIONS.find((c) => c.id === opt.id);
          if (match) setColour(match);
        }}
        onClose={() => setActivePicker(null)}
      />

      <OptionPickerModal
        visible={activePicker === 'driver'}
        title="Assign driver"
        options={DRIVER_OPTIONS}
        selectedId={driver.id}
        onSelect={setDriver}
        onClose={() => setActivePicker(null)}
      />

      <Modal
        visible={passGenerated}
        transparent
        animationType="fade"
        onRequestClose={() => setPassGenerated(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setPassGenerated(false)}>
          <Pressable style={styles.summaryCard} onPress={(e) => e.stopPropagation()}>
            <Text style={styles.summaryEyebrow}>Step 2 preview · Consignment locked</Text>
            <Text style={styles.summaryHeading}>Gate Pass Ready</Text>
            <View style={styles.summaryRows}>
              <SummaryRow label="Destination" value={destination.label} />
              <SummaryRow label="Style / Colour" value={`${styleNo.trim()} · ${colour.label}`} />
              <SummaryRow
                label="Quantity"
                value={`${totalPieces.toLocaleString('en-US')} pcs · ${bundles || '0'} bundles`}
              />
              <SummaryRow label="Vehicle" value={vehicleReg.trim()} />
              <SummaryRow label="Driver" value={driver.label} />
            </View>
            <View style={styles.summaryActions}>
              <Pressable
                onPress={() => setPassGenerated(false)}
                accessibilityRole="button"
                style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}>
                <Text style={styles.secondaryButtonText}>Edit details</Text>
              </Pressable>
              <ActionButton
                label="Back to home"
                onPress={() => {
                  setPassGenerated(false);
                  handleBack();
                }}
              />
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.summaryRow}>
      <Text style={styles.summaryRowLabel}>{label}</Text>
      <Text style={styles.summaryRowValue} numberOfLines={1}>
        {value}
      </Text>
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
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 14,
  },
  backButton: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: Palette.bgSurface,
    borderWidth: 1.6,
    borderColor: Palette.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backIcon: {
    width: 22,
    height: 22,
  },
  pressed: {
    opacity: 0.8,
  },
  headerText: {
    flex: 1,
  },
  heading: {
    fontFamily: FontFamily.display,
    fontSize: 24,
    lineHeight: 28.8,
    letterSpacing: 0.3,
    color: Palette.textPrimary,
  },
  subheading: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: 13,
    color: Palette.textMuted,
  },
  progressBar: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 20,
    height: 6,
  },
  progressSegment: {
    flex: 1,
    height: 6,
    borderRadius: 3,
  },
  progressActive: {
    backgroundColor: Palette.bgInverse,
  },
  progressInactive: {
    backgroundColor: Palette.borderDefault,
  },
  scroll: {
    flex: 1,
  },
  form: {
    paddingTop: 18,
    paddingHorizontal: 20,
    paddingBottom: 16,
    gap: 14,
  },
  styleColourRow: {
    flexDirection: 'row',
    gap: 10,
  },
  styleCol: {
    flex: 13,
  },
  colourCol: {
    flex: 10,
  },
  swatchSlot: {
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatch: {
    width: 18,
    height: 18,
    borderRadius: 5,
  },
  sizeSection: {
    gap: 6,
  },
  sizeGrid: {
    flexDirection: 'row',
    gap: 6,
  },
  sizeCard: {
    flex: 1,
    minHeight: 58,
    paddingVertical: 8,
    paddingHorizontal: 2,
    borderRadius: 14,
    backgroundColor: Palette.bgSurface,
    borderWidth: 0.8,
    borderColor: Palette.borderDefault,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sizeCardActive: {
    borderWidth: 1.6,
    borderColor: Palette.borderStrong,
  },
  sizeLabel: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    letterSpacing: 0.9,
    textTransform: 'uppercase',
    color: Palette.textMuted,
    textAlign: 'center',
  },
  sizeValue: {
    width: '100%',
    fontFamily: FontFamily.display,
    fontSize: 20,
    color: Palette.textPrimary,
    textAlign: 'center',
    paddingVertical: 0,
    paddingHorizontal: 0,
  },
  webInput: {
    outlineWidth: 0,
  },
  totalCard: {
    backgroundColor: Palette.bgInverse,
    borderRadius: 14,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  totalLabel: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    letterSpacing: 0.9,
    textTransform: 'uppercase',
    color: Palette.textOnInverseMuted,
  },
  totalValue: {
    fontFamily: FontFamily.display,
    fontSize: 38,
    lineHeight: 38,
    color: Palette.textAccent,
  },
  equalRow: {
    flexDirection: 'row',
    gap: 10,
  },
  halfCol: {
    flex: 1,
  },
  driverIcon: {
    width: 20,
    height: 20,
  },
  errorText: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: 13,
    color: Palette.status.danger.fg,
  },
  footer: {
    paddingTop: 12,
    paddingHorizontal: 20,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: Palette.backdrop,
    justifyContent: 'center',
    padding: 20,
  },
  summaryCard: {
    backgroundColor: Palette.bgPage,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: Palette.borderStrong,
    padding: 20,
    gap: 14,
  },
  summaryEyebrow: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    letterSpacing: 0.9,
    textTransform: 'uppercase',
    color: Palette.textMuted,
  },
  summaryHeading: {
    fontFamily: FontFamily.display,
    fontSize: 28,
    lineHeight: 28,
    textTransform: 'uppercase',
    color: Palette.textPrimary,
  },
  summaryRows: {
    backgroundColor: Palette.bgSurface,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: Palette.borderDefault,
    padding: 14,
    gap: 10,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  summaryRowLabel: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: Palette.textMuted,
  },
  summaryRowValue: {
    flex: 1,
    textAlign: 'right',
    fontFamily: FontFamily.bodySemiBold,
    fontSize: 14,
    color: Palette.textPrimary,
  },
  summaryActions: {
    gap: 10,
  },
  secondaryButton: {
    height: 48,
    borderRadius: 12,
    borderWidth: 1.6,
    borderColor: Palette.borderStrong,
    backgroundColor: Palette.bgSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButtonText: {
    fontFamily: FontFamily.display,
    fontSize: 17,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: Palette.textPrimary,
  },
});
