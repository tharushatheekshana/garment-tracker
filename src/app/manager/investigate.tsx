import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/action-button';
import { FieldLabel, SelectField } from '@/components/form-field';
import { OptionPickerModal, type PickerOption } from '@/components/option-picker-modal';
import { ScreenHeader } from '@/components/screen-header';
import { type AppPalette, FontFamily } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/theme-context';
import {
  ASSIGNEE_OPTIONS,
  findDiscrepancyCase,
  LIKELY_CAUSES,
} from '@/data/manager-data';

type OutcomeType = 'resolved' | 'escalated' | null;

export default function InvestigateDiscrepancyScreen() {
  const { bottom } = useSafeAreaInsets();
  const { isDark, palette } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { id } = useLocalSearchParams<{ id?: string }>();
  const discrepancy = findDiscrepancyCase(id);

  const [selectedCause, setSelectedCause] = useState<string>(discrepancy.defaultCause);
  const [assignee, setAssignee] = useState<PickerOption>(
    () =>
      ASSIGNEE_OPTIONS.find((opt) => opt.id === discrepancy.defaultAssigneeId) ??
      ASSIGNEE_OPTIONS[0],
  );
  const [pickerVisible, setPickerVisible] = useState(false);
  const [outcome, setOutcome] = useState<OutcomeType>(null);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/manager/alerts');
    }
  };

  return (
    <View style={styles.page}>
      <SafeAreaView edges={['top']} style={styles.page}>
        <ScreenHeader
          title="Investigate"
          subtitle={discrepancy.id}
          subtitleMono
          onBack={handleBack}
        />

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.body}
          showsVerticalScrollIndicator={false}>
          <View style={styles.summaryBanner}>
            <View style={styles.summaryCol}>
              <Text style={styles.summaryLabel}>Dispatched</Text>
              <Text style={styles.summaryValue}>
                {discrepancy.dispatched.toLocaleString('en-US')}
              </Text>
            </View>
            <View style={styles.summaryCol}>
              <Text style={styles.summaryLabel}>Received</Text>
              <Text style={styles.summaryValue}>
                {discrepancy.received.toLocaleString('en-US')}
              </Text>
            </View>
            <View style={styles.summaryCol}>
              <Text style={styles.summaryLabel}>{discrepancy.deltaLabel}</Text>
              <Text style={styles.summaryValue}>{discrepancy.deltaValue}</Text>
            </View>
          </View>

          <FieldLabel>Chain of custody</FieldLabel>

          <View style={styles.timelineCard}>
            {discrepancy.timeline.map((step, index) => {
              const isDanger = step.state === 'danger-end';
              const isLast = index === discrepancy.timeline.length - 1;
              return (
                <View key={step.title} style={styles.timelineRow}>
                  <View style={styles.timelineRail}>
                    <View
                      style={[
                        styles.timelineDot,
                        {
                          backgroundColor: isDanger
                            ? palette.status.danger.fg
                            : palette.textPrimary,
                        },
                      ]}
                    />
                    {!isLast && <View style={styles.timelineLine} />}
                  </View>
                  <View style={styles.timelineText}>
                    <Text
                      style={[styles.timelineTitle, isDanger && styles.timelineTitleDanger]}
                      numberOfLines={1}>
                      {step.title}
                    </Text>
                    <Text style={styles.timelineSubtitle} numberOfLines={1}>
                      {step.subtitle}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>

          <FieldLabel>Likely cause</FieldLabel>

          <View style={styles.causeRow} accessibilityRole="radiogroup">
            {LIKELY_CAUSES.map((cause) => {
              const selected = cause === selectedCause;
              return (
                <Pressable
                  key={cause}
                  onPress={() => setSelectedCause(cause)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  style={({ pressed }) => [
                    styles.causeChip,
                    selected && styles.causeChipSelected,
                    pressed && styles.pressed,
                  ]}>
                  <Text
                    style={[styles.causeChipText, selected && styles.causeChipTextSelected]}>
                    {cause}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <SelectField
            label="Assign to"
            value={assignee.label}
            onPress={() => setPickerVisible(true)}
            leading={
              <Image
                source={require('@/assets/images/dispatch/person.svg')}
                style={styles.personIcon}
                tintColor={isDark ? palette.textMuted : undefined}
              />
            }
          />
        </ScrollView>

        <View style={[styles.footer, { paddingBottom: Math.max(bottom, 24) }]}>
          <ActionButton
            variant="primary"
            label="Mark as resolved"
            onPress={() => setOutcome('resolved')}
          />
          <ActionButton
            variant="outline"
            label="Escalate to Head Office"
            onPress={() => setOutcome('escalated')}
          />
        </View>
      </SafeAreaView>

      <OptionPickerModal
        visible={pickerVisible}
        title="Assign investigation"
        options={ASSIGNEE_OPTIONS}
        selectedId={assignee.id}
        onSelect={setAssignee}
        onClose={() => setPickerVisible(false)}
      />

      <Modal
        visible={outcome !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setOutcome(null)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setOutcome(null)}>
          <Pressable style={styles.outcomeCard} onPress={(e) => e.stopPropagation()}>
            <Text style={styles.outcomeEyebrow}>{discrepancy.id}</Text>
            <Text style={styles.outcomeHeading}>
              {outcome === 'resolved' ? 'Discrepancy Resolved' : 'Escalated to Head Office'}
            </Text>
            <Text style={styles.outcomeBody}>
              Cause logged as &ldquo;{selectedCause}&rdquo; and assigned to {assignee.label}.
            </Text>
            <ActionButton
              variant="primary"
              size="medium"
              label="Back to alerts"
              onPress={() => {
                setOutcome(null);
                router.replace('/manager/alerts');
              }}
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
  scroll: {
    flex: 1,
  },
  body: {
    paddingHorizontal: 20,
    paddingBottom: 16,
    gap: 12,
  },
  summaryBanner: {
    flexDirection: 'row' as const,
    gap: 8,
    backgroundColor: Palette.status.danger.bg,
    borderWidth: 1.5,
    borderColor: Palette.status.danger.fg,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  summaryCol: {
    flex: 1,
    gap: 2,
  },
  summaryLabel: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    letterSpacing: 0.9,
    textTransform: 'uppercase' as const,
    color: Palette.status.danger.fg,
  },
  summaryValue: {
    fontFamily: FontFamily.display,
    fontSize: 28,
    letterSpacing: 0.3,
    color: Palette.status.danger.fg,
  },
  timelineCard: {
    backgroundColor: Palette.bgSurface,
    borderWidth: 1.5,
    borderColor: Palette.borderDefault,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  timelineRow: {
    flexDirection: 'row' as const,
    alignItems: 'flex-start' as const,
    gap: 12,
  },
  timelineRail: {
    alignItems: 'center' as const,
    paddingTop: 3,
  },
  timelineDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
  },
  timelineLine: {
    width: 2,
    height: 34,
    backgroundColor: Palette.borderDefault,
  },
  timelineText: {
    flex: 1,
    gap: 1,
  },
  timelineTitle: {
    fontFamily: FontFamily.body,
    fontSize: 14,
    color: Palette.textPrimary,
  },
  timelineTitleDanger: {
    color: Palette.status.danger.fg,
  },
  timelineSubtitle: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: 13,
    color: Palette.textMuted,
  },
  causeRow: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: 8,
  },
  causeChip: {
    height: 32,
    paddingHorizontal: 14,
    justifyContent: 'center' as const,
    borderRadius: 999,
    backgroundColor: Palette.bgSurface,
    borderWidth: 1.5,
    borderColor: Palette.borderDefault,
  },
  causeChipSelected: {
    backgroundColor: Palette.bgPrimaryButton,
    borderColor: Palette.bgPrimaryButton,
  },
  pressed: {
    opacity: 0.82,
  },
  causeChipText: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    letterSpacing: 0.6,
    textTransform: 'uppercase' as const,
    color: Palette.textSecondary,
  },
  causeChipTextSelected: {
    color: Palette.textOnPrimaryButton,
  },
  personIcon: {
    width: 20,
    height: 20,
  },
  footer: {
    paddingTop: 12,
    paddingHorizontal: 20,
    gap: 10,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: Palette.backdrop,
    justifyContent: 'center' as const,
    padding: 20,
  },
  outcomeCard: {
    backgroundColor: Palette.bgPage,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: Palette.borderStrong,
    padding: 20,
    gap: 10,
  },
  outcomeEyebrow: {
    fontFamily: FontFamily.mono,
    fontSize: 13,
    color: Palette.textMuted,
  },
  outcomeHeading: {
    fontFamily: FontFamily.display,
    fontSize: 26,
    textTransform: 'uppercase' as const,
    color: Palette.textPrimary,
  },
  outcomeBody: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: 14,
    color: Palette.textSecondary,
    paddingBottom: 4,
  },
});
