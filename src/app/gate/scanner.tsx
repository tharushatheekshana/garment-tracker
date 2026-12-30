import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { StatusChip } from '@/components/status-chip';
import { FontFamily, Palette } from '@/constants/theme';
import { DEFAULT_GATE_TRANSFER } from '@/data/gate-transfers';
import { useGateQueue } from '@/hooks/use-gate-queue';

type ScanMode = 'exit' | 'entry';

export default function QrScannerScreen() {
  const { bottom } = useSafeAreaInsets();
  const { mode: initialMode, gate } = useLocalSearchParams<{ mode?: string; gate?: string }>();
  const [mode, setMode] = useState<ScanMode>(initialMode === 'entry' ? 'entry' : 'exit');
  const [torchOn, setTorchOn] = useState(false);
  const queueState = useGateQueue();
  const isOffline = queueState.ready && !queueState.online;
  const waiting = queueState.scans.filter((scan) => scan.status === 'pending').length;
  const statusLabel = isOffline
    ? waiting > 0
      ? `Offline · ${waiting}`
      : 'Offline'
    : waiting > 0
      ? `Queue · ${waiting}`
      : 'Online';
  const statusTone = isOffline || waiting > 0 ? 'warning' : 'success';
  const gateDisplay = gate?.trim() || 'Main · Sewing Plant';

  const handleClose = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/gate');
    }
  };

  const handleSimulatedScan = () => {
    if (mode === 'entry') {
      router.push({
        pathname: '/gate/entry-check',
        params: { id: DEFAULT_GATE_TRANSFER.id, mode },
      });
      return;
    }
    router.push({
      pathname: '/gate/exit-check',
      params: { id: DEFAULT_GATE_TRANSFER.id, mode },
    });
  };

  return (
    <View style={styles.page}>
      <StatusBar style="light" />
      <View pointerEvents="none" style={styles.ambientGlow} />

      <SafeAreaView edges={['top']} style={styles.safeArea}>
        <View style={styles.topBar}>
          <Pressable
            onPress={handleClose}
            accessibilityRole="button"
            accessibilityLabel="Close scanner"
            style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
            <Image source={require('@/assets/images/gate/close.svg')} style={styles.topIcon} />
          </Pressable>

          <Pressable
            onPress={() => setTorchOn((prev) => !prev)}
            accessibilityRole="button"
            accessibilityLabel={torchOn ? 'Turn flashlight off' : 'Turn flashlight on'}
            accessibilityState={{ selected: torchOn }}
            style={({ pressed }) => [
              styles.iconButton,
              torchOn && styles.iconButtonActive,
              pressed && styles.pressed,
            ]}>
            <Image source={require('@/assets/images/gate/flash.svg')} style={styles.topIcon} />
          </Pressable>
        </View>

        <View style={styles.modeSwitch} accessibilityRole="tablist">
          <Pressable
            onPress={() => setMode('exit')}
            accessibilityRole="tab"
            accessibilityState={{ selected: mode === 'exit' }}
            style={[styles.modeTab, mode === 'exit' && styles.modeTabActive]}>
            <Text style={[styles.modeText, mode === 'exit' && styles.modeTextActive]}>
              EXIT · DISPATCH
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setMode('entry')}
            accessibilityRole="tab"
            accessibilityState={{ selected: mode === 'entry' }}
            style={[styles.modeTab, mode === 'entry' && styles.modeTabActive]}>
            <Text style={[styles.modeText, mode === 'entry' && styles.modeTextActive]}>
              ENTRY · RECEIVE
            </Text>
          </Pressable>
        </View>

        <View style={styles.scannerSection}>
          <Pressable
            onPress={handleSimulatedScan}
            accessibilityRole="button"
            accessibilityLabel="Master QR pass viewfinder. Tap to verify scanned pass."
            style={({ pressed }) => [styles.viewfinder, pressed && styles.viewfinderPressed]}>
            <View style={styles.qrWrap}>
              <Image source={require('@/assets/images/gate/qr-sample.svg')} style={styles.qrImage} />
            </View>
            <Image
              source={require('@/assets/images/gate/scan-frame.svg')}
              style={styles.scanFrame}
            />
            <View style={styles.laserLine} />
          </Pressable>

          <Text style={styles.promptTitle}>Point at the Master QR pass</Text>
          <Text style={styles.promptSubtitle}>Scanning starts automatically</Text>

          <View style={styles.helperLinks}>
            <Pressable
              onPress={() => router.push({ pathname: '/gate/scan', params: { mode } })}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Verify signed QR pass or scan offline"
              style={({ pressed }) => [pressed && styles.pressed]}>
              <Text style={styles.helperLink}>Verify signed pass</Text>
            </Pressable>
            <Text style={styles.helperDivider}>·</Text>
            <Pressable
              onPress={() => router.push('/gate/camera-blocked')}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Camera access help"
              style={({ pressed }) => [pressed && styles.pressed]}>
              <Text style={styles.helperLink}>Camera blocked?</Text>
            </Pressable>
          </View>
        </View>

        <View style={[styles.bottomWrap, { paddingBottom: Math.max(bottom, 44) }]}>
          <View style={styles.bottomBar}>
            <Pressable
              onPress={() => router.push('/gate/sync-queue')}
              accessibilityRole="button"
              accessibilityLabel="Open gate sync queue"
              style={({ pressed }) => [pressed && styles.pressed]}>
              <StatusChip label={statusLabel} status={statusTone} dot />
            </Pressable>
            <Text style={styles.gateLabel} numberOfLines={1}>
              Gate: {gateDisplay}
            </Text>
            <Pressable
              onPress={() => router.push({ pathname: '/gate/manual-pass', params: { mode } })}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Type pass ID manually"
              style={({ pressed }) => [pressed && styles.pressed]}>
              <Text style={styles.typeIdLink}>Type ID</Text>
            </Pressable>
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: Palette.bgCamera,
    overflow: 'hidden',
  },
  ambientGlow: {
    position: 'absolute',
    top: '38%',
    left: '50%',
    width: 1,
    height: 1,
    borderRadius: 1,
    boxShadow: '0 0 220px 175px rgba(58, 63, 71, 0.7)',
  },
  safeArea: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 8,
  },
  iconButton: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1.6,
    borderColor: 'rgba(255, 255, 255, 0.30)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconButtonActive: {
    borderColor: Palette.bgAccent,
    backgroundColor: 'rgba(255, 198, 41, 0.20)',
  },
  topIcon: {
    width: 22,
    height: 22,
  },
  pressed: {
    opacity: 0.78,
  },
  modeSwitch: {
    alignSelf: 'center',
    width: 300,
    marginTop: 22,
    padding: 5,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
    flexDirection: 'row',
  },
  modeTab: {
    flex: 1,
    height: 52,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeTabActive: {
    backgroundColor: Palette.bgAccent,
  },
  modeText: {
    fontFamily: FontFamily.display,
    fontSize: 18,
    letterSpacing: 1,
    color: '#aaaaaa',
  },
  modeTextActive: {
    color: Palette.textPrimary,
  },
  scannerSection: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 18,
  },
  viewfinder: {
    width: 270,
    height: 270,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewfinderPressed: {
    opacity: 0.92,
  },
  qrWrap: {
    opacity: 0.85,
    transform: [{ rotate: '-4deg' }],
  },
  qrImage: {
    width: 170,
    height: 170,
  },
  scanFrame: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 270,
    height: 270,
  },
  laserLine: {
    position: 'absolute',
    left: 14,
    top: 156.6,
    width: 242,
    height: 3,
    backgroundColor: Palette.bgAccent,
    boxShadow: '0 0 18px 4px rgba(255, 198, 41, 0.6)',
  },
  promptTitle: {
    marginTop: 30,
    fontFamily: FontFamily.body,
    fontSize: 20,
    color: Palette.textOnInverse,
    textAlign: 'center',
  },
  promptSubtitle: {
    marginTop: 6,
    fontFamily: FontFamily.bodyRegular,
    fontSize: 16,
    color: '#9aa0a8',
    textAlign: 'center',
  },
  helperLinks: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  helperLink: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: 13,
    color: '#c9cdd3',
    textDecorationLine: 'underline',
  },
  helperDivider: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: 13,
    color: '#737982',
  },
  bottomWrap: {
    paddingHorizontal: 20,
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  gateLabel: {
    flex: 1,
    fontFamily: FontFamily.bodyRegular,
    fontSize: 14,
    color: '#c9cdd3',
  },
  typeIdLink: {
    fontFamily: FontFamily.body,
    fontSize: 16,
    color: Palette.textOnInverse,
    textDecorationLine: 'underline',
  },
});
