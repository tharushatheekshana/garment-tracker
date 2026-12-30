#!/usr/bin/env node
/**
 * Reliable Android launcher for `npm run android`.
 *
 * - Prefers a connected physical Android phone over the emulator and
 *   automatically mirrors it with `scrcpy` (pass `--no-scrcpy` to disable).
 * - Falls back to cold-booting the first AVD (`-no-snapshot-load`) and waits
 *   until Android boot completes before invoking Expo.
 * - Forwards `tcp:<port>` via `adb reverse` AFTER the device is online and
 *   shares the same `ADB` binary with `scrcpy` to prevent ADB server restarts.
 */

const { execFileSync, spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const sdkRoot = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT || '';
const isWin = process.platform === 'win32';

function resolveSdkTool(subdir, name) {
  const exe = isWin ? `${name}.exe` : name;
  if (sdkRoot) {
    const candidate = path.join(sdkRoot, subdir, exe);
    if (fs.existsSync(candidate)) return candidate;
  }
  return exe;
}

function resolveScrcpy() {
  const exe = isWin ? 'scrcpy.exe' : 'scrcpy';
  const lookup = runQuiet(isWin ? 'where.exe' : 'which', [exe]);
  if (lookup) {
    const first = lookup.split(/\r?\n/)[0]?.trim();
    if (first && fs.existsSync(first)) return first;
  }

  if (isWin && process.env.LOCALAPPDATA) {
    const wingetLink = path.join(process.env.LOCALAPPDATA, 'Microsoft', 'WinGet', 'Links', exe);
    if (fs.existsSync(wingetLink)) return wingetLink;

    const wingetPkgs = path.join(process.env.LOCALAPPDATA, 'Microsoft', 'WinGet', 'Packages');
    if (fs.existsSync(wingetPkgs)) {
      for (const entry of fs.readdirSync(wingetPkgs)) {
        if (!entry.toLowerCase().startsWith('genymobile.scrcpy')) continue;
        const pkgDir = path.join(wingetPkgs, entry);
        const direct = path.join(pkgDir, exe);
        if (fs.existsSync(direct)) return direct;
        for (const sub of fs.readdirSync(pkgDir)) {
          const nested = path.join(pkgDir, sub, exe);
          if (fs.existsSync(nested)) return nested;
        }
      }
    }
  }

  return null;
}

const adbBin = resolveSdkTool('platform-tools', 'adb');
const emulatorBin = resolveSdkTool('emulator', 'emulator');

const rawArgs = process.argv.slice(2);
const disableScrcpy = rawArgs.includes('--no-scrcpy') || process.env.SCRCPY === '0';
const forceScrcpy = rawArgs.includes('--scrcpy');
const extraArgs = rawArgs.filter((arg) => arg !== '--no-scrcpy' && arg !== '--scrcpy');
const port = parsePortArg(extraArgs) ?? '8081';

function parsePortArg(args) {
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if ((arg === '--port' || arg === '-p') && args[i + 1]) return args[i + 1];
    if (arg.startsWith('--port=')) return arg.slice('--port='.length);
  }
  return null;
}

function runQuiet(bin, args, timeout = 10_000) {
  try {
    return execFileSync(bin, args, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout,
    }).trim();
  } catch {
    return null;
  }
}

function parseAdbDevices(out) {
  return out
    .split(/\r?\n/)
    .slice(1)
    .map((line) => line.trim().split(/\s+/))
    .filter(([serial, state]) => Boolean(serial && state))
    .map(([serial, state]) => ({ serial, state }));
}

function restartAdbServer() {
  console.log('› ADB server unresponsive — restarting adb...');
  if (isWin) {
    runQuiet('taskkill.exe', ['/F', '/IM', 'adb.exe'], 5_000);
  } else {
    runQuiet('pkill', ['-9', 'adb'], 5_000);
  }
  runQuiet(adbBin, ['start-server'], 15_000);
}

function getAttachedDevices({ recoverOnHang = false } = {}) {
  let out = runQuiet(adbBin, ['devices'], 5_000);
  if (out === null && recoverOnHang) {
    restartAdbServer();
    out = runQuiet(adbBin, ['devices'], 5_000);
  }
  if (!out) return [];
  return parseAdbDevices(out);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isBootComplete(serial) {
  const boot = runQuiet(adbBin, ['-s', serial, 'shell', 'getprop', 'sys.boot_completed']);
  if (boot !== '1') return false;
  const anim = runQuiet(adbBin, ['-s', serial, 'shell', 'getprop', 'init.svc.bootanim']);
  return !anim || anim === 'stopped';
}

function isPhysicalSerial(serial) {
  return !serial.startsWith('emulator-');
}

function isScrcpyRunning() {
  if (isWin) {
    const out = runQuiet('tasklist.exe', ['/FI', 'IMAGENAME eq scrcpy.exe', '/NH']);
    return Boolean(out && out.toLowerCase().includes('scrcpy.exe'));
  }
  const out = runQuiet('pgrep', ['-x', 'scrcpy']);
  return Boolean(out);
}

function launchScrcpy(serial) {
  const scrcpyBin = resolveScrcpy();
  if (!scrcpyBin) {
    console.warn('› scrcpy not found — install with: winget install --id Genymobile.scrcpy');
    return;
  }
  if (isScrcpyRunning()) {
    console.log('› scrcpy is already running');
    return;
  }

  console.log(`› Launching scrcpy for ${serial}...`);
  const child = spawn(
    scrcpyBin,
    ['-s', serial, '--stay-awake', '--window-title', `Garment Tracker (${serial})`],
    {
      detached: true,
      stdio: 'ignore',
      env: { ...process.env, ADB: adbBin },
    },
  );
  child.unref();
}

async function waitForUnauthorizedDevice(serial) {
  console.log(`› Device ${serial} is unauthorized — tap "Allow USB debugging" on your phone...`);
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    const match = getAttachedDevices().find((d) => d.serial === serial);
    if (!match) return false;
    if (match.state === 'device') return true;
    await sleep(1_500);
  }
  return false;
}

async function discoverInitialDevices() {
  // Newly started adb daemons on Windows need ~1–2s to enumerate USB devices.
  for (let attempt = 0; attempt < 5; attempt++) {
    const devices = getAttachedDevices({ recoverOnHang: attempt === 0 });
    if (devices.length > 0) return devices;
    if (attempt < 4) await sleep(750);
  }
  return [];
}

async function ensureDeviceReady() {
  const started = runQuiet(adbBin, ['start-server'], 8_000);
  if (started === null) {
    restartAdbServer();
  }

  let devices = await discoverInitialDevices();

  // If a USB phone is plugged in but awaiting authorization, give the user a moment to tap Allow.
  const unauthorizedPhysical = devices.find(
    (d) => isPhysicalSerial(d.serial) && d.state === 'unauthorized',
  );
  if (unauthorizedPhysical) {
    await waitForUnauthorizedDevice(unauthorizedPhysical.serial);
    devices = getAttachedDevices();
  }

  // Prefer a connected physical Android phone over an emulator.
  const onlinePhysical = devices.find((d) => isPhysicalSerial(d.serial) && d.state === 'device');
  if (onlinePhysical) {
    return { serial: onlinePhysical.serial, isPhysical: true };
  }

  const onlineEmulator = devices.find((d) => !isPhysicalSerial(d.serial) && d.state === 'device');
  if (onlineEmulator && isBootComplete(onlineEmulator.serial)) {
    return { serial: onlineEmulator.serial, isPhysical: false };
  }

  // Only spawn an emulator if no emulator transport is already booting.
  const anyEmulator = devices.find((d) => !isPhysicalSerial(d.serial));
  if (!anyEmulator) {
    const avdsOut = runQuiet(emulatorBin, ['-list-avds']);
    const avds = (avdsOut || '')
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line && !line.includes(' '));

    const targetAvd = process.env.EXPO_ANDROID_AVD || avds[0];
    if (!targetAvd) {
      throw new Error(
        'No Android device connected and no Android Virtual Devices (AVDs) found. ' +
          'Plug in a phone with USB debugging enabled or create an AVD in Android Studio.',
      );
    }

    console.log(`› Booting Android emulator ${targetAvd} (cold boot)...`);
    const child = spawn(emulatorBin, ['-avd', targetAvd, '-no-snapshot-load'], {
      detached: true,
      stdio: 'ignore',
    });
    child.unref();
  } else {
    console.log(`› Waiting for ${anyEmulator.serial} to finish booting...`);
  }

  const deadline = Date.now() + 180_000;
  while (Date.now() < deadline) {
    const current = getAttachedDevices();
    const physicalNow = current.find((d) => isPhysicalSerial(d.serial) && d.state === 'device');
    if (physicalNow) {
      return { serial: physicalNow.serial, isPhysical: true };
    }
    const emuNow = current.find((d) => !isPhysicalSerial(d.serial) && d.state === 'device');
    if (emuNow && isBootComplete(emuNow.serial)) {
      return { serial: emuNow.serial, isPhysical: false };
    }
    await sleep(2_000);
  }

  throw new Error('Timed out waiting for Android device to finish booting.');
}

function resolveProxyEnv() {
  const env = { ...process.env };
  const hasExplicitProxy = Boolean(
    env.HTTPS_PROXY || env.https_proxy || env.HTTP_PROXY || env.http_proxy,
  );
  if (hasExplicitProxy) {
    env.NODE_USE_ENV_PROXY = env.NODE_USE_ENV_PROXY || '1';
    return env;
  }

  if (!isWin) return env;

  const regKey = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings';
  const enabledOut = runQuiet('reg.exe', ['query', regKey, '/v', 'ProxyEnable']);
  if (!enabledOut || !/0x1\b/i.test(enabledOut)) return env;

  const serverOut = runQuiet('reg.exe', ['query', regKey, '/v', 'ProxyServer']);
  const match = serverOut?.match(/ProxyServer\s+REG_\w+\s+(.+)/i);
  const rawServer = match?.[1]?.trim();
  if (!rawServer) return env;

  let proxyTarget = rawServer;
  if (rawServer.includes('=')) {
    const entries = Object.fromEntries(
      rawServer
        .split(';')
        .map((pair) => pair.split('='))
        .filter(([k, v]) => k && v)
        .map(([k, v]) => [k.toLowerCase().trim(), v.trim()]),
    );
    proxyTarget = entries.https || entries.http || '';
  }
  if (!proxyTarget) return env;

  const proxyUrl = /^https?:\/\//i.test(proxyTarget) ? proxyTarget : `http://${proxyTarget}`;
  console.log(`› Using Windows system proxy ${proxyUrl} for Expo CLI`);
  env.HTTP_PROXY = proxyUrl;
  env.HTTPS_PROXY = proxyUrl;
  env.NO_PROXY = env.NO_PROXY || 'localhost,127.0.0.1,::1';
  env.NODE_USE_ENV_PROXY = '1';
  return env;
}

async function main() {
  const { serial, isPhysical } = await ensureDeviceReady();
  console.log(`› Device ${serial} ready — forwarding tcp:${port} via adb reverse`);
  runQuiet(adbBin, ['-s', serial, 'reverse', `tcp:${port}`, `tcp:${port}`]);

  if ((isPhysical && !disableScrcpy) || forceScrcpy) {
    launchScrcpy(serial);
  }

  const hasHostFlag = extraArgs.some(
    (a) =>
      a === '--localhost' ||
      a === '--lan' ||
      a === '--tunnel' ||
      a === '--host' ||
      a === '-m' ||
      a.startsWith('--host='),
  );
  const expoCli = require.resolve('expo/bin/cli');
  const expoArgs = [
    expoCli,
    'start',
    '--android',
    ...(hasHostFlag ? [] : ['--localhost']),
    ...extraArgs,
  ];

  const expo = spawn(process.execPath, expoArgs, {
    stdio: 'inherit',
    env: resolveProxyEnv(),
  });

  expo.on('exit', (code, signal) => {
    if (signal) {
      process.kill(process.pid, signal);
    } else {
      process.exit(code ?? 0);
    }
  });
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
