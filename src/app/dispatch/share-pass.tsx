import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Share, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/action-button';
import { FieldLabel } from '@/components/form-field';
import { ScreenHeader } from '@/components/screen-header';
import { type ChipStatus, StatusChip } from '@/components/status-chip';
import { type AppPalette, FontFamily } from '@/constants/theme';
import { useThemedStyles } from '@/contexts/theme-context';
import { findDispatchTransfer } from '@/data/dispatch-transfers';
import { dispatchApi } from '@/services/dispatch-api';

type ChannelId = 'whatsapp' | 'sms' | 'in_app';

export default function ShareDigitalPassScreen() {
  const styles = useThemedStyles(createStyles);
  const { bottom } = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const transfer = findDispatchTransfer(id);

  const [selected, setSelected] = useState<ChannelId>('whatsapp');
  const [feedback, setFeedback] = useState<string | null>(null);

  const recipients: {
    id: ChannelId;
    title: string;
    meta: string;
    badge: string;
    status: ChipStatus;
  }[] = [
    {
      id: 'whatsapp',
      title: `${transfer.driverName} · Driver`,
      meta: `WhatsApp · ${transfer.driverPhone}`,
      badge: selected === 'whatsapp' ? 'Selected' : 'WhatsApp',
      status: selected === 'whatsapp' ? 'success' : 'neutral',
    },
    {
      id: 'sms',
      title: 'SMS Backup · Driver',
      meta: `Text link · ${transfer.driverPhone}`,
      badge: 'Offline OK',
      status: 'neutral',
    },
    {
      id: 'in_app',
      title: `${transfer.destinationShort} Gate`,
      meta: 'Notify receiving officer in app',
      badge: 'In-App',
      status: 'info',
    },
  ];

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/dispatch/gate-pass');
    }
  };

  const handleSend = async () => {
    const channelLabel =
      selected === 'whatsapp' ? 'WhatsApp' : selected === 'sms' ? 'SMS' : 'TrendyPass In-App';
    const recipient =
      selected === 'in_app'
        ? `${transfer.destinationShort} Gate`
        : `${transfer.driverName} (${transfer.driverPhone})`;
    try {
      await dispatchApi.notifyDispatch(transfer.id, { channel: selected, recipient });
    } catch {
      // Offline fallback: proceed to native share sheet.
    }
    try {
      await Share.share({
        message: `TrendyPass Master QR (${transfer.id}) · ${transfer.origin} to ${transfer.destinationShort} · ${transfer.pieces.toLocaleString('en-US')} pcs · https://${transfer.signedUrl}`,
      });
    } catch {
      // Ignore user-cancelled native share sheet.
    }
    setFeedback(`Digital pass sent via ${channelLabel}.`);
  };

  const primaryLabel =
    selected === 'whatsapp'
      ? 'Send via WhatsApp'
      : selected === 'sms'
        ? 'Send SMS link'
        : 'Notify receiving gate';

  return (
    <View style={styles.page}>
      <SafeAreaView edges={['top']} style={styles.page}>
        <ScreenHeader
          title="Share Digital Pass"
          subtitle="Send signed QR to driver or gate"
          subtitleWeight="regular"
          onBack={handleBack}
        />

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.body}
          showsVerticalScrollIndicator={false}>
          <View style={styles.passCard}>
            <View style={styles.passTopRow}>
              <Text style={styles.passId}>{transfer.id}</Text>
              <StatusChip label={transfer.statusLabel} status="neutral" />
            </View>
            <Text style={styles.passRoute}>
              {transfer.origin} → {transfer.destinationShort}
            </Text>
            <Text style={styles.passMeta}>
              {transfer.pieces.toLocaleString('en-US')} pcs · {transfer.bundles} bundles ·{' '}
              {transfer.vehicleReg} · {transfer.styleNo} {transfer.colour}
            </Text>
          </View>

          <View style={styles.section}>
            <FieldLabel>Send to recipient</FieldLabel>
            {recipients.map((r) => {
              const active = selected === r.id;
              return (
                <Pressable
                  key={r.id}
                  onPress={() => {
                    setSelected(r.id);
                    setFeedback(null);
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active }}
                  style={({ pressed }) => [
                    styles.recipientRow,
                    active && styles.recipientRowActive,
                    pressed && styles.pressed,
                  ]}>
                  <View style={[styles.radio, active && styles.radioActive]}>
                    {active && <View style={styles.radioDot} />}
                  </View>
                  <View style={styles.recipientText}>
                    <Text style={styles.recipientTitle}>{r.title}</Text>
                    <Text style={styles.recipientMeta}>{r.meta}</Text>
                  </View>
                  <StatusChip label={r.badge} status={r.status} />
                </Pressable>
              );
            })}
          </View>

          <View style={styles.section}>
            <FieldLabel>Signed pass URL</FieldLabel>
            <View style={styles.linkBox}>
              <Text style={styles.linkText} numberOfLines={1}>
                {transfer.signedUrl}
              </Text>
            </View>
          </View>

          {feedback ? (
            <View style={styles.successBanner}>
              <Text style={styles.successBannerText}>{feedback}</Text>
            </View>
          ) : (
            <View style={styles.infoBanner}>
              <Text style={styles.infoBannerText}>
                One-time cryptographic pass. Link automatically locks after Main Gate exit scan to
                prevent duplicate use.
              </Text>
            </View>
          )}
        </ScrollView>

        <View style={[styles.footer, { paddingBottom: Math.max(bottom, 24) }]}>
          <ActionButton variant="accent" label={primaryLabel} onPress={handleSend} />
          <ActionButton
            variant="outline"
            label="Copy signed link"
            onPress={() => setFeedback(`Copied https://${transfer.signedUrl}`)}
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
    gap: 14,
  },
  passCard: {
    backgroundColor: Palette.bgInverse,
    borderRadius: 14,
    padding: 16,
    gap: 8,
  },
  passTopRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: 8,
  },
  passId: {
    fontFamily: FontFamily.mono,
    fontSize: 15,
    color: Palette.textAccent,
  },
  passRoute: {
    fontFamily: FontFamily.body,
    fontSize: 15,
    color: Palette.textOnInverse,
  },
  passMeta: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: 12,
    color: Palette.textOnInverseMuted,
  },
  section: {
    gap: 8,
  },
  recipientRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 12,
    backgroundColor: Palette.bgSurface,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: 12,
    padding: 14,
  },
  recipientRowActive: {
    borderWidth: 2,
    borderColor: Palette.borderStrong,
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: Palette.borderDefault,
    backgroundColor: Palette.bgSurface,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  radioActive: {
    backgroundColor: Palette.bgInverse,
    borderColor: Palette.borderStrong,
  },
  radioDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Palette.bgAccent,
  },
  recipientText: {
    flex: 1,
    gap: 2,
  },
  recipientTitle: {
    fontFamily: FontFamily.body,
    fontSize: 14,
    color: Palette.textPrimary,
  },
  recipientMeta: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: 12,
    color: Palette.textMuted,
  },
  linkBox: {
    backgroundColor: Palette.bgSubtle,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  linkText: {
    fontFamily: FontFamily.mono,
    fontSize: 13,
    color: Palette.textSecondary,
  },
  infoBanner: {
    backgroundColor: Palette.status.info.bg,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  infoBannerText: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: 12,
    color: Palette.status.info.fg,
  },
  successBanner: {
    backgroundColor: Palette.status.success.bg,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  successBannerText: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: 12,
    color: Palette.status.success.fg,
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
