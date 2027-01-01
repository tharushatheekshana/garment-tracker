import { Modal, Pressable, ScrollView, Text, View } from 'react-native';

import { type AppPalette, FontFamily } from '@/constants/theme';
import { useThemedStyles } from '@/contexts/theme-context';

export type PickerOption = {
  id: string;
  label: string;
  swatchColor?: string;
};

type OptionPickerModalProps = {
  visible: boolean;
  title: string;
  options: readonly PickerOption[];
  selectedId: string;
  onSelect: (option: PickerOption) => void;
  onClose: () => void;
};

export function OptionPickerModal({
  visible,
  title,
  options,
  selectedId,
  onSelect,
  onClose,
}: OptionPickerModalProps) {
  const styles = useThemedStyles(createStyles);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
          <View style={styles.header}>
            <Text style={styles.title}>{title}</Text>
            <Pressable
              onPress={onClose}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Close picker">
              <Text style={styles.closeText}>Close</Text>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.list}>
            {options.map((option) => {
              const selected = option.id === selectedId;
              return (
                <Pressable
                  key={option.id}
                  onPress={() => {
                    onSelect(option);
                    onClose();
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  style={({ pressed }) => [
                    styles.option,
                    selected && styles.optionSelected,
                    pressed && styles.optionPressed,
                  ]}>
                  {option.swatchColor && (
                    <View style={styles.swatchSlot}>
                      <View style={[styles.swatch, { backgroundColor: option.swatchColor }]} />
                    </View>
                  )}
                  <Text style={styles.optionLabel} numberOfLines={1}>
                    {option.label}
                  </Text>
                  {selected && <View style={styles.selectedDot} />}
                </Pressable>
              );
            })}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const createStyles = (Palette: AppPalette) => ({
  backdrop: {
    flex: 1,
    backgroundColor: Palette.backdrop,
    justifyContent: 'flex-end' as const,
    padding: 16,
  },
  sheet: {
    backgroundColor: Palette.bgPage,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: Palette.borderStrong,
    padding: 18,
    maxHeight: '70%' as const,
    gap: 12,
  },
  header: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
  },
  title: {
    fontFamily: FontFamily.display,
    fontSize: 22,
    letterSpacing: 0.4,
    textTransform: 'uppercase' as const,
    color: Palette.textPrimary,
  },
  closeText: {
    fontFamily: FontFamily.body,
    fontSize: 13,
    textTransform: 'uppercase' as const,
    letterSpacing: 0.6,
    color: Palette.textMuted,
  },
  list: {
    gap: 8,
  },
  option: {
    minHeight: 54,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: Palette.bgSurface,
    borderWidth: 1.5,
    borderColor: Palette.borderDefault,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 10,
  },
  optionSelected: {
    borderWidth: 2,
    borderColor: Palette.borderStrong,
  },
  optionPressed: {
    opacity: 0.85,
  },
  swatchSlot: {
    width: 20,
    height: 20,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  swatch: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 0.5,
    borderColor: Palette.borderDefault,
  },
  optionLabel: {
    flex: 1,
    fontFamily: FontFamily.bodySemiBold,
    fontSize: 16,
    color: Palette.textPrimary,
  },
  selectedDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Palette.bgAccent,
    borderWidth: 1.5,
    borderColor: Palette.borderStrong,
  },
});
