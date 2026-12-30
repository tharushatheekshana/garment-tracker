import { DatabaseSync } from 'node:sqlite';

import { expect, test } from '@playwright/test';

import { queueSample, releasedSample } from '../src/data/gate-samples';
import { GateDatabase } from '../src/server/gate-database';
import { NotificationWorker } from '../src/server/notification-worker';
import { SyncQueue } from '../src/services/sync-queue';
import type { NotificationChannel, QueueData } from '../src/types/gate';

test('backend aggregate totals, route search and vehicle search', () => {
  const db = new GateDatabase(':memory:');
  try {
    expect(db.shipments().summary).toEqual({ total: 23, inTransit: 6, received: 16, flagged: 1 });
    expect(db.shipments('wp lb4521').shipments[0].id).toBe('TRF-2610-0418');
    expect(db.shipments('Katunayake Kandy').shipments.map(s => s.id)).toEqual(['TRF-2610-0411']);
  } finally { db.close(); }
});
test('backend idempotency, replay detection, invalid signatures and plate validation', () => {
  const db = new GateDatabase(':memory:');
  try {
    const { fresh, exited } = db.createDemoPasses();
    const input = { id: 'test-scan-0001', ...fresh, scannedAt: new Date().toISOString() };
    const released = db.recordScan(input);
    expect(released.outcome).toBe('released');
    expect(db.recordScan(input)).toEqual(released);
    expect(() => db.recordScan({ ...input, vehicle: 'WRONG-123' })).toThrow(/different scan data/);
    expect(db.recordScan({ ...input, id: 'test-scan-0002' })).toMatchObject({ signature: 'valid', reason: 'already-exited', outcome: 'rejected' });
    expect(db.recordScan({ ...input, ...exited, id: 'test-scan-0003' })).toMatchObject({ signature: 'valid', reason: 'already-exited', vehicle: 'WP CAB-1123' });
    expect(db.recordScan({ ...input, id: 'test-scan-0004', token: `${fresh.token}tampered` })).toMatchObject({ signature: 'invalid', outcome: 'rejected' });
    const other = db.createDemoPasses().fresh;
    expect(db.recordScan({ ...input, ...other, id: 'test-scan-0005', vehicle: 'WP WRONG-1' })).toMatchObject({ signature: 'valid', reason: 'vehicle-mismatch' });
  } finally { db.close(); }
});
test('concurrent queue retries share uploads and keep pending records on partial failure', async () => {
  let saved: QueueData | null = null;
  const calls: string[] = [];
  let fail = true;
  const queue = new SyncQueue({
    initial: queueSample(), online: true,
    storage: { load: async () => saved, save: async data => { saved = structuredClone(data); } },
    upload: async scan => {
      calls.push(scan.id);
      await new Promise(resolve => setTimeout(resolve, 10));
      if (scan.id === 'preview-0429' && fail) throw new Error('Connection lost');
      return { ...releasedSample, scanId: scan.id };
    },
  });
  await Promise.all([queue.retry(), queue.retry(), queue.retry()]);
  expect(calls).toEqual(['preview-0431', 'preview-0429']);
  expect(queue.getSnapshot().scans.filter(s => s.status === 'pending')).toHaveLength(2);
  fail = false;
  await Promise.all([queue.retry(), queue.retry()]);
  expect(calls.filter(id => id === 'preview-0431')).toHaveLength(1);
  expect(queue.getSnapshot().scans.filter(s => s.status === 'pending')).toHaveLength(0);
  const restored = new SyncQueue({ storage: { load: async () => saved, save: async () => {} }, online: true, upload: async () => { throw new Error('Must not upload acknowledged scans'); } });
  await restored.retry();
  expect(restored.getSnapshot().scans.filter(s => s.status === 'pending')).toHaveLength(0);
});
test('offline, bad acknowledgment and storage failure preserve pending scans', async () => {
  let calls = 0;
  const queue = new SyncQueue({ initial: queueSample(), storage: { load: async () => null, save: async () => {} }, upload: async () => { calls++; return releasedSample; } });
  await queue.retry(); await queue.retry();
  expect(calls).toBe(0);
  expect(queue.getSnapshot().scans.filter(s => s.status === 'pending')).toHaveLength(3);
  queue.setOnline(true); await queue.retry();
  expect(queue.getSnapshot().scans.filter(s => s.status === 'pending')).toHaveLength(3);
  const broken = new SyncQueue({ storage: { load: async () => { throw new Error('Storage denied'); }, save: async () => {} }, upload: async () => releasedSample });
  await broken.initialize();
  expect(broken.getSnapshot().ready).toBe(false);
  expect(broken.getSnapshot().message).toContain('have not been changed');
});

test('scan outcomes and signing keys survive reopening the database', () => {
  const path = test.info().outputPath('persistence.sqlite');
  const first = new GateDatabase(path);
  const pass = first.createDemoPasses().fresh;
  const scan = { id: 'persistent-scan-0001', ...pass, scannedAt: new Date().toISOString() };
  const result = first.recordScan(scan);
  first.close();
  const reopened = new GateDatabase(path);
  try {
    expect(reopened.result(scan.id)).toEqual(result);
    expect(reopened.recordScan(scan)).toEqual(result);
    expect(reopened.recordScan({ ...scan, id: 'persistent-scan-0002' })).toMatchObject({ signature: 'valid', reason: 'already-exited' });
  } finally { reopened.close(); }
});

test('entry scans transition in-transit to arrived, verify seal, and reject voided passes', () => {
  const db = new GateDatabase(':memory:');
  try {
    const demo = db.createDemoPasses();
    const now = new Date().toISOString();

    // Exit scan on voided pass is rejected.
    const voidedExit = db.recordScan({
      id: 'void-exit-0001',
      token: demo.voided.token,
      vehicle: demo.voided.vehicle,
      scannedAt: now,
      mode: 'exit',
    });
    expect(voidedExit).toMatchObject({ outcome: 'rejected', signature: 'valid', reason: 'voided-pass' });

    // Entry scan on voided pass is rejected.
    const voidedEntry = db.recordScan({
      id: 'void-entry-0001',
      token: demo.voided.token,
      vehicle: demo.voided.vehicle,
      scannedAt: now,
      mode: 'entry',
      sealNumber: '8841',
      sealIntact: true,
    });
    expect(voidedEntry).toMatchObject({ outcome: 'rejected', signature: 'valid', reason: 'voided-pass' });

    // Entry scan on awaiting-exit pass (not yet exited) is rejected.
    const notInTransit = db.recordScan({
      id: 'entry-not-transit-0001',
      token: demo.fresh.token,
      vehicle: demo.fresh.vehicle,
      scannedAt: now,
      mode: 'entry',
      sealNumber: '8841',
      sealIntact: true,
    });
    expect(notInTransit).toMatchObject({ outcome: 'rejected', signature: 'valid', reason: 'not-in-transit' });

    // Entry scan with mismatched seal or broken seal is rejected without mutating shipment.
    const wrongSeal = db.recordScan({
      id: 'entry-bad-seal-0001',
      token: demo.inTransit.token,
      vehicle: demo.inTransit.vehicle,
      scannedAt: now,
      mode: 'entry',
      sealNumber: '9999',
      sealIntact: true,
    });
    expect(wrongSeal).toMatchObject({ outcome: 'rejected', reason: 'seal-mismatch', sealVerified: false });

    const brokenSeal = db.recordScan({
      id: 'entry-broken-seal-0001',
      token: demo.inTransit.token,
      vehicle: demo.inTransit.vehicle,
      scannedAt: now,
      mode: 'entry',
      sealNumber: '8841',
      sealIntact: false,
    });
    expect(brokenSeal).toMatchObject({ outcome: 'rejected', reason: 'seal-mismatch', sealVerified: false });

    // Valid entry scan with matching plate and seal transitions in-transit -> arrived.
    const admitted = db.recordScan({
      id: 'entry-admit-0001',
      token: demo.inTransit.token,
      vehicle: demo.inTransit.vehicle,
      scannedAt: now,
      mode: 'entry',
      sealNumber: '#8841',
      sealIntact: true,
      gate: 'Main Gate · Washing Plant',
    });
    expect(admitted).toMatchObject({
      outcome: 'admitted',
      signature: 'valid',
      sealVerified: true,
      shipment: { status: 'arrived', entryGate: 'Main Gate · Washing Plant' },
    });
    expect(admitted.arrivedAt).toBeTruthy();

    // Scanning the same arrived pass again in entry mode is rejected.
    const duplicateEntry = db.recordScan({
      id: 'entry-admit-0002',
      token: demo.inTransit.token,
      vehicle: demo.inTransit.vehicle,
      scannedAt: now,
      mode: 'entry',
      sealNumber: '8841',
      sealIntact: true,
    });
    expect(duplicateEntry).toMatchObject({ outcome: 'rejected', signature: 'valid', reason: 'already-arrived' });
  } finally { db.close(); }
});

test('manual lookup records supervisor audit log and summary tracks daily gate counters', () => {
  const db = new GateDatabase(':memory:');
  try {
    const found = db.lookupPass({
      transferId: '2610-0418',
      officerId: 'TRD-04217',
      mode: 'entry',
      reason: 'damaged-qr',
    });
    expect(found.found).toBe(true);
    expect(found.transferId).toBe('TRF-2610-0418');
    expect(found.passToken).toMatch(/^TP1\.TRF-2610-0418\./);
    expect(found.audit).toMatchObject({
      transferId: 'TRF-2610-0418',
      officerId: 'TRD-04217',
      mode: 'entry',
      found: true,
      shipmentStatus: 'in-transit',
    });

    const missing = db.lookupPass({
      transferId: 'TRF-9999-9999',
      officerId: 'TRD-04217',
      mode: 'exit',
    });
    expect(missing.found).toBe(false);
    expect(missing.passToken).toBeUndefined();
    expect(db.manualLookupAudits()).toHaveLength(2);
    expect(() => db.lookupPass({ transferId: 'BAD' })).toThrow(/valid transfer ID/i);

    const demo = db.createDemoPasses();
    const now = new Date().toISOString();
    db.recordScan({ id: 'summary-exit-0001', token: demo.fresh.token, vehicle: demo.fresh.vehicle, scannedAt: now, mode: 'exit' });
    db.recordScan({ id: 'summary-entry-0001', token: demo.inTransit.token, vehicle: demo.inTransit.vehicle, scannedAt: now, mode: 'entry', sealNumber: '8841', sealIntact: true });
    db.recordScan({ id: 'summary-void-0001', token: demo.voided.token, vehicle: demo.voided.vehicle, scannedAt: now, mode: 'exit' });

    const summary = db.summary();
    expect(summary.outToday).toBe(2); // demo.fresh released now + demo.inTransit departed 103m ago today
    expect(summary.inToday).toBe(1);
    expect(summary.rejectedToday).toBe(1);
    expect(summary.flagged).toBe(2); // 1 seeded flagged shipment + 1 rejected scan today
    expect(summary.manualLookupsToday).toBe(2);
    expect(summary.totals.arrived).toBe(1);
    expect(summary.totals.voided).toBe(1);
    expect(summary.pendingNotifications).toBeGreaterThan(0);
  } finally { db.close(); }
});

test('notification delivery worker delivers across push, SMS, and email with backoff and retries', async () => {
  const db = new GateDatabase(':memory:');
  try {
    const demo = db.createDemoPasses();
    db.recordScan({
      id: 'notif-reject-0001',
      token: demo.voided.token,
      vehicle: demo.voided.vehicle,
      scannedAt: new Date().toISOString(),
      mode: 'exit',
    });

    const initial = db.notifications();
    expect(initial.summary.pending).toBe(3); // security-alert fans out to push + sms + email
    expect(initial.notifications.map((n) => n.channel).sort()).toEqual(['email', 'push', 'sms']);

    let clock = Date.now();
    let failSmsOnce = true;
    const deliveredChannels: NotificationChannel[] = [];
    const worker = new NotificationWorker({
      db,
      baseBackoffMs: 1000,
      now: () => new Date(clock),
      transport: {
        push: async (item) => { deliveredChannels.push('push'); return { providerMessageId: `p-${item.id}` }; },
        sms: async (item) => {
          if (failSmsOnce) {
            failSmsOnce = false;
            throw new Error('SMS gateway timeout');
          }
          deliveredChannels.push('sms');
          return { providerMessageId: `s-${item.id}` };
        },
        email: async (item) => { deliveredChannels.push('email'); return { providerMessageId: `e-${item.id}` }; },
      },
    });

    const firstPass = await worker.processBatch();
    expect(firstPass).toMatchObject({ claimed: 3, delivered: 2, retried: 1, failed: 0 });
    expect(deliveredChannels.sort()).toEqual(['email', 'push']);

    // Before backoff elapses, SMS is not claimed yet.
    const tooEarly = await worker.processBatch();
    expect(tooEarly.claimed).toBe(0);

    // After backoff elapses, SMS is retried and delivered.
    clock += 2000;
    const secondPass = await worker.processBatch();
    expect(secondPass).toMatchObject({ claimed: 1, delivered: 1, retried: 0, failed: 0 });
    expect(db.notifications().summary).toMatchObject({ total: 3, delivered: 3, pending: 0, failed: 0 });

    // Exhausting max attempts marks permanently failed.
    db.recordScan({
      id: 'notif-fail-0001',
      token: demo.fresh.token,
      vehicle: demo.fresh.vehicle,
      scannedAt: new Date(clock).toISOString(),
      mode: 'exit',
    });
    const failingWorker = new NotificationWorker({
      db,
      baseBackoffMs: 100,
      now: () => new Date(clock),
      transport: {
        push: async () => { throw new Error('Push down'); },
        sms: async () => { throw new Error('SMS down'); },
        email: async () => { throw new Error('Email down'); },
      },
    });
    for (let i = 0; i < 5; i++) {
      await failingWorker.processBatch();
      clock += 60000;
    }
    expect(db.notifications({ status: 'failed' }).notifications).toHaveLength(2);
  } finally { db.close(); }
});

test('legacy notifications schema migrates cleanly on database open', () => {
  const path = test.info().outputPath('legacy-notifications.sqlite');
  const legacy = new DatabaseSync(path);
  legacy.exec(`
    CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE shipments (id TEXT PRIMARY KEY, data TEXT NOT NULL, position INTEGER NOT NULL);
    CREATE TABLE scans (id TEXT PRIMARY KEY, fingerprint TEXT NOT NULL, result TEXT NOT NULL);
    CREATE TABLE notifications (id TEXT PRIMARY KEY, kind TEXT NOT NULL, payload TEXT NOT NULL, delivered_at TEXT);
    INSERT INTO notifications VALUES ('old-1', 'security-alert', '{"ok":true}', NULL);
  `);
  legacy.close();

  const migrated = new GateDatabase(path, false);
  try {
    const { notifications } = migrated.notifications();
    expect(notifications).toHaveLength(1);
    expect(notifications[0]).toMatchObject({ id: 'old-1', kind: 'security-alert', channel: 'push', status: 'pending' });
  } finally { migrated.close(); }
});
