import { CameraView, useCameraPermissions } from 'expo-camera';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { GateButton, GateHeader, GateScreen, Notice, useGateStyles } from '@/components/gate/screen';
import { type AppPalette, FontFamily } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/theme-context';
import { DEFAULT_GATE_TRANSFER } from '@/data/gate-transfers';
import { useGateQueue } from '@/hooks/use-gate-queue';
import { gateApi } from '@/services/gate-api';

type ScanMode = 'exit' | 'entry';

export default function ScanScreen() {
  const { demo, mode: initialMode } = useLocalSearchParams<{ demo?: string; mode?: string }>();
  const { palette } = useTheme();
  const styles = useThemedStyles(createStyles);
  const gateStyles = useGateStyles();
  const [mode, setMode] = useState<ScanMode>(initialMode === 'entry' ? 'entry' : 'exit');
  const [permission, requestPermission] = useCameraPermissions();
  const [camera, setCamera] = useState(false);
  const [cameraDenied, setCameraDenied] = useState(false);
  const [token, setToken] = useState('');
  const [vehicle, setVehicle] = useState('');
  const [sealNumber, setSealNumber] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const state = useGateQueue();
  const startCamera = async () => {
    try {
      const access = permission?.granted ? permission : await requestPermission();
      if (access.granted) {
        setCamera(true);
        setCameraDenied(false);
        setMessage(null);
      } else {
        setCameraDenied(true);
        setMessage(
          'Camera access was denied. You can paste the signed pass below, or enable camera access in device settings.',
        );
      }
    } catch {
      setCameraDenied(true);
      setMessage('The camera could not start. You can paste the signed pass below.');
    }
  };
  const submit = async () => {
    if (lock.current) return;
    if (!token.trim() || !vehicle.trim()) {
      setMessage('Scan or paste the signed pass and enter the vehicle plate.');
      return;
    }
    if (!/^[a-zA-Z0-9 -]{3,24}$/.test(vehicle.trim())) {
      setMessage('Enter a vehicle plate using letters, numbers, spaces, or hyphens.');
      return;
    }
    lock.current = true;
    setBusy(true);
    setMessage(null);
    const transferId = token.match(/TRF-\d{4}-\d{4}/i)?.[0]?.toUpperCase();
    const normalizedVehicle = vehicle.trim().toUpperCase();
    const id = `scan_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 14)}`;
    try {
      if (mode === 'entry') {
        const trimmedSeal = sealNumber.trim();
        if (!state.online) {
          await state.queue.enqueue({
            id,
            token: token.trim(),
            vehicle: normalizedVehicle,
            scannedAt: new Date().toISOString(),
            mode: 'entry',
            ...(trimmedSeal ? { sealNumber: trimmedSeal } : {}),
            sealIntact: true,
            gate: 'Main Gate · Washing Plant',
            transferId: transferId ?? 'Unverified pass',
            kind: 'Entry',
            quantity: '',
            status: 'pending',
          });
          router.replace('/gate/sync-queue');
          return;
        }
        router.replace({
          pathname: '/gate/entry-check',
          params: {
            id: transferId ?? DEFAULT_GATE_TRANSFER.id,
            vehicle: normalizedVehicle,
            ...(token.trim().startsWith('TP1.') ? { token: token.trim() } : {}),
            ...(trimmedSeal ? { seal: trimmedSeal } : {}),
          },
        });
        return;
      }
      await state.queue.enqueue({
        id,
        token: token.trim(),
        vehicle: normalizedVehicle,
        scannedAt: new Date().toISOString(),
        mode: 'exit',
        transferId: transferId ?? 'Unverified pass',
        kind: 'Exit',
        quantity: '',
        status: 'pending',
      });
      await state.queue.retry();
      const saved = state.queue.getSnapshot().scans.find((scan) => scan.id === id);
      if (saved?.result) {
        router.replace({
          pathname:
            saved.result.outcome === 'released' ? '/gate/vehicle-released' : '/gate/pass-rejected',
          params: { scanId: id },
        });
      } else {
        router.replace('/gate/sync-queue');
      }
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : 'The scan could not be saved. Please try again.',
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  const loadDemo = async (kind: 'fresh' | 'exited' | 'inTransit' | 'voided') => {
    try {
      const data = (await gateApi.demoPasses())[kind];
      setToken(data.token);
      setVehicle(data.vehicle);
      if (data.sealNumber) setSealNumber(data.sealNumber);
      setMessage('Sample pass loaded. Verify it to test the result screen.');
    } catch {
      setMessage('The sample pass could not be loaded. Check that the development server is running.');
    }
  };
  return (
    <GateScreen
      footer={
        <View style={gateStyles.actions}>
          <GateButton
            label={
              busy
                ? 'Verifying…'
                : mode === 'entry'
                  ? 'Verify & check entry'
                  : 'Verify & release'
            }
            disabled={busy}
            onPress={() => void submit()}
          />
        </View>
      }>
      <GateHeader
        title="Scan Vehicle Pass"
        subtitle={mode === 'entry' ? 'Main Gate · Washing Plant' : 'Main Gate · Sewing Plant'}
      />
      <View style={gateStyles.body}>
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
        {!state.online ? (
          <Notice tone="warning">
            Offline scans are saved for verification. Do not release a vehicle until its pass is
            verified.
          </Notice>
        ) : null}
        {camera ? (
          <View style={styles.camera}>
            <CameraView
              style={StyleSheet.absoluteFill}
              facing="back"
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={(event) => {
                setToken(event.data);
                setCamera(false);
                setMessage('Pass scanned. Check the vehicle plate, then verify.');
              }}
              onMountError={() => {
                setCamera(false);
                setCameraDenied(true);
                setMessage('Camera unavailable. Paste the signed pass below.');
              }}
            />
          </View>
        ) : (
          <View style={styles.cameraPlaceholder}>
            <Text style={styles.cameraTitle}>SCAN THE MASTER QR PASS</Text>
            <Text style={styles.cameraText}>Position the complete QR code inside the camera.</Text>
          </View>
        )}
        <GateButton
          label={camera ? 'Close camera' : 'Open camera'}
          variant="secondary"
          onPress={() => (camera ? setCamera(false) : void startCamera())}
        />
        {cameraDenied ? (
          <GateButton
            label="Camera permission guide"
            variant="secondary"
            onPress={() => router.push('/gate/camera-blocked')}
          />
        ) : null}
        <Text style={gateStyles.strong}>Signed pass</Text>
        <TextInput
          value={token}
          onChangeText={setToken}
          placeholder="Scan or paste the signed QR contents"
          placeholderTextColor={palette.textMuted}
          accessibilityLabel="Signed pass"
          style={gateStyles.input}
          autoCapitalize="none"
          autoCorrect={false}
          multiline
          maxLength={2048}
        />
        <Text style={gateStyles.strong}>Vehicle plate</Text>
        <TextInput
          value={vehicle}
          onChangeText={setVehicle}
          placeholder="e.g. WP LB-4521"
          placeholderTextColor={palette.textMuted}
          accessibilityLabel="Vehicle plate"
          style={gateStyles.input}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={24}
        />
        {mode === 'entry' ? (
          <>
            <Text style={gateStyles.strong}>Seal number (optional)</Text>
            <TextInput
              value={sealNumber}
              onChangeText={setSealNumber}
              placeholder="e.g. 8841"
              placeholderTextColor={palette.textMuted}
              accessibilityLabel="Seal number"
              style={gateStyles.input}
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={32}
            />
          </>
        ) : null}
        {message ? <Notice tone="warning">{message}</Notice> : null}
        {__DEV__ && demo === '1' ? (
          mode === 'entry' ? (
            <>
              <GateButton
                label="Load in-transit sample pass"
                variant="secondary"
                onPress={() => void loadDemo('inTransit')}
              />
              <GateButton
                label="Load voided sample pass"
                variant="secondary"
                onPress={() => void loadDemo('voided')}
              />
            </>
          ) : (
            <>
              <GateButton
                label="Load unused sample pass"
                variant="secondary"
                onPress={() => void loadDemo('fresh')}
              />
              <GateButton
                label="Load already-exited sample"
                variant="secondary"
                onPress={() => void loadDemo('exited')}
              />
              <GateButton
                label="Load voided sample pass"
                variant="secondary"
                onPress={() => void loadDemo('voided')}
              />
            </>
          )
        ) : null}
      </View>
    </GateScreen>
  );
}
const createStyles = (Palette: AppPalette) => ({
  modeSwitch: {
    flexDirection: 'row' as const,
    padding: 4,
    borderRadius: 14,
    backgroundColor: Palette.bgSubtle,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
  },
  modeTab: {
    flex: 1,
    minHeight: 44,
    borderRadius: 10,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  modeTabActive: {
    backgroundColor: Palette.bgAccent,
  },
  modeText: {
    fontFamily: FontFamily.display,
    fontSize: 16,
    letterSpacing: 0.8,
    color: Palette.textMuted,
  },
  modeTextActive: {
    color: Palette.textOnAccent,
  },
  camera: { height: 240, borderRadius: 18, overflow: 'hidden' as const, backgroundColor: Palette.bgCamera },
  cameraPlaceholder: {
    minHeight: 180,
    padding: 24,
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
    gap: 10,
    backgroundColor: Palette.bgInverse,
    borderRadius: 18,
  },
  cameraTitle: {
    fontFamily: FontFamily.display,
    fontSize: 24,
    color: Palette.textAccent,
    textAlign: 'center' as const,
  },
  cameraText: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: 14,
    color: Palette.textOnInverse,
    textAlign: 'center' as const,
  },
});
