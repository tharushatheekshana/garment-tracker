// Imported only by +api routes and backend tests. Never import this from a screen.
import { createHash, randomBytes } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';

import { DISPATCH_TRANSFERS, OFFLINE_DISPATCH_QUEUE } from '../data/dispatch-transfers';
import { OFFICER_ALERTS } from '../data/officer-alerts';
import type {
  CancelDispatchInput,
  CreateDispatchInput,
  DispatchFilterBucket,
  DispatchListResponse,
  DispatchRecord,
  DispatchSizeBreakdown,
  DispatchSummary,
  MasterDataResponse,
  NotifyDispatchInput,
  NotifyDispatchResponse,
  OfficerAlertFilter,
  OfficerAlertRecord,
  OfficerAlertsResponse,
  OfficerAlertsSummary,
  OfflineSyncInputItem,
  OfflineSyncQueueItem,
  OfflineSyncResponse,
  PassDetailResponse,
  PrintDispatchInput,
  PrintJobRecord,
  UpdateDispatchInput,
} from '../types/dispatch';
import type { Shipment, ShipmentStatus } from '../types/gate';
import { GateDatabase, GateError, getGateDatabase } from './gate-database';

const SEED_MASTER_DATA: MasterDataResponse = {
  branches: [
    { id: 'sewing-biyagama', name: 'Sewing Plant – Biyagama', shortName: 'Sewing – Biyagama', code: 'SEW-BIY' },
    { id: 'washing-katunayake', name: 'Washing Plant – Katunayake', shortName: 'Washing – Katunayake', code: 'WSH-KAT' },
    { id: 'embroidery-biyagama', name: 'Embroidery Sub. – Biyagama', shortName: 'Embroidery Sub.', code: 'EMB-BIY' },
    { id: 'finishing-kandy', name: 'Finishing Plant – Kandy', shortName: 'Finishing Kandy', code: 'FIN-KDY' },
    { id: 'printing-ekala', name: 'Printing Unit – Ekala', shortName: 'Printing Ekala', code: 'PRT-EKL' },
  ],
  styles: [
    { id: 'st-7781', styleNo: 'ST-7781', name: 'Slim Fit Chino', colour: 'Navy', swatchColor: '#1e3a5f' },
    { id: 'st-7804', styleNo: 'ST-7804', name: 'Utility Cargo', colour: 'Charcoal', swatchColor: '#2b3038' },
    { id: 'st-7792', styleNo: 'ST-7792', name: 'Twill Overshirt', colour: 'Olive', swatchColor: '#4b5a3c' },
    { id: 'st-7745', styleNo: 'ST-7745', name: 'Pique Polo', colour: 'Crimson', swatchColor: '#a6262c' },
    { id: 'st-7760', styleNo: 'ST-7760', name: 'Linen Camp Shirt', colour: 'Ivory', swatchColor: '#eceae3' },
  ],
  vehicles: [
    { id: 'veh-lb4521', reg: 'WP LB-4521', type: '14ft Box Truck', capacityPcs: 2000 },
    { id: 'veh-nb7810', reg: 'WP NB-7810', type: '10ft Covered Van', capacityPcs: 1200 },
    { id: 'veh-lh2290', reg: 'WP LH-2290', type: '16ft Box Truck', capacityPcs: 2500 },
    { id: 'veh-cab1123', reg: 'WP CAB-1123', type: '14ft Box Truck', capacityPcs: 2000 },
    { id: 'veh-cp1184', reg: 'CP-1184', type: '18ft Container', capacityPcs: 3000 },
  ],
  drivers: [
    { id: 'drv-nimal', name: 'Nimal Perera', phone: '077 123 4567', nic: '198812345678' },
    { id: 'drv-kamal', name: 'Kamal Silva', phone: '071 845 2290', nic: '199045671234' },
    { id: 'drv-ruwan', name: 'Ruwan Bandara', phone: '076 309 8841', nic: '198630988412' },
    { id: 'drv-kasun', name: 'Kasun Silva', phone: '071 845 2210', nic: '199284522109' },
  ],
  assignees: [
    { id: 'asg-sachini', name: 'Sachini Fernando', role: 'Dispatch Officer', phone: '077 201 3340', branchId: 'sewing-biyagama' },
    { id: 'asg-pradeep', name: 'Pradeep Jayawardena', role: 'Shift Security Supervisor · Main Gate', phone: '077 412 8890', branchId: 'sewing-biyagama' },
    { id: 'asg-kasun', name: 'Kasun Perera', role: 'Gate Security Officer', phone: '071 552 9104', branchId: 'sewing-biyagama' },
    { id: 'asg-dilshan', name: 'Dilshan Wijesinghe', role: 'Logistics Manager', phone: '077 889 1102', branchId: 'washing-katunayake' },
  ],
};

function shortHashFromToken(token: string): string {
  const sig = token.split('.')[3] ?? createHash('sha256').update(token).digest('hex');
  return `hash ${sig.slice(0, 4)}...${sig.slice(-4)}`;
}

function signedUrlFor(transferId: string, token: string): string {
  const suffix = transferId.split('-')[2] ?? transferId;
  const sig = (token.split('.')[3] ?? '').slice(0, 4) || 'tp1';
  return `trendypass.app/p/${suffix}?sig=${sig}`;
}

function formatClock(date: Date): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function totalFromSizes(sizes: DispatchSizeBreakdown): number {
  return (
    Math.max(0, Math.floor(Number(sizes.XS) || 0)) +
    Math.max(0, Math.floor(Number(sizes.S) || 0)) +
    Math.max(0, Math.floor(Number(sizes.M) || 0)) +
    Math.max(0, Math.floor(Number(sizes.L) || 0)) +
    Math.max(0, Math.floor(Number(sizes.XL) || 0))
  );
}

function normalizeSizes(raw: Partial<DispatchSizeBreakdown>): DispatchSizeBreakdown {
  return {
    XS: Math.max(0, Math.floor(Number(raw.XS) || 0)),
    S: Math.max(0, Math.floor(Number(raw.S) || 0)),
    M: Math.max(0, Math.floor(Number(raw.M) || 0)),
    L: Math.max(0, Math.floor(Number(raw.L) || 0)),
    XL: Math.max(0, Math.floor(Number(raw.XL) || 0)),
  };
}

function shortDestination(destination: string): string {
  const trimmed = destination.trim();
  const branch = SEED_MASTER_DATA.branches.find(
    (b) => b.name.toLowerCase() === trimmed.toLowerCase() || b.shortName.toLowerCase() === trimmed.toLowerCase(),
  );
  if (branch) return branch.shortName;
  return trimmed.split('–')[0]?.trim() || trimmed;
}

function toGateShipmentStatus(bucket: DispatchFilterBucket): ShipmentStatus {
  if (bucket === 'at_gate') return 'awaiting-exit';
  if (bucket === 'in_transit') return 'in-transit';
  if (bucket === 'flagged') return 'flagged';
  if (bucket === 'received') return 'received';
  return 'voided';
}

function toGateShipment(record: DispatchRecord): Shipment {
  return {
    id: record.id,
    from: record.origin,
    to: record.destinationShort,
    destination: record.destination,
    vehicle: record.vehicleReg,
    pieces: record.pieces,
    bundles: record.bundles,
    style: `${record.styleNo} ${record.colour}`,
    departed: record.filterBucket === 'at_gate' || record.filterBucket === 'voided' ? '' : record.createdAtIso,
    expectedArrival: '11:20',
    gate: 'Main Gate · Sewing Plant',
    status: toGateShipmentStatus(record.filterBucket),
    subtitle: `${record.origin} → ${record.destinationShort} · ${record.pieces.toLocaleString('en-US')} pcs`,
    voidedAt: record.voidedAt ?? undefined,
  };
}

export class DispatchDatabase {
  private gateDb: GateDatabase;
  private db: DatabaseSync;

  constructor(gateDb: GateDatabase, seed = true) {
    this.gateDb = gateDb;
    this.db = gateDb.getConnection();
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS master_data (
        key TEXT PRIMARY KEY,
        data TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS dispatches (
        id TEXT PRIMARY KEY,
        data TEXT NOT NULL,
        created_at TEXT NOT NULL,
        position INTEGER NOT NULL DEFAULT 100
      );
      CREATE TABLE IF NOT EXISTS dispatch_print_jobs (
        id TEXT PRIMARY KEY,
        transfer_id TEXT NOT NULL,
        copies INTEGER NOT NULL,
        printer_name TEXT NOT NULL,
        officer_id TEXT NOT NULL,
        printed_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS dispatch_offline_sync (
        client_id TEXT PRIMARY KEY,
        transfer_id TEXT NOT NULL,
        route_summary TEXT NOT NULL,
        status TEXT NOT NULL,
        status_label TEXT NOT NULL,
        synced_at TEXT
      );
      CREATE TABLE IF NOT EXISTS officer_alerts (
        id TEXT PRIMARY KEY,
        data TEXT NOT NULL,
        created_at TEXT NOT NULL,
        position INTEGER NOT NULL DEFAULT 100
      );
    `);
    if (seed) {
      this.seedIfEmpty();
    }
  }

  private seedIfEmpty() {
    const hasMaster = this.db.prepare('SELECT key FROM master_data LIMIT 1').get();
    if (!hasMaster) {
      const stmt = this.db.prepare('INSERT OR IGNORE INTO master_data (key, data) VALUES (?, ?)');
      stmt.run('branches', JSON.stringify(SEED_MASTER_DATA.branches));
      stmt.run('styles', JSON.stringify(SEED_MASTER_DATA.styles));
      stmt.run('vehicles', JSON.stringify(SEED_MASTER_DATA.vehicles));
      stmt.run('drivers', JSON.stringify(SEED_MASTER_DATA.drivers));
      stmt.run('assignees', JSON.stringify(SEED_MASTER_DATA.assignees));
    }

    const hasDispatches = this.db.prepare('SELECT id FROM dispatches LIMIT 1').get();
    if (!hasDispatches) {
      const nowIso = new Date().toISOString();
      const stmt = this.db.prepare(
        'INSERT OR IGNORE INTO dispatches (id, data, created_at, position) VALUES (?, ?, ?, ?)',
      );
      DISPATCH_TRANSFERS.forEach((sample, idx) => {
        const token = this.gateDb.signPass(sample.id);
        const record: DispatchRecord = {
          ...sample,
          createdAtIso: nowIso,
          passToken: token,
          signedHash: shortHashFromToken(token),
          signedUrl: signedUrlFor(sample.id, token),
        };
        stmt.run(record.id, JSON.stringify(record), nowIso, idx);
        // Ensure seeded awaiting-exit dispatches also exist in shipments for gate verification
        if (record.filterBucket === 'at_gate') {
          this.gateDb.upsertShipment(toGateShipment(record), 20 + idx);
        }
      });
    }

    const hasSync = this.db.prepare('SELECT client_id FROM dispatch_offline_sync LIMIT 1').get();
    if (!hasSync) {
      const stmt = this.db.prepare(
        'INSERT OR IGNORE INTO dispatch_offline_sync (client_id, transfer_id, route_summary, status, status_label, synced_at) VALUES (?, ?, ?, ?, ?, ?)',
      );
      for (const item of OFFLINE_DISPATCH_QUEUE) {
        stmt.run(
          item.id,
          item.id,
          item.routeSummary,
          item.status,
          item.statusLabel,
          item.status === 'synced' ? new Date().toISOString() : null,
        );
      }
    }

    const hasAlerts = this.db.prepare('SELECT id FROM officer_alerts LIMIT 1').get();
    if (!hasAlerts) {
      const nowIso = new Date().toISOString();
      const stmt = this.db.prepare(
        'INSERT OR IGNORE INTO officer_alerts (id, data, created_at, position) VALUES (?, ?, ?, ?)',
      );
      OFFICER_ALERTS.forEach((sample, idx) => {
        const record: OfficerAlertRecord = {
          ...sample,
          transferId: sample.id,
          createdAt: nowIso,
          readAt: sample.unread ? null : nowIso,
        };
        stmt.run(record.id, JSON.stringify(record), nowIso, idx);
      });
    }
  }

  masterData(): MasterDataResponse {
    const rows = this.db.prepare('SELECT key, data FROM master_data').all();
    const byKey = new Map(rows.map((r) => [String(r.key), JSON.parse(String(r.data))]));
    return {
      branches: (byKey.get('branches') as MasterDataResponse['branches']) ?? SEED_MASTER_DATA.branches,
      styles: (byKey.get('styles') as MasterDataResponse['styles']) ?? SEED_MASTER_DATA.styles,
      vehicles: (byKey.get('vehicles') as MasterDataResponse['vehicles']) ?? SEED_MASTER_DATA.vehicles,
      drivers: (byKey.get('drivers') as MasterDataResponse['drivers']) ?? SEED_MASTER_DATA.drivers,
      assignees: (byKey.get('assignees') as MasterDataResponse['assignees']) ?? SEED_MASTER_DATA.assignees,
    };
  }

  private nextTransferId(): string {
    for (let attempt = 0; attempt < 200; attempt++) {
      const seq = 422 + Math.floor(Math.random() * 9000);
      const id = `TRF-2610-${String(seq).padStart(4, '0')}`;
      const inDispatches = this.db.prepare('SELECT id FROM dispatches WHERE id = ?').get(id);
      const inShipments = this.db.prepare('SELECT id FROM shipments WHERE id = ?').get(id);
      if (!inDispatches && !inShipments) return id;
    }
    throw new GateError('Could not allocate a unique transfer ID.', 500);
  }

  private allDispatches(): DispatchRecord[] {
    return this.db
      .prepare('SELECT data FROM dispatches ORDER BY position ASC, created_at DESC, id DESC')
      .all()
      .map((row) => JSON.parse(String(row.data)) as DispatchRecord);
  }

  private summarizeDispatches(all: DispatchRecord[]): DispatchSummary {
    return {
      total: all.length,
      created: all.filter((d) => d.filterBucket !== 'voided').length,
      atGate: all.filter((d) => d.filterBucket === 'at_gate').length,
      inTransit: all.filter((d) => d.filterBucket === 'in_transit').length,
      flagged: all.filter((d) => d.filterBucket === 'flagged').length,
      received: all.filter((d) => d.filterBucket === 'received').length,
      voided: all.filter((d) => d.filterBucket === 'voided').length,
    };
  }

  listDispatches(query = '', filter = 'all'): DispatchListResponse {
    const all = this.allDispatches();
    const q = query.trim().toLowerCase();
    const f = filter.trim().toLowerCase();
    const filtered = all.filter((item) => {
      if (f && f !== 'all' && item.filterBucket !== f) return false;
      if (!q) return true;
      return (
        item.id.toLowerCase().includes(q) ||
        item.vehicleReg.toLowerCase().includes(q) ||
        item.destination.toLowerCase().includes(q) ||
        item.styleNo.toLowerCase().includes(q) ||
        item.driverName.toLowerCase().includes(q)
      );
    });
    return {
      dispatches: filtered,
      summary: this.summarizeDispatches(all),
    };
  }

  getDispatch(id: string): DispatchRecord {
    const normalized = id.trim().toUpperCase();
    const row = this.db.prepare('SELECT data FROM dispatches WHERE id = ?').get(normalized);
    if (!row) throw new GateError(`Dispatch ${normalized} not found.`, 404);
    return JSON.parse(String(row.data)) as DispatchRecord;
  }

  createDispatch(input: CreateDispatchInput): DispatchRecord {
    const destination = input.destination?.trim();
    const styleNo = input.styleNo?.trim().toUpperCase();
    const colour = input.colour?.trim();
    const vehicleReg = input.vehicleReg?.trim().toUpperCase();
    const driverName = input.driverName?.trim();
    const sizes = normalizeSizes(input.sizes ?? {});
    const pieces = totalFromSizes(sizes);
    const bundles = Math.max(1, Math.floor(Number(input.bundles) || 0));

    if (!destination) throw new GateError('Destination branch is required.', 400);
    if (!styleNo) throw new GateError('Style number is required.', 400);
    if (!colour) throw new GateError('Garment colour is required.', 400);
    if (pieces <= 0) throw new GateError('Enter at least one piece in the size breakdown.', 400);
    if (!vehicleReg || !/^[A-Z0-9 -]{3,24}$/.test(vehicleReg)) {
      throw new GateError('Enter a valid vehicle registration number.', 400);
    }
    if (!driverName) throw new GateError('Driver name is required.', 400);

    const id = this.nextTransferId();
    const now = new Date();
    const nowIso = now.toISOString();
    const clock = formatClock(now);
    const origin = input.origin?.trim() || 'Sewing – Biyagama';
    const destShort = input.destinationShort?.trim() || shortDestination(destination);
    const officerName = input.officerName?.trim() || 'Sachini';
    const driverPhone = input.driverPhone?.trim() || '077 123 4567';
    const passToken = this.gateDb.signPass(id);

    const record: DispatchRecord = {
      id,
      origin,
      destination,
      destinationShort: destShort,
      styleNo,
      colour,
      pieces,
      bundles,
      sizes,
      vehicleReg,
      driverName,
      driverPhone,
      createdAt: `Created today · ${clock} · ${officerName}`,
      createdAtIso: nowIso,
      officerName,
      gateStatus: 'Waiting at Main Gate exit',
      thermalPrintStatus: 'Not printed yet',
      passToken,
      signedHash: shortHashFromToken(passToken),
      signedUrl: signedUrlFor(id, passToken),
      status: 'neutral',
      statusLabel: 'Awaiting exit',
      filterBucket: 'at_gate',
      listSubtitle: `→ ${destShort} · ${pieces.toLocaleString('en-US')} pcs · ${clock}`,
      homeSubtitle: `→ ${destShort} · ${vehicleReg} · ${pieces.toLocaleString('en-US')} pcs`,
    };

    this.db.exec('BEGIN IMMEDIATE');
    try {
      const minPosRow = this.db.prepare('SELECT MIN(position) AS minPos FROM dispatches').get();
      const nextPos = (minPosRow?.minPos == null ? 0 : Number(minPosRow.minPos)) - 1;
      this.db
        .prepare('INSERT INTO dispatches (id, data, created_at, position) VALUES (?, ?, ?, ?)')
        .run(record.id, JSON.stringify(record), nowIso, nextPos);
      this.gateDb.upsertShipment(toGateShipment(record), nextPos);
      this.db.exec('COMMIT');
      return record;
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  updateDispatch(id: string, patch: UpdateDispatchInput): DispatchRecord {
    const existing = this.getDispatch(id);
    if (existing.filterBucket === 'voided') {
      throw new GateError('Voided dispatches cannot be edited.', 409);
    }
    if (existing.filterBucket === 'received') {
      throw new GateError('Received dispatches cannot be edited.', 409);
    }

    const sizes = patch.sizes ? normalizeSizes(patch.sizes) : existing.sizes;
    const pieces = totalFromSizes(sizes);
    if (pieces <= 0) throw new GateError('Total pieces must be greater than zero.', 400);

    const destination = patch.destination?.trim() || existing.destination;
    const destinationShort = patch.destinationShort?.trim() || shortDestination(destination);
    const styleNo = patch.styleNo?.trim().toUpperCase() || existing.styleNo;
    const colour = patch.colour?.trim() || existing.colour;
    const vehicleReg = patch.vehicleReg?.trim().toUpperCase() || existing.vehicleReg;
    const bundles = patch.bundles !== undefined ? Math.max(1, Math.floor(Number(patch.bundles) || 1)) : existing.bundles;
    const driverName = patch.driverName?.trim() || existing.driverName;
    const driverPhone = patch.driverPhone?.trim() || existing.driverPhone;
    const clock = formatClock(new Date());

    // Re-sign TP1 pass so any edited pass carries a fresh valid signature
    const passToken = this.gateDb.signPass(existing.id);

    const updated: DispatchRecord = {
      ...existing,
      destination,
      destinationShort,
      styleNo,
      colour,
      sizes,
      pieces,
      bundles,
      vehicleReg,
      driverName,
      driverPhone,
      passToken,
      signedHash: shortHashFromToken(passToken),
      signedUrl: signedUrlFor(existing.id, passToken),
      listSubtitle: `→ ${destinationShort} · ${pieces.toLocaleString('en-US')} pcs · ${clock}`,
      homeSubtitle: `→ ${destinationShort} · ${vehicleReg} · ${pieces.toLocaleString('en-US')} pcs`,
    };

    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.db
        .prepare('UPDATE dispatches SET data = ? WHERE id = ?')
        .run(JSON.stringify(updated), updated.id);
      this.gateDb.upsertShipment(toGateShipment(updated));
      this.db.exec('COMMIT');
      return updated;
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  cancelDispatch(id: string, input: CancelDispatchInput): DispatchRecord {
    const existing = this.getDispatch(id);
    const reason = input.reason?.trim();
    if (!reason) throw new GateError('Select a reason to void this dispatch pass.', 400);
    if (existing.filterBucket === 'voided') {
      return existing;
    }

    const nowIso = new Date().toISOString();
    const updated: DispatchRecord = {
      ...existing,
      status: 'danger',
      statusLabel: 'Voided',
      filterBucket: 'voided',
      gateStatus: `Voided · ${reason}`,
      cancelReason: reason,
      cancelNote: input.note?.trim() || null,
      voidedAt: nowIso,
    };

    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.db
        .prepare('UPDATE dispatches SET data = ? WHERE id = ?')
        .run(JSON.stringify(updated), updated.id);
      // Sync voided state into Gate Security shipments table
      const shipRow = this.db.prepare('SELECT id FROM shipments WHERE id = ?').get(updated.id);
      if (shipRow) {
        this.gateDb.voidPass(updated.id);
      } else {
        this.gateDb.upsertShipment(toGateShipment(updated));
      }
      this.gateDb.enqueueNotification(
        `void_${updated.id}_${Date.now().toString(36)}`,
        'supervisor-audit',
        `Dispatch pass voided: ${updated.id}`,
        `${updated.id} (${updated.vehicleReg}, ${updated.pieces} pcs) was voided by ${input.officerId ?? existing.officerName}. Reason: ${reason}.`,
        { transferId: updated.id, reason, note: updated.cancelNote, voidedAt: nowIso },
        nowIso,
      );
      this.createAlertInternal({
        id: `VOID-${updated.id}`,
        transferId: updated.id,
        chipLabel: 'Pass voided',
        status: 'danger',
        timeAgo: 'Just now',
        summary: `${updated.origin} to ${updated.destinationShort}`,
        details: `${reason} · Vehicle ${updated.vehicleReg}`,
        unread: true,
        synced: true,
        showActions: false,
        supervisorName: 'Pradeep Jayawardena',
        supervisorRole: 'Shift Security Supervisor · Main Gate',
        supervisorPhone: '077 412 8890',
        createdAt: nowIso,
        readAt: null,
      });
      this.db.exec('COMMIT');
      return updated;
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  recordPrint(id: string, input: PrintDispatchInput): { job: PrintJobRecord; dispatch: DispatchRecord } {
    const existing = this.getDispatch(id);
    const copies = Math.max(1, Math.min(10, Math.floor(Number(input.copies) || 1)));
    const printerName = input.printerName?.trim() || 'Zebra ZQ520 · Bay 02';
    const officerId = input.officerId?.trim() || existing.officerName;
    const now = new Date();
    const printedAt = now.toISOString();
    const job: PrintJobRecord = {
      id: `prt_${Date.now().toString(36)}_${randomBytes(4).toString('hex')}`,
      transferId: existing.id,
      copies,
      printerName,
      officerId,
      printedAt,
    };

    const updated: DispatchRecord = {
      ...existing,
      thermalPrintStatus: `${copies} ${copies === 1 ? 'copy' : 'copies'} printed · ${formatClock(now)}`,
    };

    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.db
        .prepare(
          'INSERT INTO dispatch_print_jobs (id, transfer_id, copies, printer_name, officer_id, printed_at) VALUES (?, ?, ?, ?, ?, ?)',
        )
        .run(job.id, job.transferId, job.copies, job.printerName, job.officerId, job.printedAt);
      this.db
        .prepare('UPDATE dispatches SET data = ? WHERE id = ?')
        .run(JSON.stringify(updated), updated.id);
      this.db.exec('COMMIT');
      return { job, dispatch: updated };
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  notifyDispatch(id: string, input: NotifyDispatchInput): NotifyDispatchResponse {
    const existing = this.getDispatch(id);
    const channel = input.channel;
    if (channel !== 'whatsapp' && channel !== 'sms' && channel !== 'in_app') {
      throw new GateError('Channel must be "whatsapp", "sms", or "in_app".', 400);
    }
    const recipient = input.recipient?.trim() || `${existing.driverName} (${existing.driverPhone})`;
    const nowIso = new Date().toISOString();
    const notificationId = `share_${existing.id}_${Date.now().toString(36)}_${randomBytes(3).toString('hex')}`;

    this.gateDb.enqueueNotification(
      notificationId,
      channel === 'in_app' ? 'receiving-gate' : 'receiving-bay',
      `Master QR Pass shared: ${existing.id}`,
      `Signed pass ${existing.id} (${existing.pieces.toLocaleString('en-US')} pcs, ${existing.vehicleReg}) shared via ${channel} to ${recipient}: https://${existing.signedUrl}`,
      {
        transferId: existing.id,
        channel,
        recipient,
        signedUrl: existing.signedUrl,
        passToken: existing.passToken,
      },
      nowIso,
    );

    return {
      notificationId,
      transferId: existing.id,
      channel,
      recipient,
      signedUrl: existing.signedUrl,
      passToken: existing.passToken,
      sentAt: nowIso,
    };
  }

  getOfflineQueue(): { queue: OfflineSyncQueueItem[]; lastSyncedAt: string } {
    const rows = this.db
      .prepare('SELECT client_id, transfer_id, route_summary, status, status_label, synced_at FROM dispatch_offline_sync ORDER BY rowid DESC')
      .all();
    const queue: OfflineSyncQueueItem[] = rows.map((r) => ({
      clientId: String(r.client_id),
      transferId: String(r.transfer_id),
      routeSummary: String(r.route_summary),
      status: String(r.status) === 'queued' ? 'queued' : 'synced',
      statusLabel: String(r.status_label),
      syncedAt: r.synced_at == null ? null : String(r.synced_at),
    }));
    const latestSync = queue.find((i) => i.syncedAt)?.syncedAt ?? new Date().toISOString();
    return { queue, lastSyncedAt: latestSync };
  }

  syncOfflineDispatches(items: OfflineSyncInputItem[]): OfflineSyncResponse {
    const nowIso = new Date().toISOString();
    const synced: DispatchRecord[] = [];

    // 1. Mark any existing seeded queued items as synced when officer triggers sync with no new payload
    if (items.length === 0) {
      this.db
        .prepare("UPDATE dispatch_offline_sync SET status = 'synced', status_label = 'Synced', synced_at = ? WHERE status = 'queued'")
        .run(nowIso);
      const { queue } = this.getOfflineQueue();
      return { syncedCount: queue.filter((q) => q.syncedAt === nowIso).length, synced, queue, lastSyncedAt: nowIso };
    }

    // 2. Idempotently create & sign each submitted offline dispatch
    for (const item of items) {
      const clientId = item.clientId?.trim();
      if (!clientId) throw new GateError('Each offline dispatch must include a clientId.', 400);

      const existing = this.db
        .prepare('SELECT transfer_id FROM dispatch_offline_sync WHERE client_id = ? AND status = ?')
        .get(clientId, 'synced');
      if (existing) {
        const existingDispatch = this.db
          .prepare('SELECT data FROM dispatches WHERE id = ?')
          .get(String(existing.transfer_id));
        if (existingDispatch) {
          synced.push(JSON.parse(String(existingDispatch.data)) as DispatchRecord);
        }
        continue;
      }

      const created = this.createDispatch({
        destination: item.destination,
        destinationShort: item.destinationShort,
        styleNo: item.styleNo,
        colour: item.colour,
        sizes: item.sizes,
        bundles: item.bundles,
        vehicleReg: item.vehicleReg,
        driverName: item.driverName,
        driverPhone: item.driverPhone,
      });

      const summary = `To ${created.destinationShort} · ${created.vehicleReg} · ${created.pieces.toLocaleString('en-US')} pcs · ${formatClock(new Date())}`;
      this.db
        .prepare(
          `INSERT INTO dispatch_offline_sync (client_id, transfer_id, route_summary, status, status_label, synced_at)
           VALUES (?, ?, ?, 'synced', 'Synced', ?)
           ON CONFLICT(client_id) DO UPDATE SET transfer_id = excluded.transfer_id, route_summary = excluded.route_summary, status = 'synced', status_label = 'Synced', synced_at = excluded.synced_at`,
        )
        .run(clientId, created.id, summary, nowIso);
      synced.push(created);
    }

    // Also mark any remaining queued records as synced
    this.db
      .prepare("UPDATE dispatch_offline_sync SET status = 'synced', status_label = 'Synced', synced_at = ? WHERE status = 'queued'")
      .run(nowIso);

    const { queue } = this.getOfflineQueue();
    return {
      syncedCount: synced.length,
      synced,
      queue,
      lastSyncedAt: nowIso,
    };
  }

  getPass(id: string): PassDetailResponse {
    const normalized = id.trim().toUpperCase();
    const row = this.db.prepare('SELECT data FROM dispatches WHERE id = ?').get(normalized);
    if (row) {
      const dispatch = JSON.parse(String(row.data)) as DispatchRecord;
      const isVoided = dispatch.filterBucket === 'voided';
      const expiresMs = Date.now() + 86400000;
      const token = isVoided ? null : this.gateDb.signPass(dispatch.id, expiresMs);
      return {
        transferId: dispatch.id,
        valid: !isVoided,
        status: dispatch.statusLabel,
        passToken: token,
        signedHash: token ? shortHashFromToken(token) : dispatch.signedHash,
        signedUrl: token ? signedUrlFor(dispatch.id, token) : dispatch.signedUrl,
        expiresAt: token ? new Date(expiresMs).toISOString() : null,
        dispatch,
      };
    }

    // Fallback to Gate shipments table if transfer was seeded only there
    const shipRow = this.db.prepare('SELECT data FROM shipments WHERE id = ?').get(normalized);
    if (!shipRow) throw new GateError(`Pass ${normalized} not found.`, 404);
    const shipment = JSON.parse(String(shipRow.data)) as Shipment;
    const isVoided = shipment.status === 'voided';
    const expiresMs = Date.now() + 86400000;
    const token = isVoided ? null : this.gateDb.signPass(shipment.id, expiresMs);
    return {
      transferId: shipment.id,
      valid: !isVoided,
      status: shipment.status,
      passToken: token,
      signedHash: token ? shortHashFromToken(token) : 'voided',
      signedUrl: token ? signedUrlFor(shipment.id, token) : '',
      expiresAt: token ? new Date(expiresMs).toISOString() : null,
      dispatch: null,
    };
  }

  private createAlertInternal(alert: OfficerAlertRecord) {
    const minPosRow = this.db.prepare('SELECT MIN(position) AS minPos FROM officer_alerts').get();
    const nextPos = (minPosRow?.minPos == null ? 0 : Number(minPosRow.minPos)) - 1;
    this.db
      .prepare('INSERT OR REPLACE INTO officer_alerts (id, data, created_at, position) VALUES (?, ?, ?, ?)')
      .run(alert.id, JSON.stringify(alert), alert.createdAt, nextPos);
  }

  private summarizeAlerts(all: OfficerAlertRecord[]): OfficerAlertsSummary {
    return {
      total: all.length,
      unread: all.filter((a) => a.unread).length,
      synced: all.filter((a) => a.synced).length,
    };
  }

  listAlerts(filter: OfficerAlertFilter = 'all'): OfficerAlertsResponse {
    const all = this.db
      .prepare('SELECT data FROM officer_alerts ORDER BY position ASC, created_at DESC')
      .all()
      .map((row) => JSON.parse(String(row.data)) as OfficerAlertRecord);
    const filtered = all.filter((item) => {
      if (filter === 'unread') return item.unread;
      if (filter === 'synced') return item.synced;
      return true;
    });
    return {
      alerts: filtered,
      summary: this.summarizeAlerts(all),
    };
  }

  markAlertRead(id: string): { alert: OfficerAlertRecord; summary: OfficerAlertsSummary } {
    const normalized = id.trim();
    const row = this.db.prepare('SELECT data FROM officer_alerts WHERE id = ?').get(normalized);
    if (!row) throw new GateError(`Alert ${normalized} not found.`, 404);
    const existing = JSON.parse(String(row.data)) as OfficerAlertRecord;
    const updated: OfficerAlertRecord = {
      ...existing,
      unread: false,
      readAt: existing.readAt ?? new Date().toISOString(),
    };
    this.db
      .prepare('UPDATE officer_alerts SET data = ? WHERE id = ?')
      .run(JSON.stringify(updated), updated.id);
    const { summary } = this.listAlerts('all');
    return { alert: updated, summary };
  }
}

let dispatchDatabase: DispatchDatabase | undefined;

export function getDispatchDatabase(): DispatchDatabase {
  dispatchDatabase ??= new DispatchDatabase(getGateDatabase(), true);
  return dispatchDatabase;
}
