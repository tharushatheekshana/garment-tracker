// Imported only by +api routes and backend tests. Never import this from a screen.
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import { shipmentSamples } from '../data/gate-samples';
import type {
  DemoPassesResponse,
  GateSummary,
  ManualLookupAuditEntry,
  ManualLookupResponse,
  NotificationChannel,
  NotificationKind,
  NotificationRecord,
  NotificationStatus,
  NotificationSummary,
  ScanMode,
  ScanRequest,
  ScanResult,
  Shipment,
  ShipmentList,
  ShipmentStatus,
} from '../types/gate';
import { gateDay, matchesShipment } from '../utils/gate-format';

function normalizeVehicle(value: string) {
  return value.replace(/\s/g, '').toUpperCase();
}

function normalizeSeal(value: string) {
  return value.replace(/[#\s-]/g, '').toUpperCase();
}

const CHANNELS_BY_KIND: Record<NotificationKind, readonly NotificationChannel[]> = {
  'receiving-gate': ['push', 'email'],
  'receiving-bay': ['push', 'sms'],
  'security-alert': ['push', 'sms', 'email'],
  'supervisor-audit': ['push', 'email'],
};

function recipientFor(kind: NotificationKind, channel: NotificationChannel): string {
  if (channel === 'push') {
    return process.env.GATE_PUSH_RECIPIENT_TOKEN?.trim() || `topic:${kind}`;
  }
  if (channel === 'sms') {
    return process.env.GATE_SUPERVISOR_PHONE?.trim() || 'supervisor-sms';
  }
  if (kind === 'receiving-gate' || kind === 'receiving-bay') {
    return process.env.GATE_RECEIVING_EMAIL?.trim() || 'receiving@trendypass.local';
  }
  return process.env.GATE_SUPERVISOR_EMAIL?.trim() || 'supervisor@trendypass.local';
}

function parseNotificationRow(row: Record<string, unknown>): NotificationRecord {
  return {
    id: String(row.id),
    eventId: String(row.event_id || row.id),
    kind: String(row.kind) as NotificationKind,
    channel: (String(row.channel || 'push') as NotificationChannel),
    recipient: String(row.recipient || ''),
    subject: String(row.subject || ''),
    body: String(row.body || ''),
    payload: JSON.parse(String(row.payload || '{}')) as Record<string, unknown>,
    status: (String(row.status || (row.delivered_at ? 'delivered' : 'pending')) as NotificationStatus),
    attempts: Number(row.attempts ?? 0),
    maxAttempts: Number(row.max_attempts ?? 5),
    nextAttemptAt: String(row.next_attempt_at || ''),
    lastError: row.last_error == null ? null : String(row.last_error),
    providerMessageId: row.provider_message_id == null ? null : String(row.provider_message_id),
    createdAt: String(row.created_at || ''),
    deliveredAt: row.delivered_at == null ? null : String(row.delivered_at),
  };
}

export class GateError extends Error {
  status: number;
  constructor(message: string, status = 400) { super(message); this.status = status; }
}

export class GateDatabase {
  private db: DatabaseSync;
  private secret: string;
  constructor(path: string, seed = true) {
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
    this.db = new DatabaseSync(path);
    this.db.exec(`PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;
      CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS shipments (id TEXT PRIMARY KEY, data TEXT NOT NULL, position INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS scans (id TEXT PRIMARY KEY, fingerprint TEXT NOT NULL, result TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS manual_lookup_audit (
        id TEXT PRIMARY KEY,
        transfer_id TEXT NOT NULL,
        officer_id TEXT NOT NULL,
        mode TEXT NOT NULL,
        found INTEGER NOT NULL,
        shipment_status TEXT,
        reason TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS notifications (
        id TEXT PRIMARY KEY,
        event_id TEXT NOT NULL DEFAULT '',
        kind TEXT NOT NULL,
        channel TEXT NOT NULL DEFAULT 'push',
        recipient TEXT NOT NULL DEFAULT '',
        subject TEXT NOT NULL DEFAULT '',
        body TEXT NOT NULL DEFAULT '',
        payload TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending',
        attempts INTEGER NOT NULL DEFAULT 0,
        max_attempts INTEGER NOT NULL DEFAULT 5,
        next_attempt_at TEXT NOT NULL DEFAULT '',
        last_error TEXT,
        provider_message_id TEXT,
        created_at TEXT NOT NULL DEFAULT '',
        delivered_at TEXT
      );`);
    this.ensureNotificationsSchema();
    this.db.prepare('INSERT OR IGNORE INTO meta VALUES (?, ?)').run('signing-secret', randomBytes(32).toString('hex'));
    this.secret = process.env.GATE_PASS_SECRET || String(this.db.prepare('SELECT value FROM meta WHERE key = ?').get('signing-secret')!.value);
    if (seed && !this.db.prepare('SELECT id FROM shipments LIMIT 1').get()) this.seed();
  }
  private ensureNotificationsSchema() {
    const columns = new Set(
      this.db
        .prepare('PRAGMA table_info(notifications)')
        .all()
        .map((row) => String(row.name)),
    );
    const additions: readonly [string, string][] = [
      ['event_id', "TEXT NOT NULL DEFAULT ''"],
      ['channel', "TEXT NOT NULL DEFAULT 'push'"],
      ['recipient', "TEXT NOT NULL DEFAULT ''"],
      ['subject', "TEXT NOT NULL DEFAULT ''"],
      ['body', "TEXT NOT NULL DEFAULT ''"],
      ['status', "TEXT NOT NULL DEFAULT 'pending'"],
      ['attempts', 'INTEGER NOT NULL DEFAULT 0'],
      ['max_attempts', 'INTEGER NOT NULL DEFAULT 5'],
      ['next_attempt_at', "TEXT NOT NULL DEFAULT ''"],
      ['last_error', 'TEXT'],
      ['provider_message_id', 'TEXT'],
      ['created_at', "TEXT NOT NULL DEFAULT ''"],
    ];
    for (const [name, definition] of additions) {
      if (!columns.has(name)) {
        this.db.exec(`ALTER TABLE notifications ADD COLUMN ${name} ${definition}`);
      }
    }
    this.db.exec(
      'CREATE INDEX IF NOT EXISTS idx_notifications_due ON notifications (status, next_attempt_at)',
    );
  }
  private enqueueNotificationEvent(
    eventId: string,
    kind: NotificationKind,
    subject: string,
    body: string,
    payload: Record<string, unknown>,
    createdAt: string,
  ) {
    const stmt = this.db.prepare(`
      INSERT OR IGNORE INTO notifications (
        id, event_id, kind, channel, recipient, subject, body, payload,
        status, attempts, max_attempts, next_attempt_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', 0, 5, ?, ?)
    `);
    const serialized = JSON.stringify(payload);
    for (const channel of CHANNELS_BY_KIND[kind]) {
      stmt.run(
        `${eventId}:${channel}`,
        eventId,
        kind,
        channel,
        recipientFor(kind, channel),
        subject,
        body,
        serialized,
        createdAt,
        createdAt,
      );
    }
  }
  close() { this.db.close(); }
  getConnection(): DatabaseSync { return this.db; }
  private tableExists(tableName: string): boolean {
    const row = this.db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?")
      .get(tableName);
    return Boolean(row);
  }
  private mapNormalizedRowToShipment(row: Record<string, unknown>): Shipment {
    const originShort = String(row.origin_short || row.origin_branch_id || '');
    const destShort = String(row.dest_short || row.destination_branch_id || '');
    const destName = String(row.dest_name || destShort);
    const declaredPieces = Number(row.declared_pieces ?? 0);
    const receivedPieces = row.received_pieces == null ? null : Number(row.received_pieces);
    const status = String(row.status) as ShipmentStatus;
    const piecesSummary =
      status === 'received' || status === 'flagged'
        ? `${(receivedPieces ?? declaredPieces).toLocaleString('en-US')}/${declaredPieces.toLocaleString('en-US')}`
        : `${declaredPieces.toLocaleString('en-US')} pcs`;
    const etaIso = row.expected_arrival_at == null ? '' : String(row.expected_arrival_at);
    const etaLabel =
      etaIso && Number.isFinite(Date.parse(etaIso))
        ? new Date(etaIso).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })
        : '—';
    return {
      id: String(row.id),
      from: originShort,
      to: destShort,
      destination: destName,
      gate: String(row.origin_gate || 'Main Gate'),
      entryGate: String(row.dest_gate || 'Main Gate'),
      vehicle: String(row.vehicle_plate || ''),
      pieces: declaredPieces,
      bundles: Number(row.bundles ?? 0),
      style: String(row.style_no || '—'),
      expectedArrival: etaLabel,
      status,
      departed: row.departed_at == null ? '' : String(row.departed_at),
      arrivedAt: row.arrived_at == null ? undefined : String(row.arrived_at),
      voidedAt: row.voided_at == null ? undefined : String(row.voided_at),
      sealNumber: row.seal_number == null ? undefined : String(row.seal_number),
      driverName: row.driver_name == null ? undefined : String(row.driver_name),
      subtitle: `${originShort} → ${destShort} · ${piecesSummary}`,
    };
  }
  private loadShipmentById(transferId: string): Shipment | undefined {
    const row = this.db.prepare('SELECT data FROM shipments WHERE id = ?').get(transferId);
    if (row) return JSON.parse(String(row.data)) as Shipment;
    if (!this.tableExists('shipment_records')) return undefined;
    const normalized = this.db
      .prepare(`
        SELECT
          sr.*,
          ob.short_name AS origin_short,
          ob.gate_name AS origin_gate,
          db2.name AS dest_name,
          db2.short_name AS dest_short,
          db2.gate_name AS dest_gate,
          st.style_no AS style_no,
          v.plate AS vehicle_plate,
          d.full_name AS driver_name
        FROM shipment_records sr
        JOIN branches ob ON ob.id = sr.origin_branch_id
        JOIN branches db2 ON db2.id = sr.destination_branch_id
        LEFT JOIN styles st ON st.id = sr.style_id
        LEFT JOIN vehicles v ON v.id = sr.vehicle_id
        LEFT JOIN drivers d ON d.id = sr.driver_id
        WHERE sr.id = ?
      `)
      .get(transferId) as Record<string, unknown> | undefined;
    return normalized ? this.mapNormalizedRowToShipment(normalized) : undefined;
  }
  private listAllShipments(): Shipment[] {
    const legacy = this.db
      .prepare('SELECT data FROM shipments ORDER BY position, id')
      .all()
      .map((row) => JSON.parse(String(row.data)) as Shipment);
    if (!this.tableExists('shipment_records')) return legacy;

    const demoSeeded = Boolean(
      this.db.prepare("SELECT value FROM meta WHERE key = 'gate-demo-seed-v1'").get(),
    );
    if (demoSeeded) return legacy;

    const byId = new Map<string, Shipment>();
    for (const item of legacy) byId.set(item.id, item);

    const normalizedRows = this.db
      .prepare(`
        SELECT
          sr.*,
          ob.short_name AS origin_short,
          ob.gate_name AS origin_gate,
          db2.name AS dest_name,
          db2.short_name AS dest_short,
          db2.gate_name AS dest_gate,
          st.style_no AS style_no,
          v.plate AS vehicle_plate,
          d.full_name AS driver_name
        FROM shipment_records sr
        JOIN branches ob ON ob.id = sr.origin_branch_id
        JOIN branches db2 ON db2.id = sr.destination_branch_id
        LEFT JOIN styles st ON st.id = sr.style_id
        LEFT JOIN vehicles v ON v.id = sr.vehicle_id
        LEFT JOIN drivers d ON d.id = sr.driver_id
        ORDER BY sr.updated_at DESC, sr.id DESC
      `)
      .all() as Record<string, unknown>[];

    for (const row of normalizedRows) {
      const mapped = this.mapNormalizedRowToShipment(row);
      if (!byId.has(mapped.id)) {
        byId.set(mapped.id, mapped);
      }
    }
    return [...byId.values()];
  }
  private syncNormalizedOnGateEvent(event: {
    shipmentId: string;
    fromStatus: ShipmentStatus;
    toStatus: ShipmentStatus;
    eventType: 'gate_exit' | 'gate_entry' | 'voided';
    now: string;
    gate?: string;
    vehicle?: string;
    sealNumber?: string;
  }) {
    if (!this.tableExists('shipment_records')) return;
    const row = this.db
      .prepare('SELECT id, origin_branch_id, destination_branch_id FROM shipment_records WHERE id = ?')
      .get(event.shipmentId) as Record<string, unknown> | undefined;

    if (row) {
      if (event.eventType === 'gate_exit') {
        this.db
          .prepare(
            "UPDATE shipment_records SET status = 'in-transit', departed_at = COALESCE(departed_at, ?), updated_at = ? WHERE id = ?",
          )
          .run(event.now, event.now, event.shipmentId);
      } else if (event.eventType === 'gate_entry') {
        this.db
          .prepare(
            "UPDATE shipment_records SET status = 'arrived', arrived_at = ?, updated_at = ? WHERE id = ?",
          )
          .run(event.now, event.now, event.shipmentId);
      } else if (event.eventType === 'voided') {
        this.db
          .prepare(
            "UPDATE shipment_records SET status = 'voided', voided_at = ?, updated_at = ? WHERE id = ?",
          )
          .run(event.now, event.now, event.shipmentId);
      }
    }

    if (this.tableExists('audit_events')) {
      const branchId =
        event.eventType === 'gate_entry'
          ? (row?.destination_branch_id ? String(row.destination_branch_id) : null)
          : (row?.origin_branch_id ? String(row.origin_branch_id) : null);
      const summary =
        event.eventType === 'gate_exit'
          ? `Gate exit · ${event.vehicle || event.shipmentId}`
          : event.eventType === 'gate_entry'
            ? `Gate entry · ${event.vehicle || event.shipmentId}${event.sealNumber ? ` · Seal #${event.sealNumber}` : ''}`
            : `Gate pass voided · ${event.shipmentId}`;
      this.db
        .prepare(`
          INSERT INTO audit_events (
            id, shipment_id, event_type, actor_id, actor_name, branch_id,
            from_status, to_status, summary, metadata_json, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          `evt_gate_${Date.now().toString(36)}_${randomBytes(4).toString('hex')}`,
          event.shipmentId,
          event.eventType,
          'gate-officer',
          'Gate Security',
          branchId,
          event.fromStatus,
          event.toStatus,
          summary,
          JSON.stringify({ gate: event.gate ?? null, vehicle: event.vehicle ?? null }),
          event.now,
        );
    }
  }
  upsertShipment(shipment: Shipment, position = 100) {
    this.putShipment(shipment, position);
  }
  enqueueNotification(
    eventId: string,
    kind: NotificationKind,
    subject: string,
    body: string,
    payload: Record<string, unknown>,
    createdAt = new Date().toISOString(),
  ) {
    this.enqueueNotificationEvent(eventId, kind, subject, body, payload, createdAt);
  }
  private putShipment(shipment: Shipment, position = 100) {
    this.db.prepare('INSERT INTO shipments VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data').run(shipment.id, JSON.stringify(shipment), position);
  }
  private seed() {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      shipmentSamples.shipments.forEach((item, index) => this.putShipment(item, index));
      // The other 19 transfers make the daily totals real aggregate queries.
      for (let i = 0; i < 19; i++) this.putShipment({
        ...shipmentSamples.shipments[0], id: `TRF-2610-${String(380 + i).padStart(4, '0')}`,
        status: i < 4 ? 'in-transit' : 'received',
        subtitle: `Biyagama → Katunayake · ${i < 4 ? '1,500 pcs' : '1,500/1,500'}`,
      }, i + 4);
      this.db.prepare("INSERT OR IGNORE INTO meta (key, value) VALUES ('gate-demo-seed-v1', ?)").run(new Date().toISOString());
      this.db.exec('COMMIT');
    } catch (error) { this.db.exec('ROLLBACK'); throw error; }
  }
  shipments(query = ''): ShipmentList {
    const all = this.listAllShipments();
    return {
      shipments: all.filter(item => matchesShipment(query, item)).slice(0, query.trim() ? 100 : 4),
      summary: {
        total: all.length,
        inTransit: all.filter(item => item.status === 'in-transit').length,
        received: all.filter(item => item.status === 'received').length,
        flagged: all.filter(item => item.status === 'flagged').length,
      },
    };
  }
  summary(day?: string): GateSummary {
    const targetDay = day?.trim() || gateDay(new Date());
    if (!/^\d{4}-\d{2}-\d{2}$/.test(targetDay)) {
      throw new GateError('Day must use YYYY-MM-DD format.', 400);
    }
    const allShipments = this.listAllShipments();
    const allScans = this.db
      .prepare('SELECT result FROM scans')
      .all()
      .map((row) => JSON.parse(String(row.result)) as ScanResult);
    const auditDates = this.db
      .prepare('SELECT created_at FROM manual_lookup_audit')
      .all()
      .map((row) => String(row.created_at));
    const pendingRow = this.db
      .prepare("SELECT COUNT(*) AS count FROM notifications WHERE status IN ('pending', 'processing')")
      .get();

    const outIds = new Set<string>();
    const inIds = new Set<string>();
    let rejectedToday = 0;

    for (const scan of allScans) {
      if (!scan.recordedAt || gateDay(scan.recordedAt) !== targetDay) continue;
      if (scan.outcome === 'released') outIds.add(scan.transferId);
      else if (scan.outcome === 'admitted') inIds.add(scan.transferId);
      else if (scan.outcome === 'rejected') rejectedToday++;
    }
    for (const shipment of allShipments) {
      if (shipment.departed && Number.isFinite(Date.parse(shipment.departed)) && gateDay(shipment.departed) === targetDay) {
        outIds.add(shipment.id);
      }
      if (shipment.arrivedAt && Number.isFinite(Date.parse(shipment.arrivedAt)) && gateDay(shipment.arrivedAt) === targetDay) {
        inIds.add(shipment.id);
      }
    }

    const totals = {
      total: allShipments.length,
      awaitingExit: allShipments.filter((s) => s.status === 'awaiting-exit').length,
      inTransit: allShipments.filter((s) => s.status === 'in-transit').length,
      arrived: allShipments.filter((s) => s.status === 'arrived').length,
      received: allShipments.filter((s) => s.status === 'received').length,
      flagged: allShipments.filter((s) => s.status === 'flagged').length,
      voided: allShipments.filter((s) => s.status === 'voided').length,
    };

    const manualLookupsToday = auditDates.filter((ts) => Number.isFinite(Date.parse(ts)) && gateDay(ts) === targetDay).length;

    return {
      day: targetDay,
      outToday: outIds.size,
      inToday: inIds.size,
      flagged: totals.flagged + rejectedToday,
      rejectedToday,
      manualLookupsToday,
      pendingNotifications: Number(pendingRow?.count ?? 0),
      totals,
    };
  }
  signPass(id: string, expires = Date.now() + 86400000) {
    const payload = `TP1.${id}.${expires}`;
    return `${payload}.${createHmac('sha256', this.secret).update(payload).digest('hex')}`;
  }
  private verify(token: string) {
    const parts = token.split('.');
    if (parts.length !== 4 || parts[0] !== 'TP1' || !/^TRF-\d{4}-\d{4}$/.test(parts[1]) || !/^\d{13}$/.test(parts[2]) || !/^[a-f0-9]{64}$/.test(parts[3])) return null;
    const expected = createHmac('sha256', this.secret).update(parts.slice(0, 3).join('.')).digest();
    if (!timingSafeEqual(expected, Buffer.from(parts[3], 'hex')) || Number(parts[2]) < Date.now()) return null;
    return parts[1];
  }
  result(id: string): ScanResult {
    const row = this.db.prepare('SELECT result FROM scans WHERE id = ?').get(id);
    if (!row) throw new GateError('Scan not found.', 404);
    return JSON.parse(String(row.result));
  }
  lookupPass(input: {
    transferId: string;
    officerId?: string;
    mode?: ScanMode;
    reason?: string;
  }): ManualLookupResponse {
    const cleaned = input.transferId.trim().toUpperCase().replace(/^TRF-/, '');
    if (!/^\d{4}-\d{4}$/.test(cleaned)) {
      throw new GateError('Enter a valid transfer ID (e.g. TRF-2610-0418).', 400);
    }
    const transferId = `TRF-${cleaned}`;
    const mode: ScanMode = input.mode === 'entry' ? 'entry' : 'exit';
    const officerId = input.officerId?.trim().slice(0, 64) || 'gate-officer';
    const reason = input.reason?.trim().slice(0, 120) || 'damaged-qr';
    const auditId = `audit_${Date.now().toString(36)}_${randomBytes(5).toString('hex')}`;
    const createdAt = new Date().toISOString();

    this.db.exec('BEGIN IMMEDIATE');
    try {
      const shipment = this.loadShipmentById(transferId);
      const found = Boolean(shipment);
      const audit: ManualLookupAuditEntry = {
        id: auditId,
        transferId,
        officerId,
        mode,
        found,
        shipmentStatus: shipment?.status ?? null,
        reason,
        createdAt,
      };
      this.db
        .prepare(
          'INSERT INTO manual_lookup_audit (id, transfer_id, officer_id, mode, found, shipment_status, reason, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        )
        .run(
          audit.id,
          audit.transferId,
          audit.officerId,
          audit.mode,
          audit.found ? 1 : 0,
          audit.shipmentStatus,
          audit.reason,
          audit.createdAt,
        );
      this.enqueueNotificationEvent(
        audit.id,
        'supervisor-audit',
        `Manual pass lookup: ${audit.transferId}`,
        `Officer ${audit.officerId} manually looked up ${audit.transferId} (${audit.mode}) — ${audit.found ? `status ${audit.shipmentStatus}` : 'not found'}.`,
        audit,
        createdAt,
      );
      this.db.exec('COMMIT');
      return {
        transferId,
        found,
        shipment,
        passToken: shipment && shipment.status !== 'voided' ? this.signPass(transferId) : undefined,
        audit,
      };
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }
  manualLookupAudits(limit = 50): ManualLookupAuditEntry[] {
    const safeLimit = Math.max(1, Math.min(200, Math.floor(limit)));
    return this.db
      .prepare(
        'SELECT id, transfer_id, officer_id, mode, found, shipment_status, reason, created_at FROM manual_lookup_audit ORDER BY created_at DESC LIMIT ?',
      )
      .all(safeLimit)
      .map((row) => ({
        id: String(row.id),
        transferId: String(row.transfer_id),
        officerId: String(row.officer_id),
        mode: (row.mode === 'entry' ? 'entry' : 'exit') as ScanMode,
        found: Number(row.found) === 1,
        shipmentStatus: row.shipment_status ? (String(row.shipment_status) as ShipmentStatus) : null,
        reason: String(row.reason),
        createdAt: String(row.created_at),
      }));
  }
  voidPass(transferId: string) {
    const normalized = transferId.trim().toUpperCase();
    const shipment = this.loadShipmentById(normalized);
    if (!shipment) throw new GateError('Transfer pass not found.', 404);
    const now = new Date().toISOString();
    const updated: Shipment = { ...shipment, status: 'voided', voidedAt: now };
    this.putShipment(updated);
    this.syncNormalizedOnGateEvent({
      shipmentId: normalized,
      fromStatus: shipment.status,
      toStatus: 'voided',
      eventType: 'voided',
      now,
      vehicle: shipment.vehicle,
    });
    return updated;
  }
  recordScan(input: ScanRequest): ScanResult {
    const mode: ScanMode = input.mode ?? 'exit';
    const fingerprint = createHash('sha256')
      .update(
        JSON.stringify([
          input.token,
          input.vehicle,
          input.scannedAt,
          mode,
          input.sealNumber ?? null,
          input.sealIntact ?? null,
          input.gate ?? null,
        ]),
      )
      .digest('hex');
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const existing = this.db.prepare('SELECT fingerprint, result FROM scans WHERE id = ?').get(input.id);
      if (existing) {
        if (existing.fingerprint !== fingerprint) throw new GateError('This scan ID was already used for different scan data.', 409);
        this.db.exec('COMMIT');
        return JSON.parse(String(existing.result));
      }
      const transferId = this.verify(input.token);
      const shipment = transferId ? this.loadShipmentById(transferId) : undefined;
      const now = new Date().toISOString();
      const result: ScanResult = {
        scanId: input.id,
        transferId: transferId ?? 'Unrecognized pass',
        mode,
        vehicle: input.vehicle,
        recordedAt: now,
        outcome: 'rejected',
        signature: transferId ? 'valid' : 'invalid',
        reason: 'invalid-pass',
        shipment,
        notificationRecorded: true,
      };
      if (shipment) {
        if (shipment.status === 'voided') {
          result.reason = 'voided-pass';
        } else if (mode === 'entry') {
          if (shipment.status === 'arrived' || shipment.status === 'received') {
            result.reason = 'already-arrived';
            result.firstExit = shipment.departed;
            result.arrivedAt = shipment.arrivedAt;
          } else if (shipment.status !== 'in-transit') {
            result.reason = 'not-in-transit';
          } else if (normalizeVehicle(shipment.vehicle) !== normalizeVehicle(input.vehicle)) {
            result.reason = 'vehicle-mismatch';
          } else if (
            input.sealIntact === false ||
            (shipment.sealNumber &&
              input.sealNumber &&
              normalizeSeal(shipment.sealNumber) !== normalizeSeal(input.sealNumber))
          ) {
            result.reason = 'seal-mismatch';
            result.sealVerified = false;
          } else {
            result.outcome = 'admitted';
            result.sealVerified = true;
            result.arrivedAt = now;
            delete result.reason;
            result.shipment = {
              ...shipment,
              status: 'arrived',
              arrivedAt: now,
              entryGate: input.gate ?? shipment.entryGate ?? 'Main Gate · Washing Plant',
            };
            this.putShipment(result.shipment);
            this.syncNormalizedOnGateEvent({
              shipmentId: shipment.id,
              fromStatus: shipment.status,
              toStatus: 'arrived',
              eventType: 'gate_entry',
              now,
              gate: result.shipment.entryGate,
              vehicle: input.vehicle,
              sealNumber: input.sealNumber ?? shipment.sealNumber,
            });
          }
        } else if (shipment.status !== 'awaiting-exit') {
          result.reason = 'already-exited';
          result.firstExit = shipment.departed;
        } else if (normalizeVehicle(shipment.vehicle) !== normalizeVehicle(input.vehicle)) {
          result.reason = 'vehicle-mismatch';
        } else {
          result.outcome = 'released';
          delete result.reason;
          result.shipment = { ...shipment, status: 'in-transit', departed: now };
          this.putShipment(result.shipment);
          this.syncNormalizedOnGateEvent({
            shipmentId: shipment.id,
            fromStatus: shipment.status,
            toStatus: 'in-transit',
            eventType: 'gate_exit',
            now,
            gate: input.gate ?? shipment.gate,
            vehicle: input.vehicle,
          });
        }
      }
      this.db.prepare('INSERT INTO scans VALUES (?, ?, ?)').run(input.id, fingerprint, JSON.stringify(result));
      const notificationKind: NotificationKind =
        result.outcome === 'released'
          ? 'receiving-gate'
          : result.outcome === 'admitted'
            ? 'receiving-bay'
            : 'security-alert';
      const notificationSubject =
        result.outcome === 'released'
          ? `Vehicle released: ${result.transferId}`
          : result.outcome === 'admitted'
            ? `Vehicle admitted at gate: ${result.transferId}`
            : `Security alert (${result.reason ?? 'rejected'}): ${result.transferId}`;
      const notificationBody =
        result.outcome === 'released'
          ? `${result.transferId} (${result.vehicle}) exited origin gate and is now in transit.`
          : result.outcome === 'admitted'
            ? `${result.transferId} (${result.vehicle}) passed entry & seal check and is proceeding to Receiving Bay.`
            : `Gate pass ${result.transferId} (${result.vehicle}) was rejected (${result.reason ?? 'invalid-pass'}). Hold vehicle and notify supervisor.`;
      this.enqueueNotificationEvent(
        input.id,
        notificationKind,
        notificationSubject,
        notificationBody,
        result,
        now,
      );
      this.db.exec('COMMIT');
      return result;
    } catch (error) { this.db.exec('ROLLBACK'); throw error; }
  }
  notifications(filter?: {
    status?: NotificationStatus;
    channel?: NotificationChannel;
    limit?: number;
  }): { notifications: NotificationRecord[]; summary: NotificationSummary } {
    const all = this.db
      .prepare('SELECT * FROM notifications ORDER BY created_at DESC, id DESC')
      .all()
      .map((row) => parseNotificationRow(row as Record<string, unknown>));
    const summary: NotificationSummary = {
      total: all.length,
      pending: all.filter((item) => item.status === 'pending').length,
      processing: all.filter((item) => item.status === 'processing').length,
      delivered: all.filter((item) => item.status === 'delivered').length,
      failed: all.filter((item) => item.status === 'failed').length,
    };
    const safeLimit = Math.max(1, Math.min(200, Math.floor(filter?.limit ?? 50)));
    const filtered = all
      .filter((item) => (!filter?.status || item.status === filter.status))
      .filter((item) => (!filter?.channel || item.channel === filter.channel))
      .slice(0, safeLimit);
    return { notifications: filtered, summary };
  }
  claimDueNotifications(limit = 20, nowIso = new Date().toISOString()): NotificationRecord[] {
    const safeLimit = Math.max(1, Math.min(100, Math.floor(limit)));
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const due = this.db
        .prepare(
          `SELECT * FROM notifications
           WHERE status = 'pending'
             AND (next_attempt_at = '' OR next_attempt_at <= ?)
             AND attempts < max_attempts
           ORDER BY created_at ASC, id ASC
           LIMIT ?`,
        )
        .all(nowIso, safeLimit)
        .map((row) => parseNotificationRow(row as Record<string, unknown>));
      const claimStmt = this.db.prepare(
        "UPDATE notifications SET status = 'processing', attempts = attempts + 1 WHERE id = ?",
      );
      for (const item of due) {
        claimStmt.run(item.id);
        item.status = 'processing';
        item.attempts += 1;
      }
      this.db.exec('COMMIT');
      return due;
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }
  markNotificationDelivered(
    id: string,
    providerMessageId: string,
    deliveredAt = new Date().toISOString(),
  ) {
    this.db
      .prepare(
        "UPDATE notifications SET status = 'delivered', provider_message_id = ?, delivered_at = ?, last_error = NULL WHERE id = ?",
      )
      .run(providerMessageId, deliveredAt, id);
  }
  markNotificationFailed(id: string, errorMessage: string, retryAt: string | null) {
    if (retryAt) {
      this.db
        .prepare(
          "UPDATE notifications SET status = 'pending', next_attempt_at = ?, last_error = ? WHERE id = ?",
        )
        .run(retryAt, errorMessage.slice(0, 500), id);
    } else {
      this.db
        .prepare("UPDATE notifications SET status = 'failed', last_error = ? WHERE id = ?")
        .run(errorMessage.slice(0, 500), id);
    }
  }
  private nextDemoId(prefix = 5000): string {
    for (let attempt = 0; attempt < 100; attempt++) {
      const id = `TRF-2610-${String(prefix + Math.floor(Math.random() * 4000))}`;
      if (!this.db.prepare('SELECT id FROM shipments WHERE id = ?').get(id)) return id;
    }
    throw new GateError('Could not allocate demo transfer ID.', 500);
  }
  createDemoPasses(): DemoPassesResponse {
    // This method is exposed by the development-only /demo endpoint.
    const freshId = this.nextDemoId(5000);
    this.putShipment({ ...shipmentSamples.shipments[0], id: freshId, status: 'awaiting-exit', departed: '' });

    const transitId = this.nextDemoId(5000);
    const nowMs = Date.now();
    const todayStartMs = Date.parse(`${gateDay(new Date(nowMs))}T00:00:00+05:30`);
    const transitDeparted = new Date(Math.max(nowMs - 103 * 60 * 1000, todayStartMs)).toISOString();
    this.putShipment({
      ...shipmentSamples.shipments[0],
      id: transitId,
      status: 'in-transit',
      departed: transitDeparted,
      sealNumber: '8841',
    });

    const voidedId = this.nextDemoId(5000);
    this.putShipment({
      ...shipmentSamples.shipments[0],
      id: voidedId,
      status: 'voided',
      departed: '',
      voidedAt: new Date().toISOString(),
    });

    return {
      fresh: { transferId: freshId, token: this.signPass(freshId), vehicle: 'WP LB-4521', sealNumber: '8841' },
      exited: { transferId: 'TRF-2610-0418', token: this.signPass('TRF-2610-0418'), vehicle: 'WP CAB-1123', sealNumber: '8841' },
      inTransit: { transferId: transitId, token: this.signPass(transitId), vehicle: 'WP LB-4521', sealNumber: '8841' },
      voided: { transferId: voidedId, token: this.signPass(voidedId), vehicle: 'WP LB-4521', sealNumber: '8841' },
    };
  }
}

let database: GateDatabase | undefined;
export function getGateDatabase() {
  database ??= new GateDatabase(resolve(process.env.GATE_DATABASE_PATH || '.data/gate.sqlite'), shouldSeedSampleData());
  return database;
}
export function shouldSeedSampleData() {
  return process.env.GATE_SEED_SAMPLE_DATA === 'true' || (process.env.NODE_ENV !== 'production' && process.env.GATE_SEED_SAMPLE_DATA !== 'false');
}
