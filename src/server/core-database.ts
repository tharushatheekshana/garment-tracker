// Server-only core relational database: normalized schema, auth/RBAC, sessions, profile & audit trail.
// Never import this file from React Native screen components.
import { createHash, randomBytes, randomInt, scryptSync, timingSafeEqual } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import type { AppRole } from '../contexts/role-context';
import type {
  AuditEvent,
  AuditEventType,
  AuthContext,
  AuthSession,
  AuthUser,
  BranchRecord,
  ChangePasswordResponse,
  ForgotPasswordResponse,
  HealthResponse,
  LoginResponse,
  ProfilePatchRequest,
  ProfileResponse,
  ResetWithCodeResponse,
} from '../types/backend';
import type { ShipmentStatus } from '../types/gate';
import { GateError, getGateDatabase, shouldSeedSampleData } from './gate-database';

export const CORE_SCHEMA_VERSION = 1;

const ROLE_LABELS: Record<AppRole, string> = {
  dispatch: 'Dispatch Officer',
  gate: 'Gate Security',
  receiving: 'Receiving',
  manager: 'Logistics Manager',
};

const VALID_LANGUAGES = new Set(['en', 'si', 'ta']);
const DEFAULT_DEV_PASSWORD = 'TRD#pass26';

export function hashPassword(plain: string): string {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(plain, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(plain: string, storedHash: string): boolean {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !/^[a-f0-9]{128}$/.test(expectedHex)) return false;
  const derived = scryptSync(plain, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  return derived.length === expected.length && timingSafeEqual(derived, expected);
}

function sha256Hex(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

function randomId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${randomBytes(6).toString('hex')}`;
}

function sessionTtlMs(): number {
  const hours = Number(process.env.AUTH_SESSION_TTL_HOURS ?? 12);
  const clamped = Number.isFinite(hours) && hours >= 1 && hours <= 720 ? hours : 12;
  return clamped * 60 * 60 * 1000;
}

export function validatePasswordPolicy(password: string): void {
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
    throw new GateError('Password must be between 8 and 128 characters.', 400);
  }
  if (!/\d/.test(password)) {
    throw new GateError('Password must include at least one number.', 400);
  }
}

function mapBranchRow(row: Record<string, unknown>): BranchRecord {
  return {
    id: String(row.id),
    code: String(row.code),
    name: String(row.name),
    shortName: String(row.short_name),
    gateName: String(row.gate_name),
    defaultTransitMinutes: Number(row.default_transit_minutes ?? 90),
    active: Number(row.active) === 1,
  };
}

function mapUserRow(row: Record<string, unknown>): AuthUser {
  const role = String(row.role) as AppRole;
  return {
    id: String(row.id),
    employeeId: String(row.employee_id),
    fullName: String(row.full_name),
    initials: String(row.initials),
    role,
    roleLabel: ROLE_LABELS[role] ?? role,
    branchId: String(row.branch_id),
    branchName: String(row.branch_name || row.branch_id),
    branchShortName: String(row.branch_short_name || row.branch_id),
    stationLabel: String(row.station_label),
    stationValue: String(row.station_value),
    shiftHours: String(row.shift_hours),
    phone: String(row.phone || ''),
    languageId: String(row.language_id || 'en'),
    scanSoundEnabled: Number(row.scan_sound_enabled) === 1,
  };
}

function mapSessionRow(row: Record<string, unknown>): AuthSession {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    branchId: String(row.branch_id),
    deviceLabel: String(row.device_label || 'Mobile App'),
    createdAt: String(row.created_at),
    expiresAt: String(row.expires_at),
    revokedAt: row.revoked_at == null ? null : String(row.revoked_at),
  };
}

function mapAuditRow(row: Record<string, unknown>): AuditEvent {
  return {
    id: String(row.id),
    shipmentId: row.shipment_id == null ? null : String(row.shipment_id),
    eventType: String(row.event_type) as AuditEventType,
    actorId: String(row.actor_id),
    actorName: String(row.actor_name),
    branchId: row.branch_id == null ? null : String(row.branch_id),
    fromStatus: row.from_status == null ? null : (String(row.from_status) as ShipmentStatus),
    toStatus: row.to_status == null ? null : (String(row.to_status) as ShipmentStatus),
    summary: String(row.summary),
    metadata: JSON.parse(String(row.metadata_json || '{}')) as Record<string, unknown>,
    createdAt: String(row.created_at),
  };
}

export class CoreDatabase {
  private db: DatabaseSync;
  private ownsConnection: boolean;
  readonly seedSampleData: boolean;

  constructor(pathOrDb: string | DatabaseSync, seed = true) {
    this.seedSampleData = seed;
    if (typeof pathOrDb === 'string') {
      if (pathOrDb !== ':memory:') mkdirSync(dirname(pathOrDb), { recursive: true });
      this.db = new DatabaseSync(pathOrDb);
      this.ownsConnection = true;
    } else {
      this.db = pathOrDb;
      this.ownsConnection = false;
    }

    this.db.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON;');
    this.migrate();
    this.seedBaselineMasterData();
    if (seed) {
      this.seedDemoOperationalData();
    }
  }

  close() {
    if (this.ownsConnection) {
      this.db.close();
    }
  }

  getConnection(): DatabaseSync {
    return this.db;
  }

  private migrate() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS meta (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS branches (
        id TEXT PRIMARY KEY,
        code TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        short_name TEXT NOT NULL,
        gate_name TEXT NOT NULL,
        default_transit_minutes INTEGER NOT NULL DEFAULT 90,
        active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        employee_id TEXT NOT NULL UNIQUE,
        full_name TEXT NOT NULL,
        initials TEXT NOT NULL,
        role TEXT NOT NULL CHECK(role IN ('dispatch', 'gate', 'receiving', 'manager')),
        branch_id TEXT NOT NULL REFERENCES branches(id),
        station_label TEXT NOT NULL,
        station_value TEXT NOT NULL,
        shift_hours TEXT NOT NULL,
        phone TEXT NOT NULL DEFAULT '',
        password_hash TEXT NOT NULL,
        language_id TEXT NOT NULL DEFAULT 'en',
        scan_sound_enabled INTEGER NOT NULL DEFAULT 1,
        active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        token_hash TEXT NOT NULL UNIQUE,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        branch_id TEXT NOT NULL REFERENCES branches(id),
        device_label TEXT NOT NULL DEFAULT 'Mobile App',
        created_at TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        revoked_at TEXT
      );

      CREATE TABLE IF NOT EXISTS password_reset_requests (
        id TEXT PRIMARY KEY,
        employee_id TEXT NOT NULL,
        branch_id TEXT NOT NULL REFERENCES branches(id),
        phone TEXT NOT NULL DEFAULT '',
        code_hash TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'used', 'expired')),
        requested_at TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        used_at TEXT
      );

      CREATE TABLE IF NOT EXISTS styles (
        id TEXT PRIMARY KEY,
        style_no TEXT NOT NULL,
        colour TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        active INTEGER NOT NULL DEFAULT 1
      );

      CREATE TABLE IF NOT EXISTS vehicles (
        id TEXT PRIMARY KEY,
        plate TEXT NOT NULL UNIQUE,
        vehicle_type TEXT NOT NULL DEFAULT 'Box Truck',
        capacity_pcs INTEGER NOT NULL DEFAULT 2500,
        active INTEGER NOT NULL DEFAULT 1
      );

      CREATE TABLE IF NOT EXISTS drivers (
        id TEXT PRIMARY KEY,
        full_name TEXT NOT NULL,
        nic TEXT NOT NULL,
        phone TEXT NOT NULL,
        active INTEGER NOT NULL DEFAULT 1
      );

      CREATE TABLE IF NOT EXISTS shipment_records (
        id TEXT PRIMARY KEY,
        origin_branch_id TEXT NOT NULL REFERENCES branches(id),
        destination_branch_id TEXT NOT NULL REFERENCES branches(id),
        style_id TEXT REFERENCES styles(id),
        vehicle_id TEXT REFERENCES vehicles(id),
        driver_id TEXT REFERENCES drivers(id),
        created_by TEXT REFERENCES users(id),
        declared_pieces INTEGER NOT NULL,
        received_pieces INTEGER,
        bundles INTEGER NOT NULL,
        size_breakdown_json TEXT NOT NULL DEFAULT '{}',
        seal_number TEXT,
        status TEXT NOT NULL CHECK(status IN ('awaiting-exit', 'in-transit', 'arrived', 'received', 'flagged', 'voided')),
        expected_arrival_at TEXT,
        departed_at TEXT,
        arrived_at TEXT,
        received_at TEXT,
        voided_at TEXT,
        void_reason TEXT,
        print_count INTEGER NOT NULL DEFAULT 0,
        last_printed_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS discrepancies (
        id TEXT PRIMARY KEY,
        shipment_id TEXT NOT NULL,
        declared_pieces INTEGER NOT NULL,
        received_pieces INTEGER NOT NULL,
        delta INTEGER NOT NULL,
        remark TEXT NOT NULL DEFAULT '',
        likely_cause TEXT,
        assignee_id TEXT REFERENCES users(id),
        status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open', 'investigating', 'resolved', 'escalated')),
        resolution_note TEXT,
        reported_by TEXT REFERENCES users(id),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS alerts (
        id TEXT PRIMARY KEY,
        target_role TEXT NOT NULL CHECK(target_role IN ('all', 'officer', 'dispatch', 'gate', 'receiving', 'manager')),
        branch_id TEXT REFERENCES branches(id),
        shipment_id TEXT,
        severity TEXT NOT NULL CHECK(severity IN ('info', 'success', 'warning', 'danger')),
        chip_label TEXT NOT NULL,
        title TEXT NOT NULL,
        summary TEXT NOT NULL,
        details TEXT NOT NULL DEFAULT '',
        read_at TEXT,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS audit_events (
        id TEXT PRIMARY KEY,
        shipment_id TEXT,
        event_type TEXT NOT NULL,
        actor_id TEXT NOT NULL,
        actor_name TEXT NOT NULL,
        branch_id TEXT REFERENCES branches(id),
        from_status TEXT,
        to_status TEXT,
        summary TEXT NOT NULL,
        metadata_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id, revoked_at);
      CREATE INDEX IF NOT EXISTS idx_reset_emp ON password_reset_requests(employee_id, status);
      CREATE INDEX IF NOT EXISTS idx_shipment_records_status ON shipment_records(status, destination_branch_id);
      CREATE INDEX IF NOT EXISTS idx_discrepancies_status ON discrepancies(status, shipment_id);
      CREATE INDEX IF NOT EXISTS idx_alerts_role_branch ON alerts(target_role, branch_id, read_at);
      CREATE INDEX IF NOT EXISTS idx_audit_shipment ON audit_events(shipment_id, created_at);
    `);

    this.db
      .prepare('INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
      .run('core-schema-version', String(CORE_SCHEMA_VERSION));
  }

  /**
   * Seeds essential reference tables (branches, officer accounts, styles, vehicles, drivers)
   * on an empty database so authentication and operational flows work even with demo data disabled.
   */
  private seedBaselineMasterData() {
    const existingBranch = this.db.prepare('SELECT id FROM branches LIMIT 1').get();
    if (existingBranch) return;

    const now = new Date().toISOString();
    const defaultHash = hashPassword(DEFAULT_DEV_PASSWORD);

    this.db.exec('BEGIN IMMEDIATE');
    try {
      const insertBranch = this.db.prepare(
        'INSERT OR IGNORE INTO branches (id, code, name, short_name, gate_name, default_transit_minutes, active, created_at) VALUES (?, ?, ?, ?, ?, ?, 1, ?)',
      );
      const branches = [
        ['sewing-biyagama', 'BIY', 'Sewing Plant – Biyagama', 'Biyagama', 'Main Gate · Sewing Plant', 75],
        ['washing-katunayake', 'KAT', 'Washing Plant – Katunayake', 'Katunayake', 'Main Gate · Washing Plant', 95],
        ['finishing-kandy', 'KDY', 'Finishing Plant – Kandy', 'Kandy', 'Main Gate · Finishing Plant', 110],
        ['embroidery-biyagama', 'EMB', 'Embroidery Sub. – Biyagama', 'Ja-Ela', 'Ja-Ela Gate · Embroidery Sub.', 45],
        ['all-branches', 'HQ', 'All branches – HQ', 'All branches', 'Head Office', 0],
      ] as const;
      for (const b of branches) {
        insertBranch.run(b[0], b[1], b[2], b[3], b[4], b[5], now);
      }

      const insertUser = this.db.prepare(`
        INSERT OR IGNORE INTO users (
          id, employee_id, full_name, initials, role, branch_id,
          station_label, station_value, shift_hours, phone,
          password_hash, language_id, scan_sound_enabled, active, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'en', 1, 1, ?, ?)
      `);
      const users = [
        ['usr-dispatch', 'TRD-03814', 'Sachini Fernando', 'SF', 'dispatch', 'sewing-biyagama', 'Station', 'Dispatch Bay', '06:00 – 14:00', '077 412 8890'],
        ['usr-gate', 'TRD-04217', 'Kasun Perera', 'KP', 'gate', 'sewing-biyagama', 'Gate', 'Main Gate', '06:00 – 14:00', '077 318 4412'],
        ['usr-receiving', 'TRD-05109', 'Ruwan Silva', 'RS', 'receiving', 'washing-katunayake', 'Bay', 'Receiving Bay', '06:00 – 14:00', '071 604 9921'],
        ['usr-manager', 'TRD-01042', 'Dilani Perera', 'DP', 'manager', 'all-branches', 'Scope', '4 branches', '08:00 – 17:00', '077 900 1120'],
      ] as const;
      for (const u of users) {
        insertUser.run(u[0], u[1], u[2], u[3], u[4], u[5], u[6], u[7], u[8], u[9], defaultHash, now, now);
      }

      const insertStyle = this.db.prepare(
        'INSERT OR IGNORE INTO styles (id, style_no, colour, description, active) VALUES (?, ?, ?, ?, 1)',
      );
      const styles = [
        ['sty-7781', 'ST-7781', 'Navy', 'Twill Chino Trousers'],
        ['sty-7702', 'ST-7702', 'Black', 'Relaxed Crew Tee'],
        ['sty-7804', 'ST-7804', 'Charcoal', 'Embroidered Polo'],
        ['sty-7640', 'ST-7640', 'Olive', 'Cargo Utility Pant'],
        ['sty-7715', 'ST-7715', 'White', 'Oxford Button-Down'],
      ] as const;
      for (const s of styles) insertStyle.run(s[0], s[1], s[2], s[3]);

      const insertVehicle = this.db.prepare(
        'INSERT OR IGNORE INTO vehicles (id, plate, vehicle_type, capacity_pcs, active) VALUES (?, ?, ?, ?, 1)',
      );
      const vehicles = [
        ['veh-4521', 'WP LB-4521', 'Box Truck', 2500],
        ['veh-6630', 'CP-6630', 'Box Truck', 2500],
        ['veh-1184', 'CP-1184', 'Box Truck', 2200],
        ['veh-7810', 'WP NB-7810', 'Light Van', 1200],
        ['veh-8890', 'LH-8890', 'Light Van', 1200],
        ['veh-1123', 'WP CAB-1123', 'Box Truck', 2000],
        ['veh-2290', 'WP LH-2290', 'Box Truck', 2200],
      ] as const;
      for (const v of vehicles) insertVehicle.run(v[0], v[1], v[2], v[3]);

      const insertDriver = this.db.prepare(
        'INSERT OR IGNORE INTO drivers (id, full_name, nic, phone, active) VALUES (?, ?, ?, ?, 1)',
      );
      const drivers = [
        ['drv-nimal', 'Nimal Perera', '891420312V', '077 123 4567'],
        ['drv-jayawardena', 'R. Jayawardena', '872190445V', '071 482 9104'],
        ['drv-bandara', 'A. Bandara', '920811209V', '076 309 8841'],
        ['drv-kamal', 'Kamal Silva', '903150774V', '071 845 2290'],
        ['drv-kumara', 'P. Kumara', '880922510V', '077 512 3340'],
      ] as const;
      for (const d of drivers) insertDriver.run(d[0], d[1], d[2], d[3]);

      this.db.exec('COMMIT');
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  /**
   * Seeds sample shipments, discrepancy, and audit events ONLY when sample/demo data is enabled.
   */
  private seedDemoOperationalData() {
    const alreadySeeded = this.db
      .prepare("SELECT value FROM meta WHERE key = 'core-demo-seed-v1'")
      .get();
    if (alreadySeeded) return;
    const existingShipment = this.db.prepare('SELECT id FROM shipment_records LIMIT 1').get();
    if (existingShipment) return;

    const now = new Date().toISOString();
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const insertShipment = this.db.prepare(`
        INSERT OR IGNORE INTO shipment_records (
          id, origin_branch_id, destination_branch_id, style_id, vehicle_id, driver_id, created_by,
          declared_pieces, received_pieces, bundles, size_breakdown_json, seal_number,
          status, expected_arrival_at, departed_at, arrived_at, received_at, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      const departed0418 = new Date(Date.now() - 103 * 60 * 1000).toISOString();
      const eta0418 = new Date(Date.now() + 20 * 60 * 1000).toISOString();
      const departed0411 = new Date(Date.now() - 165 * 60 * 1000).toISOString();
      const eta0411 = new Date(Date.now() - 55 * 60 * 1000).toISOString();
      insertShipment.run(
        'TRF-2610-0418', 'sewing-biyagama', 'washing-katunayake', 'sty-7781', 'veh-4521', 'drv-nimal', 'usr-dispatch',
        1500, 1480, 30, JSON.stringify({ XS: 150, S: 350, M: 500, L: 350, XL: 150 }), '8841',
        'flagged', eta0418, departed0418, now, now, departed0418, now,
      );
      insertShipment.run(
        'TRF-2610-0411', 'washing-katunayake', 'finishing-kandy', 'sty-7640', 'veh-6630', 'drv-jayawardena', 'usr-dispatch',
        1200, null, 24, JSON.stringify({ XS: 100, S: 250, M: 400, L: 300, XL: 150 }), '8842',
        'in-transit', eta0411, departed0411, null, null, departed0411, now,
      );
      insertShipment.run(
        'TRF-2610-0420', 'sewing-biyagama', 'washing-katunayake', 'sty-7702', 'veh-1184', 'drv-bandara', 'usr-dispatch',
        1800, null, 36, JSON.stringify({ XS: 200, S: 400, M: 600, L: 400, XL: 200 }), '8843',
        'in-transit', new Date(Date.now() + 45 * 60 * 1000).toISOString(), new Date(Date.now() - 40 * 60 * 1000).toISOString(), null, null, now, now,
      );

      this.db
        .prepare(`
          INSERT OR IGNORE INTO discrepancies (
            id, shipment_id, declared_pieces, received_pieces, delta, remark,
            likely_cause, assignee_id, status, reported_by, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'open', ?, ?, ?)
        `)
        .run(
          'DSP-2610-014', 'TRF-2610-0418', 1500, 1480, -20, '1 bundle missing, seal intact',
          'Lost in transit', 'usr-gate', 'usr-receiving', now, now,
        );

      this.db
        .prepare(`
          INSERT OR IGNORE INTO audit_events (
            id, shipment_id, event_type, actor_id, actor_name, branch_id,
            from_status, to_status, summary, metadata_json, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          'evt_seed_0418_1', 'TRF-2610-0418', 'dispatched', 'TRD-03814', 'Sachini Fernando', 'sewing-biyagama',
          null, 'awaiting-exit', 'Dispatched · 1,500 pcs (30 bundles)', JSON.stringify({ vehicle: 'WP LB-4521' }), departed0418,
        );
      this.db
        .prepare(`
          INSERT OR IGNORE INTO audit_events (
            id, shipment_id, event_type, actor_id, actor_name, branch_id,
            from_status, to_status, summary, metadata_json, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          'evt_seed_0418_2', 'TRF-2610-0418', 'gate_exit', 'TRD-04217', 'Kasun Perera', 'sewing-biyagama',
          'awaiting-exit', 'in-transit', 'Gate exit · WP LB-4521', JSON.stringify({ gate: 'Main Gate · Sewing Plant' }), departed0418,
        );

      this.db
        .prepare("INSERT OR IGNORE INTO meta (key, value) VALUES ('core-demo-seed-v1', ?)")
        .run(now);
      this.db.exec('COMMIT');
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  listBranches(): BranchRecord[] {
    return this.db
      .prepare('SELECT * FROM branches WHERE active = 1 ORDER BY CASE id WHEN \'all-branches\' THEN 99 ELSE 0 END, name ASC')
      .all()
      .map((row) => mapBranchRow(row as Record<string, unknown>));
  }

  getBranch(branchId: string): BranchRecord | null {
    const row = this.db.prepare('SELECT * FROM branches WHERE id = ?').get(branchId);
    return row ? mapBranchRow(row as Record<string, unknown>) : null;
  }

  private queryUserWithBranch(whereClause: string, param: string): (AuthUser & { passwordHash: string; active: boolean }) | null {
    const row = this.db
      .prepare(`
        SELECT u.*, b.name AS branch_name, b.short_name AS branch_short_name
        FROM users u
        JOIN branches b ON b.id = u.branch_id
        WHERE ${whereClause}
      `)
      .get(param) as Record<string, unknown> | undefined;
    if (!row) return null;
    return {
      ...mapUserRow(row),
      passwordHash: String(row.password_hash),
      active: Number(row.active) === 1,
    };
  }

  getUserById(userId: string): AuthUser | null {
    const found = this.queryUserWithBranch('u.id = ?', userId);
    if (!found || !found.active) return null;
    const { passwordHash: _ph, active: _act, ...user } = found;
    return user;
  }

  getUserByEmployeeId(employeeId: string): AuthUser | null {
    const normalized = employeeId.trim().toUpperCase();
    const found = this.queryUserWithBranch('UPPER(u.employee_id) = ?', normalized);
    if (!found || !found.active) return null;
    const { passwordHash: _ph, active: _act, ...user } = found;
    return user;
  }

  login(input: {
    employeeId: string;
    password: string;
    branchId?: string;
    deviceLabel?: string;
  }): LoginResponse {
    const employeeId = input.employeeId.trim().toUpperCase();
    if (!employeeId || !input.password) {
      throw new GateError('Enter both Employee ID and password.', 400);
    }

    const found = this.queryUserWithBranch('UPPER(u.employee_id) = ?', employeeId);
    if (!found || !found.active || !verifyPassword(input.password, found.passwordHash)) {
      throw new GateError('Invalid Employee ID or password.', 401);
    }

    const branchId = input.branchId?.trim() || found.branchId;
    const branch = this.getBranch(branchId);
    if (!branch) {
      throw new GateError('Selected branch was not found.', 400);
    }

    const rawToken = randomBytes(32).toString('base64url');
    const tokenHash = sha256Hex(rawToken);
    const sessionId = randomId('sess');
    const nowIso = new Date().toISOString();
    const expiresAt = new Date(Date.now() + sessionTtlMs()).toISOString();
    const deviceLabel = input.deviceLabel?.trim().slice(0, 80) || 'Mobile App';

    this.db.exec('BEGIN IMMEDIATE');
    try {
      if (branchId !== found.branchId) {
        this.db
          .prepare('UPDATE users SET branch_id = ?, updated_at = ? WHERE id = ?')
          .run(branchId, nowIso, found.id);
      }
      this.db
        .prepare(`
          INSERT INTO sessions (id, token_hash, user_id, branch_id, device_label, created_at, expires_at, revoked_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, NULL)
        `)
        .run(sessionId, tokenHash, found.id, branchId, deviceLabel, nowIso, expiresAt);
      this.db.exec('COMMIT');
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }

    const user = this.getUserById(found.id)!;
    const session: AuthSession = {
      id: sessionId,
      userId: found.id,
      branchId,
      deviceLabel,
      createdAt: nowIso,
      expiresAt,
      revokedAt: null,
    };
    return { token: rawToken, expiresAt, user, session };
  }

  authenticateToken(rawToken: string): AuthContext | null {
    const trimmed = rawToken.trim();
    if (!trimmed || trimmed.length > 512) return null;
    const tokenHash = sha256Hex(trimmed);
    const row = this.db
      .prepare('SELECT * FROM sessions WHERE token_hash = ?')
      .get(tokenHash) as Record<string, unknown> | undefined;
    if (!row) return null;

    const session = mapSessionRow(row);
    if (session.revokedAt) return null;
    if (Date.parse(session.expiresAt) <= Date.now()) return null;

    const user = this.getUserById(session.userId);
    if (!user) return null;
    return { user, session };
  }

  logout(sessionId: string): void {
    const nowIso = new Date().toISOString();
    this.db
      .prepare('UPDATE sessions SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL')
      .run(nowIso, sessionId);
  }

  changePassword(
    auth: AuthContext,
    input: { currentPassword: string; newPassword: string },
  ): ChangePasswordResponse {
    if (!input.currentPassword) {
      throw new GateError('Enter your current password.', 400);
    }
    validatePasswordPolicy(input.newPassword);
    if (input.newPassword === input.currentPassword) {
      throw new GateError('New password must be different from your current password.', 400);
    }

    const found = this.queryUserWithBranch('u.id = ?', auth.user.id);
    if (!found || !verifyPassword(input.currentPassword, found.passwordHash)) {
      throw new GateError('Current password is incorrect.', 401);
    }

    const nowIso = new Date().toISOString();
    const newHash = hashPassword(input.newPassword);

    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.db
        .prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?')
        .run(newHash, nowIso, auth.user.id);

      const result = this.db
        .prepare('UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND id != ? AND revoked_at IS NULL')
        .run(nowIso, auth.user.id, auth.session.id);

      this.insertAuditEventRow({
        shipmentId: null,
        eventType: 'password_changed',
        actorId: auth.user.employeeId,
        actorName: auth.user.fullName,
        branchId: auth.user.branchId,
        fromStatus: null,
        toStatus: null,
        summary: 'Officer updated account password and signed out other devices.',
        metadata: { revokedOtherSessions: Number(result.changes ?? 0) },
        createdAt: nowIso,
      });

      this.db.exec('COMMIT');
      return {
        updated: true,
        revokedOtherSessions: Number(result.changes ?? 0),
      };
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  requestPasswordReset(input: {
    employeeId: string;
    branchId: string;
    phone?: string;
  }): ForgotPasswordResponse {
    const employeeId = input.employeeId.trim().toUpperCase();
    if (!employeeId || employeeId.length > 40) {
      throw new GateError('Enter a valid Employee ID.', 400);
    }
    const branchId = input.branchId.trim();
    const branch = this.getBranch(branchId);
    if (!branch) {
      throw new GateError('Select a valid branch.', 400);
    }
    const phone = input.phone?.trim().slice(0, 32) || '';

    const requestId = randomId('rst');
    const nowIso = new Date().toISOString();
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    const rawCode = String(randomInt(100000, 999999));
    const codeHash = sha256Hex(`${employeeId}:${rawCode}`);

    const user = this.getUserByEmployeeId(employeeId);

    this.db.exec('BEGIN IMMEDIATE');
    try {
      // Expire previous pending reset requests for the same employee ID.
      this.db
        .prepare("UPDATE password_reset_requests SET status = 'expired' WHERE UPPER(employee_id) = ? AND status = 'pending'")
        .run(employeeId);

      this.db
        .prepare(`
          INSERT INTO password_reset_requests (
            id, employee_id, branch_id, phone, code_hash, status, requested_at, expires_at, used_at
          ) VALUES (?, ?, ?, ?, ?, 'pending', ?, ?, NULL)
        `)
        .run(requestId, employeeId, branchId, phone, codeHash, nowIso, expiresAt);

      this.insertAuditEventRow({
        shipmentId: null,
        eventType: 'password_reset_requested',
        actorId: employeeId,
        actorName: user?.fullName ?? employeeId,
        branchId,
        fromStatus: null,
        toStatus: null,
        summary: `Password reset requested for ${employeeId} at ${branch.shortName}.`,
        metadata: { requestId, knownUser: Boolean(user), phoneProvided: Boolean(phone) },
        createdAt: nowIso,
      });

      this.db.exec('COMMIT');
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }

    const response: ForgotPasswordResponse = {
      requestId,
      employeeId,
      branchId,
      status: 'pending',
      expiresAt,
      message: 'Reset request logged. Your Site Admin will issue your one-time 6-digit code.',
    };
    if (process.env.NODE_ENV !== 'production') {
      response.devResetCode = rawCode;
    }
    return response;
  }

  resetPasswordWithCode(input: {
    employeeId: string;
    code: string;
    newPassword: string;
  }): ResetWithCodeResponse {
    const employeeId = input.employeeId.trim().toUpperCase();
    const code = input.code.trim();
    if (!employeeId || !/^\d{6}$/.test(code)) {
      throw new GateError('Enter your Employee ID and 6-digit reset code.', 400);
    }
    validatePasswordPolicy(input.newPassword);

    const found = this.queryUserWithBranch('UPPER(u.employee_id) = ?', employeeId);
    if (!found || !found.active) {
      throw new GateError('Invalid or expired reset code.', 400);
    }

    const pending = this.db
      .prepare(`
        SELECT * FROM password_reset_requests
        WHERE UPPER(employee_id) = ? AND status = 'pending'
        ORDER BY requested_at DESC
        LIMIT 1
      `)
      .get(employeeId) as Record<string, unknown> | undefined;

    if (!pending) {
      throw new GateError('Invalid or expired reset code.', 400);
    }

    const nowIso = new Date().toISOString();
    if (Date.parse(String(pending.expires_at)) <= Date.now()) {
      this.db
        .prepare("UPDATE password_reset_requests SET status = 'expired' WHERE id = ?")
        .run(String(pending.id));
      throw new GateError('Reset code has expired. Request a new code from your Site Admin.', 400);
    }

    const expectedBuf = Buffer.from(String(pending.code_hash), 'hex');
    const actualBuf = Buffer.from(sha256Hex(`${employeeId}:${code}`), 'hex');
    if (expectedBuf.length !== actualBuf.length || !timingSafeEqual(expectedBuf, actualBuf)) {
      throw new GateError('Invalid or expired reset code.', 400);
    }

    const newHash = hashPassword(input.newPassword);

    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.db
        .prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?')
        .run(newHash, nowIso, found.id);
      this.db
        .prepare("UPDATE password_reset_requests SET status = 'used', used_at = ? WHERE id = ?")
        .run(nowIso, String(pending.id));
      const revoked = this.db
        .prepare('UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL')
        .run(nowIso, found.id);

      this.insertAuditEventRow({
        shipmentId: null,
        eventType: 'password_reset_completed',
        actorId: found.employeeId,
        actorName: found.fullName,
        branchId: found.branchId,
        fromStatus: null,
        toStatus: null,
        summary: `Password reset completed via one-time code for ${found.employeeId}.`,
        metadata: { requestId: String(pending.id), revokedSessions: Number(revoked.changes ?? 0) },
        createdAt: nowIso,
      });

      this.db.exec('COMMIT');
      return {
        reset: true,
        revokedSessions: Number(revoked.changes ?? 0),
      };
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  getProfile(userId: string): ProfileResponse {
    const user = this.getUserById(userId);
    if (!user) throw new GateError('User profile not found.', 404);

    const activeRow = this.db
      .prepare('SELECT COUNT(*) AS count FROM sessions WHERE user_id = ? AND revoked_at IS NULL AND expires_at > ?')
      .get(userId, new Date().toISOString()) as Record<string, unknown> | undefined;

    const stats = this.computeRoleStats(user);
    return {
      user,
      stats,
      activeSessions: Number(activeRow?.count ?? 0),
    };
  }

  updateProfile(userId: string, patch: ProfilePatchRequest): ProfileResponse {
    const existing = this.getUserById(userId);
    if (!existing) throw new GateError('User profile not found.', 404);

    let nextLanguage = existing.languageId;
    let nextSound = existing.scanSoundEnabled;
    let nextBranchId = existing.branchId;

    if (patch.languageId !== undefined) {
      if (typeof patch.languageId !== 'string' || !VALID_LANGUAGES.has(patch.languageId)) {
        throw new GateError('Unsupported language. Allowed: en, si, ta.', 400);
      }
      nextLanguage = patch.languageId;
    }
    if (patch.scanSoundEnabled !== undefined) {
      if (typeof patch.scanSoundEnabled !== 'boolean') {
        throw new GateError('scanSoundEnabled must be a boolean.', 400);
      }
      nextSound = patch.scanSoundEnabled;
    }
    if (patch.branchId !== undefined) {
      const branch = this.getBranch(patch.branchId);
      if (!branch) throw new GateError('Selected branch was not found.', 400);
      nextBranchId = branch.id;
    }

    const nowIso = new Date().toISOString();
    this.db
      .prepare('UPDATE users SET language_id = ?, scan_sound_enabled = ?, branch_id = ?, updated_at = ? WHERE id = ?')
      .run(nextLanguage, nextSound ? 1 : 0, nextBranchId, nowIso, userId);

    return this.getProfile(userId);
  }

  private computeRoleStats(user: AuthUser): ProfileResponse['stats'] {
    const todayPrefix = new Date().toISOString().slice(0, 10);
    const weekAgoIso = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const monthAgoIso = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();

    const counts = this.db
      .prepare(`
        SELECT
          SUM(CASE WHEN status = 'in-transit' THEN 1 ELSE 0 END) AS in_transit,
          SUM(CASE WHEN status = 'arrived' THEN 1 ELSE 0 END) AS arrived,
          SUM(CASE WHEN status = 'received' THEN 1 ELSE 0 END) AS received,
          SUM(CASE WHEN status = 'flagged' THEN 1 ELSE 0 END) AS flagged,
          SUM(CASE WHEN created_at >= ? THEN 1 ELSE 0 END) AS created_month,
          SUM(CASE WHEN substr(created_at, 1, 10) = ? THEN 1 ELSE 0 END) AS created_today,
          COUNT(*) AS total
        FROM shipment_records
        WHERE status != 'voided'
      `)
      .get(monthAgoIso, todayPrefix) as Record<string, unknown> | undefined;

    const openDiscRow = this.db
      .prepare("SELECT COUNT(*) AS count FROM discrepancies WHERE status IN ('open', 'investigating')")
      .get() as Record<string, unknown> | undefined;

    const inTransit = Number(counts?.in_transit ?? 0);
    const arrived = Number(counts?.arrived ?? 0);
    const received = Number(counts?.received ?? 0);
    const openDiscrepancies = Number(openDiscRow?.count ?? 0);
    const flagged = Math.max(Number(counts?.flagged ?? 0), openDiscrepancies);
    const createdToday = Number(counts?.created_today ?? 0);
    const createdMonth = Number(counts?.created_month ?? 0);

    if (user.role === 'dispatch') {
      return {
        primary: { label: 'Dispatches', value: createdToday },
        secondary: { label: 'This month', value: createdMonth },
        flagged: { label: 'Flagged', value: flagged },
      };
    }
    if (user.role === 'receiving') {
      const branchScope = user.branchId !== 'all-branches' ? user.branchId : null;
      const recvCounts = branchScope
        ? (this.db
            .prepare(`
              SELECT
                SUM(CASE WHEN status = 'arrived' THEN 1 ELSE 0 END) AS arrived_ready,
                SUM(CASE WHEN status = 'received' AND updated_at >= ? THEN 1 ELSE 0 END) AS received_week,
                SUM(CASE WHEN status = 'flagged' THEN 1 ELSE 0 END) AS branch_flagged
              FROM shipment_records
              WHERE destination_branch_id = ? AND status != 'voided'
            `)
            .get(weekAgoIso, branchScope) as Record<string, unknown> | undefined)
        : undefined;
      return {
        primary: { label: 'Arrived today', value: Number(recvCounts?.arrived_ready ?? arrived) },
        secondary: { label: 'This week', value: Number(recvCounts?.received_week ?? received) },
        flagged: { label: 'Flagged', value: Number(recvCounts?.branch_flagged ?? flagged) },
      };
    }
    if (user.role === 'manager') {
      return {
        primary: { label: 'In transit', value: inTransit },
        secondary: { label: 'Received', value: received },
        flagged: { label: 'Open issues', value: flagged },
      };
    }

    // Gate Security: count real gate scans from shared scans table (or audit_events fallback).
    const hasScansTable = Boolean(
      this.db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'scans'").get(),
    );
    let scansToday = 0;
    let scansThisWeek = 0;
    if (hasScansTable) {
      const scanRows = this.db.prepare('SELECT result FROM scans').all() as { result?: string }[];
      for (const row of scanRows) {
        if (!row.result) continue;
        try {
          const parsed = JSON.parse(row.result) as { recordedAt?: string };
          if (!parsed.recordedAt) continue;
          if (parsed.recordedAt.slice(0, 10) === todayPrefix) scansToday += 1;
          if (parsed.recordedAt >= weekAgoIso) scansThisWeek += 1;
        } catch {
          // Ignore malformed legacy scan row.
        }
      }
    } else {
      const gateAudits = this.db
        .prepare(`
          SELECT
            SUM(CASE WHEN substr(created_at, 1, 10) = ? THEN 1 ELSE 0 END) AS today_count,
            SUM(CASE WHEN created_at >= ? THEN 1 ELSE 0 END) AS week_count
          FROM audit_events
          WHERE event_type IN ('gate_exit', 'gate_entry')
        `)
        .get(todayPrefix, weekAgoIso) as Record<string, unknown> | undefined;
      scansToday = Number(gateAudits?.today_count ?? 0);
      scansThisWeek = Number(gateAudits?.week_count ?? 0);
    }

    return {
      primary: { label: 'Scans today', value: scansToday },
      secondary: { label: 'This week', value: scansThisWeek },
      flagged: { label: 'Flagged', value: flagged },
    };
  }

  private insertAuditEventRow(input: {
    shipmentId: string | null;
    eventType: AuditEventType;
    actorId: string;
    actorName: string;
    branchId: string | null;
    fromStatus: ShipmentStatus | null;
    toStatus: ShipmentStatus | null;
    summary: string;
    metadata: Record<string, unknown>;
    createdAt: string;
  }): AuditEvent {
    const id = randomId('evt');
    this.db
      .prepare(`
        INSERT INTO audit_events (
          id, shipment_id, event_type, actor_id, actor_name, branch_id,
          from_status, to_status, summary, metadata_json, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        id,
        input.shipmentId,
        input.eventType,
        input.actorId,
        input.actorName,
        input.branchId,
        input.fromStatus,
        input.toStatus,
        input.summary,
        JSON.stringify(input.metadata),
        input.createdAt,
      );
    return { id, ...input };
  }

  logAuditEvent(input: {
    shipmentId?: string | null;
    eventType: AuditEventType;
    actorId: string;
    actorName: string;
    branchId?: string | null;
    fromStatus?: ShipmentStatus | null;
    toStatus?: ShipmentStatus | null;
    summary: string;
    metadata?: Record<string, unknown>;
    createdAt?: string;
  }): AuditEvent {
    return this.insertAuditEventRow({
      shipmentId: input.shipmentId ?? null,
      eventType: input.eventType,
      actorId: input.actorId,
      actorName: input.actorName,
      branchId: input.branchId ?? null,
      fromStatus: input.fromStatus ?? null,
      toStatus: input.toStatus ?? null,
      summary: input.summary,
      metadata: input.metadata ?? {},
      createdAt: input.createdAt ?? new Date().toISOString(),
    });
  }

  listAuditEvents(shipmentId?: string, limit = 100): AuditEvent[] {
    const safeLimit = Math.max(1, Math.min(200, Math.floor(limit)));
    if (shipmentId) {
      return this.db
        .prepare('SELECT * FROM audit_events WHERE shipment_id = ? ORDER BY created_at ASC, id ASC LIMIT ?')
        .all(shipmentId.trim().toUpperCase(), safeLimit)
        .map((row) => mapAuditRow(row as Record<string, unknown>));
    }
    return this.db
      .prepare('SELECT * FROM audit_events ORDER BY created_at DESC, id DESC LIMIT ?')
      .all(safeLimit)
      .map((row) => mapAuditRow(row as Record<string, unknown>));
  }

  health(): HealthResponse {
    const tableRow = this.db
      .prepare("SELECT COUNT(*) AS count FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")
      .get() as Record<string, unknown> | undefined;
    const userRow = this.db.prepare('SELECT COUNT(*) AS count FROM users').get() as Record<string, unknown> | undefined;
    const branchRow = this.db.prepare('SELECT COUNT(*) AS count FROM branches').get() as Record<string, unknown> | undefined;
    return {
      status: 'ok',
      service: 'trendypass-api',
      timestamp: new Date().toISOString(),
      database: {
        connected: true,
        schemaVersion: CORE_SCHEMA_VERSION,
        tables: Number(tableRow?.count ?? 0),
        users: Number(userRow?.count ?? 0),
        branches: Number(branchRow?.count ?? 0),
      },
    };
  }
}

let coreDatabase: CoreDatabase | undefined;

export function getCoreDatabase(): CoreDatabase {
  if (!coreDatabase) {
    // Share the active GateDatabase SQLite handle so WAL transactions stay on one connection.
    const gateDb = getGateDatabase();
    coreDatabase = new CoreDatabase(gateDb.getConnection(), shouldSeedSampleData());
  }
  return coreDatabase;
}

export function createStandaloneCoreDatabase(path?: string, seed = true): CoreDatabase {
  return new CoreDatabase(path ?? resolve(process.env.GATE_DATABASE_PATH || '.data/gate.sqlite'), seed);
}

export function setCoreDatabaseForTests(db: CoreDatabase | undefined): void {
  coreDatabase = db;
}
