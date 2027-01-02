import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { Image } from 'expo-image';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { StatusChip } from '@/components/status-chip';
import { type AppPalette, FontFamily } from '@/constants/theme';
import { useThemedStyles } from '@/contexts/theme-context';
import { DEFAULT_GATE_TRANSFER } from '@/data/gate-transfers';
import { useGateQueue } from '@/hooks/use-gate-queue';

type ScanMode = 'exit' | 'entry';

export default function QrScannerScreen() {
  const { bottom } = useSafeAreaInsets();
  const styles = useThemedStyles(createStyles);
  const { mode: initialMode, gate } = useLocalSearchParams<{ mode?: string; gate?: string }>();
  const [mode, setMode] = useState<ScanMode>(initialMode === 'entry' ? 'entry' : 'exit');
  const [torchOn, setTorchOn] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();
  const [screenFocused, setScreenFocused] = useState(true);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [scanFeedback, setScanFeedback] = useState<string | null>(null);
  const requestedPermissionRef = useRef(false);
  const scanLockRef = useRef(false);
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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

  useFocusEffect(
    useCallback(() => {
      setScreenFocused(true);
      scanLockRef.current = false;
      setScanFeedback(null);
      return () => {
        setScreenFocused(false);
        setTorchOn(false);
        if (feedbackTimerRef.current) {
          clearTimeout(feedbackTimerRef.current);
          feedbackTimerRef.current = null;
        }
      };
    }, []),
  );

  useEffect(() => {
    if (Platform.OS === 'web') return;
    if (
      !permission ||
      permission.granted ||
      !permission.canAskAgain ||
      requestedPermissionRef.current
    ) {
      return;
    }
    requestedPermissionRef.current = true;
    void requestPermission();
  }, [permission, requestPermission]);

  const cameraActive = Boolean(permission?.granted && screenFocused && !cameraError);
  const permissionDenied = Boolean(permission && !permission.granted && !permission.canAskAgain);

  const handleClose = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/gate');
    }
  };

  const handleEnableCamera = async () => {
    if (permissionDenied) {
      router.push('/gate/camera-blocked');
      return;
    }
    setCameraError(null);
    try {
      const result = await requestPermission();
      if (!result.granted && !result.canAskAgain) {
        router.push('/gate/camera-blocked');
      }
    } catch {
      setCameraError('Camera could not start on this device.');
    }
  };

  const handleBarcodeScanned = useCallback(
    (result: BarcodeScanningResult) => {
      if (scanLockRef.current) return;
      const raw = result.data?.trim();
      if (!raw) return;

      const transferMatch = raw.match(/TRF-\d{4}-\d{4}/i)?.[0]?.toUpperCase();
      const isSignedToken = raw.startsWith('TP1.');

      if (!transferMatch && !isSignedToken) {
        scanLockRef.current = true;
        const preview = raw.length > 36 ? `${raw.slice(0, 36)}…` : raw;
        setScanFeedback(`Not a TrendyPass pass: ${preview}`);
        if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
        feedbackTimerRef.current = setTimeout(() => {
          scanLockRef.current = false;
          setScanFeedback(null);
        }, 2400);
        return;
      }

      scanLockRef.current = true;
      setScanFeedback(null);
      const id = transferMatch ?? DEFAULT_GATE_TRANSFER.id;
      if (mode === 'entry') {
        router.push({
          pathname: '/gate/entry-check',
          params: { id, mode, ...(isSignedToken ? { token: raw } : {}) },
        });
        return;
      }
      router.push({
        pathname: '/gate/exit-check',
        params: { id, mode, ...(isSignedToken ? { token: raw } : {}) },
      });
    },
    [mode],
  );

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
      {cameraActive ? (
        <>
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            enableTorch={torchOn}
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={handleBarcodeScanned}
            onMountError={(event) => {
              setCameraError(event.message || 'Camera could not start on this device.');
            }}
          />
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.cameraScrim]} />
        </>
      ) : (
        <View pointerEvents="none" style={styles.ambientGlow} />
      )}

      <SafeAreaView edges={['top']} style={styles.safeArea}>
        <View style={styles.topBar}>
          <Pressable
            onPress={handleClose}
            accessibilityRole="button"
            accessibilityLabel="Close scanner"
            style={({ pressed }) => [
              styles.iconButton,
              cameraActive && styles.iconButtonOnCamera,
              pressed && styles.pressed,
            ]}>
            <Image source={require('@/assets/images/gate/close.svg')} style={styles.topIcon} />
          </Pressable>

          <Pressable
            onPress={() => setTorchOn((prev) => !prev)}
            accessibilityRole="button"
            accessibilityLabel={torchOn ? 'Turn flashlight off' : 'Turn flashlight on'}
            accessibilityState={{ selected: torchOn }}
            style={({ pressed }) => [
              styles.iconButton,
              cameraActive && styles.iconButtonOnCamera,
              torchOn && styles.iconButtonActive,
              pressed && styles.pressed,
            ]}>
            <Image source={require('@/assets/images/gate/flash.svg')} style={styles.topIcon} />
          </Pressable>
        </View>

        <View
          style={[styles.modeSwitch, cameraActive && styles.modeSwitchOnCamera]}
          accessibilityRole="tablist">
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
            onPress={cameraActive ? undefined : handleSimulatedScan}
            accessibilityRole="button"
            accessibilityLabel="Master QR pass viewfinder. Tap to verify scanned pass."
            style={({ pressed }) => [
              styles.viewfinder,
              !cameraActive && pressed && styles.viewfinderPressed,
            ]}>
            <Image
              source={require('@/assets/images/gate/scan-frame.svg')}
              style={styles.scanFrame}
            />
            <View style={styles.laserLine} />
          </Pressable>

          {!cameraActive ? (
            <Pressable
              onPress={() => void handleEnableCamera()}
              accessibilityRole="button"
              accessibilityLabel={
                permissionDenied ? 'Open camera permission help' : 'Enable live camera'
              }
              style={({ pressed }) => [styles.cameraPermissionButton, pressed && styles.pressed]}>
              <Text style={styles.cameraPermissionText}>
                {cameraError
                  ? 'Camera unavailable · Retry'
                  : permissionDenied
                    ? 'Camera blocked · Open help'
                    : 'Allow camera access'}
              </Text>
            </Pressable>
          ) : null}

          {scanFeedback ? (
            <View style={styles.feedbackPill}>
              <Text style={styles.feedbackText} numberOfLines={2}>
                {scanFeedback}
              </Text>
            </View>
          ) : null}

          <View style={[styles.promptCard, cameraActive && styles.promptCardOnCamera]}>
            <Text style={styles.promptTitle}>Point at the Master QR pass</Text>
            <Text style={styles.promptSubtitle}>
              {cameraActive
                ? 'Live camera active · scanning automatically'
                : 'Scanning starts automatically'}
            </Text>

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
        </View>

        <View style={[styles.bottomWrap, { paddingBottom: Math.max(bottom, 44) }]}>
          <View style={[styles.bottomBar, cameraActive && styles.bottomBarOnCamera]}>
            <Pressable
              onPress={() => router.push('/gate/sync-queue')}
              accessibilityRole="button"
              accessibilityLabel="Open gate sync queue"
              style={({ pressed }) => [pressed && styles.pressed]}>
              <StatusChip label={statusLabel} status={statusTone} dot />
            </Pressable>
            <Text style={styles.gateLabel}>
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

const createStyles = (Palette: AppPalette) => ({
  page: {
    flex: 1,
    backgroundColor: Palette.bgCamera,
    overflow: 'hidden' as const,
  },
  cameraScrim: {
    backgroundColor: 'rgba(13, 15, 18, 0.22)',
  },
  ambientGlow: {
    position: 'absolute' as const,
    top: '38%' as const,
    left: '50%' as const,
    width: 1,
    height: 1,
    borderRadius: 1,
    boxShadow: '0 0 220px 175px rgba(58, 63, 71, 0.7)',
  },
  safeArea: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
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
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  iconButtonOnCamera: {
    backgroundColor: 'rgba(13, 15, 18, 0.56)',
  },
  iconButtonActive: {
    borderColor: Palette.bgAccent,
    backgroundColor: 'rgba(255, 198, 41, 0.28)',
  },
  topIcon: {
    width: 22,
    height: 22,
  },
  pressed: {
    opacity: 0.78,
  },
  modeSwitch: {
    alignSelf: 'center' as const,
    width: 300,
    marginTop: 22,
    padding: 5,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
    flexDirection: 'row' as const,
  },
  modeSwitchOnCamera: {
    backgroundColor: 'rgba(13, 15, 18, 0.62)',
  },
  modeTab: {
    flex: 1,
    height: 52,
    borderRadius: 10,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  modeTabActive: {
    backgroundColor: Palette.bgAccent,
  },
  modeText: {
    fontFamily: FontFamily.display,
    fontSize: 18,
    letterSpacing: 1,
    color: '#c9cdd3',
  },
  modeTextActive: {
    color: Palette.textOnAccent,
  },
  scannerSection: {
    flex: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingHorizontal: 20,
    paddingBottom: 18,
  },
  viewfinder: {
    width: 270,
    height: 270,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  viewfinderPressed: {
    opacity: 0.92,
  },
  scanFrame: {
    position: 'absolute' as const,
    top: 0,
    left: 0,
    width: 270,
    height: 270,
  },
  laserLine: {
    position: 'absolute' as const,
    left: 14,
    top: 156.6,
    width: 242,
    height: 3,
    backgroundColor: Palette.bgAccent,
    boxShadow: '0 0 18px 4px rgba(255, 198, 41, 0.6)',
  },
  cameraPermissionButton: {
    marginTop: 18,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: Palette.bgAccent,
  },
  cameraPermissionText: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: 14,
    color: Palette.textOnAccent,
  },
  feedbackPill: {
    marginTop: 16,
    maxWidth: 320,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: 'rgba(13, 15, 18, 0.82)',
    borderWidth: 1,
    borderColor: Palette.bgAccent,
  },
  feedbackText: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: 13,
    color: Palette.bgAccent,
    textAlign: 'center' as const,
  },
  promptCard: {
    marginTop: 22,
    alignItems: 'center' as const,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 14,
  },
  promptCardOnCamera: {
    backgroundColor: 'rgba(13, 15, 18, 0.58)',
  },
  promptTitle: {
    fontFamily: FontFamily.body,
    fontSize: 20,
    color: Palette.textOnInverse,
    textAlign: 'center' as const,
  },
  promptSubtitle: {
    marginTop: 6,
    fontFamily: FontFamily.bodyRegular,
    fontSize: 15,
    color: '#d0d4da',
    textAlign: 'center' as const,
  },
  helperLinks: {
    marginTop: 12,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 10,
  },
  helperLink: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: 13,
    color: '#e5e7eb',
    textDecorationLine: 'underline' as const,
  },
  helperDivider: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: 13,
    color: '#9aa0a8',
  },
  bottomWrap: {
    paddingHorizontal: 20,
  },
  bottomBar: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  bottomBarOnCamera: {
    backgroundColor: 'rgba(13, 15, 18, 0.72)',
  },
  gateLabel: {
    flex: 1,
    flexShrink: 1,
    fontFamily: FontFamily.bodyRegular,
    fontSize: 12.5,
    lineHeight: 16,
    color: '#e5e7eb',
  },
  typeIdLink: {
    fontFamily: FontFamily.body,
    fontSize: 16,
    color: Palette.textOnInverse,
    textDecorationLine: 'underline' as const,
  },
});
