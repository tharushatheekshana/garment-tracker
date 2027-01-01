import type { AppRole } from '@/contexts/role-context';
import type { ShipmentStatus } from '@/types/gate';

export type BranchRecord = {
  id: string;
  code: string;
  name: string;
  shortName: string;
  gateName: string;
  defaultTransitMinutes: number;
  active: boolean;
};

export type AuthUser = {
  id: string;
  employeeId: string;
  fullName: string;
  initials: string;
  role: AppRole;
  roleLabel: string;
  branchId: string;
  branchName: string;
  branchShortName: string;
  stationLabel: string;
  stationValue: string;
  shiftHours: string;
  phone: string;
  languageId: string;
  scanSoundEnabled: boolean;
};

export type AuthSession = {
  id: string;
  userId: string;
  branchId: string;
  deviceLabel: string;
  createdAt: string;
  expiresAt: string;
  revokedAt: string | null;
};

export type AuthContext = {
  user: AuthUser;
  session: AuthSession;
};

export type LoginRequest = {
  employeeId: string;
  password: string;
  branchId?: string;
  deviceLabel?: string;
};

export type LoginResponse = {
  token: string;
  expiresAt: string;
  user: AuthUser;
  session: AuthSession;
};

export type ChangePasswordRequest = {
  currentPassword: string;
  newPassword: string;
};

export type ChangePasswordResponse = {
  updated: true;
  revokedOtherSessions: number;
};

export type ForgotPasswordRequest = {
  employeeId: string;
  branchId: string;
  phone?: string;
};

export type ForgotPasswordResponse = {
  requestId: string;
  employeeId: string;
  branchId: string;
  status: 'pending';
  expiresAt: string;
  message: string;
  /** Returned only in non-production environments so local QA/tests can complete reset-with-code. */
  devResetCode?: string;
};

export type ResetWithCodeRequest = {
  employeeId: string;
  code: string;
  newPassword: string;
};

export type ResetWithCodeResponse = {
  reset: true;
  revokedSessions: number;
};

export type ProfileStatItem = {
  label: string;
  value: number;
};

export type ProfileResponse = {
  user: AuthUser;
  stats: {
    primary: ProfileStatItem;
    secondary: ProfileStatItem;
    flagged: ProfileStatItem;
  };
  activeSessions: number;
};

export type ProfilePatchRequest = {
  languageId?: string;
  scanSoundEnabled?: boolean;
  branchId?: string;
};

export type AuditEventType =
  | 'dispatched'
  | 'edited'
  | 'printed'
  | 'voided'
  | 'gate_exit'
  | 'gate_entry'
  | 'manual_lookup'
  | 'received'
  | 'discrepancy'
  | 'resolved'
  | 'escalated'
  | 'password_changed'
  | 'password_reset_requested'
  | 'password_reset_completed';

export type AuditEvent = {
  id: string;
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
};

export type OverdueEvaluation = {
  isOverdue: boolean;
  overdueMinutes: number;
  expectedArrivalAt: string | null;
};

export type HealthResponse = {
  status: 'ok';
  service: 'trendypass-api';
  timestamp: string;
  database: {
    connected: boolean;
    schemaVersion: number;
    tables: number;
    users: number;
    branches: number;
  };
};
