// Server-only Receiving Officer business logic built on the shared CoreDatabase SQLite schema.
// Never import this file from React Native screen components.
import { randomBytes } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';

import type { ChipStatus } from '../components/status-chip';
import type { AuthContext } from '../types/backend';
import type { ShipmentStatus } from '../types/gate';
import type {
  ConfirmReceiptRequest,
  ConfirmReceiptResponse,
  ReceivingCustodyStep,
  ReceivingDiscrepancyDto,
  ReceivingFilter,
  ReceivingShipmentDto,
  ReceivingShipmentsResponse,
  ReportDiscrepancyRequest,
  ReportDiscrepancyResponse,
} from '../types/receiving';
import type { CoreDatabase } from './core-database';
import { GateError } from './gate-database';
import { assertValidShipmentTransition, evaluateShipmentOverdue } from './shipment-engine';

const DEFAULT_RECEIVING_BRANCH_ID = 'washing-katunayake';
const DEFAULT_HOLD_BAY = 'Receiving Bay B';
const MAX_REMARK_LENGTH = 500;
const VALID_FILTERS = new Set<ReceivingFilter>(['all', 'arriving', 'flagged', 'expected', 'received']);

function randomId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${randomBytes(6).toString('hex')}`;
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

export function formatTimeShort(isoOrDate: string | Date | null | undefined, fallback = '11:20'): string {
  if (!isoOrDate) return fallback;
  const date = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  if (!Number.isFinite(date.getTime())) return fallback;
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

export function formatStamp(isoOrDate: string | Date | null | undefined, fallback = '11:27 · 28 Oct'): string {
  if (!isoOrDate) return fallback;
  const date = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  if (!Number.isFinite(date.getTime())) return fallback;
  const month = date.toLocaleString('en-US', { month: 'short' });
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())} · ${date.getDate()} ${month}`;
}

function formatDuration(
  departedAt: string | null,
  endAt: string | null,
  fallbackMinutes = 90,
): { long: string; short: string } {
  const startMs = departedAt ? Date.parse(departedAt) : Number.NaN;
  const endMs = endAt ? Date.parse(endAt) : Date.now();
  const totalMinutes =
    Number.isFinite(startMs) && Number.isFinite(endMs) && endMs > startMs
      ? Math.max(1, Math.round((endMs - startMs) / 60_000))
      : fallbackMinutes;
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours <= 0) {
    return { long: `${mins} min`, short: `${mins}m` };
  }
  return { long: `${hours} h ${mins} min`, short: `${hours}h ${mins}m` };
}

function shortPlantLabel(branchName: string, shortName: string): string {
  if (branchName.toLowerCase().includes('sewing')) return `Sewing ${shortName}`;
  if (branchName.toLowerCase().includes('washing')) return `Washing ${shortName}`;
  if (branchName.toLowerCase().includes('embroidery')) return 'Embroidery';
  if (branchName.toLowerCase().includes('finishing')) return `Finishing ${shortName}`;
  return shortName;
}

function shortOfficerName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length < 2) return fullName.trim();
  return `${parts[0][0]}. ${parts.slice(1).join(' ')}`;
}

function tableExists(db: DatabaseSync, tableName: string): boolean {
  const row = db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?")
    .get(tableName);
  return Boolean(row);
}

/**
 * Ensures Washing Plant Katunayake has realistic incoming receiving transfers seeded
 * alongside CoreDatabase's baseline seed rows without mutating existing rows.
 */
export function ensureReceivingSeedData(coreDb: CoreDatabase): void {
  if (!coreDb.seedSampleData) return;
  const db = coreDb.getConnection();
  const seededFlag = db
    .prepare("SELECT value FROM meta WHERE key = 'receiving-seed-v1'")
    .get() as Record<string, unknown> | undefined;
  if (seededFlag) return;

  const hasKatunayake = db
    .prepare("SELECT id FROM branches WHERE id = 'washing-katunayake'")
    .get();
  if (!hasKatunayake) return;

  const now = new Date();
  const nowIso = now.toISOString();
  const minutesAgo = (mins: number) => new Date(now.getTime() - mins * 60_000).toISOString();
  const minutesFromNow = (mins: number) => new Date(now.getTime() + mins * 60_000).toISOString();

  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare(
      "INSERT OR IGNORE INTO vehicles (id, plate, vehicle_type, capacity_pcs, active) VALUES ('veh-2290', 'WP LH-2290', 'Box Truck', 2200, 1)",
    ).run();

    const insertShipment = db.prepare(`
      INSERT OR IGNORE INTO shipment_records (
        id, origin_branch_id, destination_branch_id, style_id, vehicle_id, driver_id, created_by,
        declared_pieces, received_pieces, bundles, size_breakdown_json, seal_number,
        status, expected_arrival_at, departed_at, arrived_at, received_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    // Scheduled / awaiting-exit consignment bound for Washing Plant Katunayake.
    insertShipment.run(
      'TRF-2610-0422',
      'embroidery-biyagama',
      'washing-katunayake',
      'sty-7804',
      'veh-7810',
      'drv-kamal',
      'usr-dispatch',
      640,
      null,
      16,
      JSON.stringify({ XS: 60, S: 140, M: 240, L: 140, XL: 60 }),
      '8845',
      'awaiting-exit',
      minutesFromNow(115),
      null,
      null,
      null,
      minutesAgo(20),
      nowIso,
    );

    // Arrived consignment ready for immediate physical count at Receiving Bay.
    insertShipment.run(
      'TRF-2610-0425',
      'sewing-biyagama',
      'washing-katunayake',
      'sty-7781',
      'veh-4521',
      'drv-nimal',
      'usr-dispatch',
      1500,
      null,
      30,
      JSON.stringify({ XS: 150, S: 350, M: 500, L: 350, XL: 150 }),
      '8846',
      'arrived',
      minutesFromNow(5),
      minutesAgo(97),
      minutesAgo(2),
      null,
      minutesAgo(105),
      nowIso,
    );

    // Already received consignment completed earlier in the shift.
    insertShipment.run(
      'TRF-2610-0406',
      'sewing-biyagama',
      'washing-katunayake',
      'sty-7715',
      'veh-2290',
      'drv-kumara',
      'usr-dispatch',
      1200,
      1200,
      24,
      JSON.stringify({ XS: 100, S: 250, M: 450, L: 250, XL: 150 }),
      '8839',
      'received',
      minutesAgo(120),
      minutesAgo(195),
      minutesAgo(122),
      minutesAgo(118),
      minutesAgo(205),
      minutesAgo(118),
    );

    db.prepare(
      "INSERT OR IGNORE INTO meta (key, value) VALUES ('receiving-seed-v1', ?)",
    ).run(nowIso);

    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

function syncLegacyGateShipmentStatus(
  db: DatabaseSync,
  shipmentId: string,
  nextStatus: 'received' | 'flagged',
): void {
  if (!tableExists(db, 'shipments')) return;
  const row = db
    .prepare('SELECT data FROM shipments WHERE id = ?')
    .get(shipmentId) as { data?: string } | undefined;
  if (!row?.data) return;
  try {
    const parsed = JSON.parse(row.data) as Record<string, unknown>;
    parsed.status = nextStatus;
    db.prepare('UPDATE shipments SET data = ? WHERE id = ?').run(JSON.stringify(parsed), shipmentId);
  } catch {
    // Ignore malformed legacy row; normalized shipment_records remains source of truth.
  }
}

function nextDiscrepancyCaseId(db: DatabaseSync): string {
  const rows = db
    .prepare("SELECT id FROM discrepancies WHERE id LIKE 'DSP-2610-%'")
    .all() as { id: string }[];
  let maxSeq = 14;
  for (const row of rows) {
    const match = /^DSP-2610-(\d+)$/.exec(row.id);
    if (match) {
      const n = Number.parseInt(match[1], 10);
      if (Number.isFinite(n) && n > maxSeq) maxSeq = n;
    }
  }
  return `DSP-2610-${String(maxSeq + 1).padStart(3, '0')}`;
}

function buildStatusPresentation(
  status: ShipmentStatus,
  discrepancy: ReceivingDiscrepancyDto | null,
  expectedArrivalAt: string | null,
): { label: string; tone: ChipStatus; dot: boolean } {
  if (status === 'flagged') {
    if (discrepancy && discrepancy.delta < 0) {
      return {
        label: `Short ${Math.abs(discrepancy.delta).toLocaleString('en-US')}`,
        tone: 'danger',
        dot: true,
      };
    }
    if (discrepancy && discrepancy.delta > 0) {
      return {
        label: `Over +${discrepancy.delta.toLocaleString('en-US')}`,
        tone: 'danger',
        dot: true,
      };
    }
    return { label: 'Flagged', tone: 'danger', dot: true };
  }
  if (status === 'received') {
    return { label: 'Received', tone: 'success', dot: false };
  }
  if (status === 'arrived') {
    const etaMs = expectedArrivalAt ? Date.parse(expectedArrivalAt) : Number.NaN;
    const minsLeft = Number.isFinite(etaMs) ? Math.max(0, Math.round((etaMs - Date.now()) / 60_000)) : 0;
    return {
      label: minsLeft > 0 && minsLeft <= 15 ? `Arriving · ${minsLeft}m` : 'Arriving',
      tone: 'info',
      dot: true,
    };
  }
  if (status === 'in-transit') {
    return { label: 'In transit', tone: 'info', dot: true };
  }
  if (status === 'awaiting-exit') {
    return { label: 'Scheduled', tone: 'neutral', dot: false };
  }
  return { label: 'Voided', tone: 'neutral', dot: false };
}

function buildCustodySteps(
  coreDb: CoreDatabase,
  row: Record<string, unknown>,
  originLabel: string,
  destLabel: string,
  vehiclePlate: string,
  declaredPieces: number,
  receivedPieces: number | null,
): ReceivingCustodyStep[] {
  const shipmentId = String(row.id);
  const events = coreDb.listAuditEvents(shipmentId, 30);
  const steps: ReceivingCustodyStep[] = [];

  for (const event of events) {
    if (
      event.eventType !== 'dispatched' &&
      event.eventType !== 'gate_exit' &&
      event.eventType !== 'gate_entry' &&
      event.eventType !== 'received' &&
      event.eventType !== 'discrepancy'
    ) {
      continue;
    }
    const time = formatTimeShort(event.createdAt);
    const actor = shortOfficerName(event.actorName);
    if (event.eventType === 'dispatched') {
      steps.push({
        eventType: event.eventType,
        title: `Dispatched · ${declaredPieces.toLocaleString('en-US')} pcs`,
        subtitle: `${actor} · ${originLabel} · ${time}`,
        timestamp: event.createdAt,
        tone: 'default',
      });
    } else if (event.eventType === 'gate_exit') {
      steps.push({
        eventType: event.eventType,
        title: `Gate exit · ${vehiclePlate}`,
        subtitle: `${actor} · Main Gate · ${time}`,
        timestamp: event.createdAt,
        tone: 'info',
      });
    } else if (event.eventType === 'gate_entry') {
      steps.push({
        eventType: event.eventType,
        title: `Gate entry · ${vehiclePlate}`,
        subtitle: `${actor} · ${destLabel} · ${time}`,
        timestamp: event.createdAt,
        tone: 'info',
      });
    } else if (event.eventType === 'received') {
      const qty = receivedPieces ?? declaredPieces;
      steps.push({
        eventType: event.eventType,
        title: `Received · ${qty.toLocaleString('en-US')} pcs`,
        subtitle: `${actor} · ${destLabel} · ${time}`,
        timestamp: event.createdAt,
        tone: 'success',
      });
    } else if (event.eventType === 'discrepancy') {
      const qty = receivedPieces ?? 0;
      steps.push({
        eventType: event.eventType,
        title: `Received · ${qty.toLocaleString('en-US')} pcs`,
        subtitle: `${actor} · ${destLabel} · ${time}`,
        timestamp: event.createdAt,
        tone: 'danger',
      });
    }
  }

  // Fallback synthetic custody steps if shipment was seeded without explicit audit rows.
  if (steps.length === 0) {
    steps.push({
      eventType: 'dispatched',
      title: `Dispatched · ${declaredPieces.toLocaleString('en-US')} pcs`,
      subtitle: `S. Fernando · ${originLabel} · ${formatTimeShort(row.created_at as string | null, '09:38')}`,
      timestamp: String(row.created_at || ''),
      tone: 'default',
    });
    if (row.departed_at) {
      steps.push({
        eventType: 'gate_exit',
        title: `Gate exit · ${vehiclePlate}`,
        subtitle: `K. Perera · Main Gate · ${formatTimeShort(String(row.departed_at), '09:41')}`,
        timestamp: String(row.departed_at),
        tone: 'info',
      });
    }
  }

  return steps;
}

function queryShipmentRowById(db: DatabaseSync, shipmentId: string): Record<string, unknown> | undefined {
  return db
    .prepare(`
      SELECT
        sr.*,
        ob.name AS origin_branch_name,
        ob.short_name AS origin_short_name,
        db2.name AS dest_branch_name,
        db2.short_name AS dest_short_name,
        st.style_no,
        st.colour,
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
    .get(shipmentId) as Record<string, unknown> | undefined;
}

function queryLatestDiscrepancy(db: DatabaseSync, shipmentId: string): ReceivingDiscrepancyDto | null {
  const row = db
    .prepare('SELECT * FROM discrepancies WHERE shipment_id = ? ORDER BY created_at DESC, id DESC LIMIT 1')
    .get(shipmentId) as Record<string, unknown> | undefined;
  if (!row) return null;
  const createdAt = String(row.created_at);
  return {
    id: String(row.id),
    shipmentId: String(row.shipment_id),
    declaredPieces: Number(row.declared_pieces),
    receivedPieces: Number(row.received_pieces),
    delta: Number(row.delta),
    remark: String(row.remark || ''),
    likelyCause: row.likely_cause == null ? null : String(row.likely_cause),
    status: String(row.status) as ReceivingDiscrepancyDto['status'],
    reportedBy: row.reported_by == null ? null : String(row.reported_by),
    createdAt,
    loggedAtStamp: formatStamp(createdAt),
  };
}

function mapShipmentDto(coreDb: CoreDatabase, row: Record<string, unknown>): ReceivingShipmentDto {
  const db = coreDb.getConnection();
  const id = String(row.id);
  const status = String(row.status) as ShipmentStatus;
  const declaredPieces = Number(row.declared_pieces);
  const receivedPieces = row.received_pieces == null ? null : Number(row.received_pieces);
  const bundles = Number(row.bundles);
  const originBranchName = String(row.origin_branch_name);
  const originShortName = String(row.origin_short_name);
  const destBranchName = String(row.dest_branch_name);
  const destShortName = String(row.dest_short_name);
  const styleNo = String(row.style_no || 'ST-7781');
  const colour = String(row.colour || 'Navy');
  const vehiclePlate = String(row.vehicle_plate || 'WP LB-4521');
  const driverName = String(row.driver_name || 'Nimal Perera');
  const expectedArrivalAt = row.expected_arrival_at == null ? null : String(row.expected_arrival_at);
  const departedAt = row.departed_at == null ? null : String(row.departed_at);
  const arrivedAt = row.arrived_at == null ? null : String(row.arrived_at);
  const receivedAt = row.received_at == null ? null : String(row.received_at);

  const discrepancy = queryLatestDiscrepancy(db, id);
  const chip = buildStatusPresentation(status, discrepancy, expectedArrivalAt);
  const overdue = evaluateShipmentOverdue({ status, expectedArrivalAt });
  const duration = formatDuration(departedAt, receivedAt ?? arrivedAt);
  const etaTimeShort = formatTimeShort(expectedArrivalAt, '12:05');
  const exitedTimeShort = formatTimeShort(departedAt, '09:41');
  const arrivedStamp = formatStamp(receivedAt ?? arrivedAt, '12:01 · 28 Oct');
  const originLabel = shortPlantLabel(originBranchName, originShortName);
  const destLabel = shortPlantLabel(destBranchName, destShortName);

  let subtitle: string;
  if (status === 'received') {
    const qty = (receivedPieces ?? declaredPieces).toLocaleString('en-US');
    subtitle = `← ${originShortName} · ${qty}/${declaredPieces.toLocaleString('en-US')} · ${formatTimeShort(receivedAt ?? arrivedAt, '09:20')}`;
  } else if (status === 'flagged') {
    const qty = (receivedPieces ?? 0).toLocaleString('en-US');
    subtitle = `← ${originShortName} · ${qty}/${declaredPieces.toLocaleString('en-US')} pcs`;
  } else {
    subtitle = `← ${originShortName} · ETA ${etaTimeShort} · ${declaredPieces.toLocaleString('en-US')}`;
  }

  return {
    id,
    originBranchId: String(row.origin_branch_id),
    originBranchName,
    originShortName,
    destinationBranchId: String(row.destination_branch_id),
    destinationBranchName: destBranchName,
    destinationShortName: destShortName,
    styleNo,
    colour,
    vehiclePlate,
    driverName,
    declaredPieces,
    receivedPieces,
    bundles,
    sealNumber: row.seal_number == null ? null : String(row.seal_number),
    status,
    statusChipLabel: chip.label,
    statusChipTone: chip.tone,
    statusChipDot: chip.dot,
    subtitle,
    featuredRouteLine: `From ${originLabel} · ${vehiclePlate} · Exited ${exitedTimeShort}`,
    featuredManifestLine: `${declaredPieces.toLocaleString('en-US')} pcs · ${bundles} bundles · ${styleNo}`,
    expectedArrivalAt,
    departedAt,
    arrivedAt,
    receivedAt,
    inTransitDuration: duration.long,
    transitTimeShort: duration.short,
    etaTimeShort,
    exitedTimeShort,
    arrivedStamp,
    isOverdue: overdue.isOverdue,
    overdueMinutes: overdue.overdueMinutes,
    discrepancy,
    custody: buildCustodySteps(
      coreDb,
      row,
      originLabel,
      destLabel,
      vehiclePlate,
      declaredPieces,
      receivedPieces,
    ),
  };
}

export function listIncomingShipments(
  coreDb: CoreDatabase,
  options: {
    branchId?: string;
    filter?: string;
    query?: string;
    auth?: AuthContext | null;
  } = {},
): ReceivingShipmentsResponse {
  ensureReceivingSeedData(coreDb);
  const db = coreDb.getConnection();

  const requestedBranch = options.branchId?.trim();
  const userBranch =
    options.auth && options.auth.user.branchId !== 'all-branches'
      ? options.auth.user.branchId
      : undefined;
  const branchId = requestedBranch || userBranch || DEFAULT_RECEIVING_BRANCH_ID;
  const branch = coreDb.getBranch(branchId);
  if (!branch) {
    throw new GateError(`Branch "${branchId}" was not found.`, 404);
  }

  const rawFilter = (options.filter?.trim().toLowerCase() || 'all') as ReceivingFilter;
  if (!VALID_FILTERS.has(rawFilter)) {
    throw new GateError(
      'Invalid filter. Allowed: all, arriving, flagged, expected, received.',
      400,
    );
  }

  const rows = db
    .prepare(`
      SELECT
        sr.*,
        ob.name AS origin_branch_name,
        ob.short_name AS origin_short_name,
        db2.name AS dest_branch_name,
        db2.short_name AS dest_short_name,
        st.style_no,
        st.colour,
        v.plate AS vehicle_plate,
        d.full_name AS driver_name
      FROM shipment_records sr
      JOIN branches ob ON ob.id = sr.origin_branch_id
      JOIN branches db2 ON db2.id = sr.destination_branch_id
      LEFT JOIN styles st ON st.id = sr.style_id
      LEFT JOIN vehicles v ON v.id = sr.vehicle_id
      LEFT JOIN drivers d ON d.id = sr.driver_id
      WHERE sr.destination_branch_id = ? AND sr.status != 'voided'
      ORDER BY
        CASE sr.status
          WHEN 'arrived' THEN 0
          WHEN 'in-transit' THEN 1
          WHEN 'awaiting-exit' THEN 2
          WHEN 'flagged' THEN 3
          WHEN 'received' THEN 4
          ELSE 5
        END,
        sr.updated_at DESC
    `)
    .all(branchId) as Record<string, unknown>[];

  const allShipments = rows.map((row) => mapShipmentDto(coreDb, row));

  const expected = allShipments.filter(
    (s) => s.status === 'arrived' || s.status === 'in-transit' || s.status === 'awaiting-exit',
  ).length;
  const arrived = allShipments.filter(
    (s) => s.status === 'arrived' || s.status === 'received' || s.status === 'flagged',
  ).length;
  const received = allShipments.filter((s) => s.status === 'received').length;
  const flagged = allShipments.filter((s) => s.status === 'flagged').length;
  const arrivingCount = allShipments.filter(
    (s) => s.status === 'arrived' || s.status === 'in-transit',
  ).length;

  const q = options.query?.trim().toLowerCase() || '';
  const matchesFilter = (s: ReceivingShipmentDto) => {
    if (rawFilter === 'arriving') return s.status === 'arrived' || s.status === 'in-transit';
    if (rawFilter === 'flagged') return s.status === 'flagged';
    if (rawFilter === 'expected') {
      return s.status === 'arrived' || s.status === 'in-transit' || s.status === 'awaiting-exit';
    }
    if (rawFilter === 'received') return s.status === 'received';
    return true;
  };
  const matchesQuery = (s: ReceivingShipmentDto) => {
    if (!q) return true;
    const haystack = [
      s.id,
      s.originBranchName,
      s.originShortName,
      s.vehiclePlate,
      s.driverName,
      s.styleNo,
      s.statusChipLabel,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  };

  const filtered = allShipments.filter((s) => matchesFilter(s) && matchesQuery(s));
  const featured =
    filtered.find((s) => s.status === 'arrived') ??
    filtered.find((s) => s.status === 'in-transit') ??
    null;

  return {
    branch: {
      id: branch.id,
      code: branch.code,
      name: branch.name,
      shortName: branch.shortName,
    },
    summary: {
      expected,
      arrived,
      received,
      flagged,
      totalToday: allShipments.length,
    },
    filters: {
      all: allShipments.length,
      arriving: arrivingCount,
      flagged,
    },
    featured,
    shipments: filtered,
  };
}

export function confirmReceipt(
  coreDb: CoreDatabase,
  auth: AuthContext,
  shipmentIdParam: string,
  input: ConfirmReceiptRequest,
): ConfirmReceiptResponse {
  ensureReceivingSeedData(coreDb);
  const shipmentId = shipmentIdParam.trim().toUpperCase();
  if (!shipmentId) {
    throw new GateError('Shipment ID is required.', 400);
  }

  const countedPieces = input.countedPieces;
  if (typeof countedPieces !== 'number' || !Number.isInteger(countedPieces) || countedPieces <= 0) {
    throw new GateError('countedPieces must be a positive integer.', 400);
  }

  const db = coreDb.getConnection();
  const existing = queryShipmentRowById(db, shipmentId);
  if (!existing) {
    throw new GateError(`Shipment "${shipmentId}" was not found.`, 404);
  }

  const currentStatus = String(existing.status) as ShipmentStatus;
  const declaredPieces = Number(existing.declared_pieces);

  assertValidShipmentTransition(currentStatus, 'received', shipmentId);

  if (countedPieces !== declaredPieces) {
    throw new GateError(
      `Counted pieces (${countedPieces}) do not match declared pieces (${declaredPieces}). Report a discrepancy instead.`,
      400,
    );
  }

  const nowIso = new Date().toISOString();
  let auditEventId = '';

  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare(`
      UPDATE shipment_records
      SET status = 'received',
          received_pieces = ?,
          arrived_at = COALESCE(arrived_at, ?),
          received_at = ?,
          updated_at = ?
      WHERE id = ?
    `).run(countedPieces, nowIso, nowIso, nowIso, shipmentId);

    // If recount resolved a previously flagged shipment, close open discrepancy records cleanly.
    if (currentStatus === 'flagged') {
      db.prepare(`
        UPDATE discrepancies
        SET status = 'resolved',
            resolution_note = COALESCE(resolution_note, 'Resolved after receiving recount matched declared count'),
            updated_at = ?
        WHERE shipment_id = ? AND status IN ('open', 'investigating')
      `).run(nowIso, shipmentId);
    }

    const auditEvent = coreDb.logAuditEvent({
      shipmentId,
      eventType: 'received',
      actorId: auth.user.employeeId,
      actorName: auth.user.fullName,
      branchId: String(existing.destination_branch_id),
      fromStatus: currentStatus,
      toStatus: 'received',
      summary: `Received · ${countedPieces.toLocaleString('en-US')}/${declaredPieces.toLocaleString('en-US')} pcs (count matches)`,
      metadata: {
        countedPieces,
        declaredPieces,
        vehiclePlate: String(existing.vehicle_plate || ''),
      },
      createdAt: nowIso,
    });
    auditEventId = auditEvent.id;

    // Notify dispatch plant that consignment was received in full.
    db.prepare(`
      INSERT INTO alerts (
        id, target_role, branch_id, shipment_id, severity, chip_label,
        title, summary, details, read_at, created_at
      ) VALUES (?, 'dispatch', ?, ?, 'success', 'Received', ?, ?, ?, NULL, ?)
    `).run(
      randomId('alrt'),
      String(existing.origin_branch_id),
      shipmentId,
      `Received · ${shipmentId}`,
      `${countedPieces.toLocaleString('en-US')}/${declaredPieces.toLocaleString('en-US')} pcs verified at ${String(existing.dest_branch_name)}.`,
      `Confirmed by ${auth.user.fullName} (${auth.user.employeeId}).`,
      nowIso,
    );

    syncLegacyGateShipmentStatus(db, shipmentId, 'received');
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }

  const updatedRow = queryShipmentRowById(db, shipmentId)!;
  const shipment = mapShipmentDto(coreDb, updatedRow);

  return {
    shipment,
    confirmedAt: nowIso,
    arrivedStamp: shipment.arrivedStamp,
    transitTimeShort: shipment.transitTimeShort,
    auditEventId,
  };
}

export function reportDiscrepancy(
  coreDb: CoreDatabase,
  auth: AuthContext,
  shipmentIdParam: string,
  input: ReportDiscrepancyRequest,
): ReportDiscrepancyResponse {
  ensureReceivingSeedData(coreDb);
  const shipmentId = shipmentIdParam.trim().toUpperCase();
  if (!shipmentId) {
    throw new GateError('Shipment ID is required.', 400);
  }

  const countedPieces = input.countedPieces;
  if (typeof countedPieces !== 'number' || !Number.isInteger(countedPieces) || countedPieces < 0) {
    throw new GateError('countedPieces must be a non-negative integer.', 400);
  }

  const remark = typeof input.remark === 'string' ? input.remark.trim() : '';
  if (remark.length > MAX_REMARK_LENGTH) {
    throw new GateError(`Remark cannot exceed ${MAX_REMARK_LENGTH} characters.`, 400);
  }

  const db = coreDb.getConnection();
  const existing = queryShipmentRowById(db, shipmentId);
  if (!existing) {
    throw new GateError(`Shipment "${shipmentId}" was not found.`, 404);
  }

  const currentStatus = String(existing.status) as ShipmentStatus;
  const declaredPieces = Number(existing.declared_pieces);

  assertValidShipmentTransition(currentStatus, 'flagged', shipmentId);

  if (countedPieces === declaredPieces) {
    throw new GateError(
      `Counted pieces (${countedPieces}) match declared pieces (${declaredPieces}). Confirm receipt instead.`,
      400,
    );
  }

  const delta = countedPieces - declaredPieces;
  const absDelta = Math.abs(delta);
  const chipLabel = delta < 0 ? `Short ${absDelta}` : `Over +${absDelta}`;
  const varianceText =
    delta < 0
      ? `${absDelta.toLocaleString('en-US')} fewer than declared`
      : `${absDelta.toLocaleString('en-US')} more than declared`;
  const likelyCause =
    typeof input.likelyCause === 'string' && input.likelyCause.trim()
      ? input.likelyCause.trim().slice(0, 120)
      : delta < 0
        ? 'Shortage detected at receiving count'
        : 'Overage detected at receiving count';

  const nowIso = new Date().toISOString();
  let caseId = '';
  let auditEventId = '';
  const alertIds: string[] = [];

  db.exec('BEGIN IMMEDIATE');
  try {
    caseId = nextDiscrepancyCaseId(db);

    db.prepare(`
      UPDATE shipment_records
      SET status = 'flagged',
          received_pieces = ?,
          arrived_at = COALESCE(arrived_at, ?),
          received_at = ?,
          updated_at = ?
      WHERE id = ?
    `).run(countedPieces, nowIso, nowIso, nowIso, shipmentId);

    db.prepare(`
      INSERT INTO discrepancies (
        id, shipment_id, declared_pieces, received_pieces, delta, remark,
        likely_cause, assignee_id, status, resolution_note, reported_by, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'usr-manager', 'open', NULL, ?, ?, ?)
    `).run(
      caseId,
      shipmentId,
      declaredPieces,
      countedPieces,
      delta,
      remark,
      likelyCause,
      auth.user.id,
      nowIso,
      nowIso,
    );

    const managerAlertId = randomId('alrt');
    db.prepare(`
      INSERT INTO alerts (
        id, target_role, branch_id, shipment_id, severity, chip_label,
        title, summary, details, read_at, created_at
      ) VALUES (?, 'manager', ?, ?, 'danger', ?, ?, ?, ?, NULL, ?)
    `).run(
      managerAlertId,
      String(existing.destination_branch_id),
      shipmentId,
      chipLabel,
      `Discrepancy · ${shipmentId} (${caseId})`,
      `${countedPieces.toLocaleString('en-US')}/${declaredPieces.toLocaleString('en-US')} pcs (${varianceText}) at ${String(existing.dest_branch_name)}.`,
      remark || `Reported by ${auth.user.fullName}. Hold consignment in ${DEFAULT_HOLD_BAY}.`,
      nowIso,
    );
    alertIds.push(managerAlertId);

    const officerAlertId = randomId('alrt');
    db.prepare(`
      INSERT INTO alerts (
        id, target_role, branch_id, shipment_id, severity, chip_label,
        title, summary, details, read_at, created_at
      ) VALUES (?, 'receiving', ?, ?, 'danger', ?, ?, ?, ?, NULL, ?)
    `).run(
      officerAlertId,
      String(existing.destination_branch_id),
      shipmentId,
      chipLabel,
      `Hold ${shipmentId} · ${DEFAULT_HOLD_BAY}`,
      `Case ${caseId} opened (${varianceText}). Logistics manager notified.`,
      remark || 'Await logistics manager investigation.',
      nowIso,
    );
    alertIds.push(officerAlertId);

    const auditEvent = coreDb.logAuditEvent({
      shipmentId,
      eventType: 'discrepancy',
      actorId: auth.user.employeeId,
      actorName: auth.user.fullName,
      branchId: String(existing.destination_branch_id),
      fromStatus: currentStatus,
      toStatus: 'flagged',
      summary: `Discrepancy ${caseId} · ${countedPieces.toLocaleString('en-US')}/${declaredPieces.toLocaleString('en-US')} pcs (${delta < 0 ? `-${absDelta}` : `+${absDelta}`})`,
      metadata: {
        caseId,
        declaredPieces,
        receivedPieces: countedPieces,
        delta,
        remark,
        holdBay: DEFAULT_HOLD_BAY,
      },
      createdAt: nowIso,
    });
    auditEventId = auditEvent.id;

    syncLegacyGateShipmentStatus(db, shipmentId, 'flagged');
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }

  const updatedRow = queryShipmentRowById(db, shipmentId)!;
  const shipment = mapShipmentDto(coreDb, updatedRow);
  const discrepancy = queryLatestDiscrepancy(db, shipmentId)!;

  return {
    discrepancy,
    shipment,
    alertIds,
    auditEventId,
    holdBay: DEFAULT_HOLD_BAY,
  };
}
