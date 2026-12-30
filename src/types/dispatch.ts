import type { ChipStatus } from '@/components/status-chip';

export type DispatchSizeBreakdown = {
  XS: number;
  S: number;
  M: number;
  L: number;
  XL: number;
};

export type DispatchFilterBucket = 'at_gate' | 'in_transit' | 'flagged' | 'received' | 'voided';

export type MasterBranch = {
  id: string;
  name: string;
  shortName: string;
  code: string;
};

export type MasterStyle = {
  id: string;
  styleNo: string;
  name: string;
  colour: string;
  swatchColor: string;
};

export type MasterVehicle = {
  id: string;
  reg: string;
  type: string;
  capacityPcs: number;
};

export type MasterDriver = {
  id: string;
  name: string;
  phone: string;
  nic: string;
};

export type MasterAssignee = {
  id: string;
  name: string;
  role: string;
  phone: string;
  branchId: string;
};

export type MasterDataResponse = {
  branches: MasterBranch[];
  styles: MasterStyle[];
  vehicles: MasterVehicle[];
  drivers: MasterDriver[];
  assignees: MasterAssignee[];
};

export type DispatchRecord = {
  id: string;
  origin: string;
  destination: string;
  destinationShort: string;
  styleNo: string;
  colour: string;
  pieces: number;
  bundles: number;
  sizes: DispatchSizeBreakdown;
  vehicleReg: string;
  driverName: string;
  driverPhone: string;
  createdAt: string;
  createdAtIso: string;
  officerName: string;
  gateStatus: string;
  thermalPrintStatus: string;
  passToken: string;
  signedHash: string;
  signedUrl: string;
  status: ChipStatus;
  statusLabel: string;
  filterBucket: DispatchFilterBucket;
  listSubtitle: string;
  homeSubtitle: string;
  cancelReason?: string | null;
  cancelNote?: string | null;
  voidedAt?: string | null;
};

export type DispatchSummary = {
  total: number;
  created: number;
  atGate: number;
  inTransit: number;
  flagged: number;
  received: number;
  voided: number;
};

export type DispatchListResponse = {
  dispatches: DispatchRecord[];
  summary: DispatchSummary;
};

export type CreateDispatchInput = {
  destination: string;
  destinationShort?: string;
  origin?: string;
  styleNo: string;
  colour: string;
  sizes: DispatchSizeBreakdown;
  bundles: number;
  vehicleReg: string;
  driverName: string;
  driverPhone?: string;
  officerName?: string;
};

export type UpdateDispatchInput = Partial<CreateDispatchInput> & {
  id?: string;
};

export type CancelDispatchInput = {
  reason: string;
  note?: string;
  officerId?: string;
};

export type PrintDispatchInput = {
  copies: number;
  printerName: string;
  officerId?: string;
};

export type PrintJobRecord = {
  id: string;
  transferId: string;
  copies: number;
  printerName: string;
  officerId: string;
  printedAt: string;
};

export type NotifyDispatchInput = {
  channel: 'whatsapp' | 'sms' | 'in_app';
  recipient: string;
  officerId?: string;
};

export type NotifyDispatchResponse = {
  notificationId: string;
  transferId: string;
  channel: 'whatsapp' | 'sms' | 'in_app';
  recipient: string;
  signedUrl: string;
  passToken: string;
  sentAt: string;
};

export type OfflineSyncQueueItem = {
  clientId: string;
  transferId: string;
  routeSummary: string;
  status: 'queued' | 'synced';
  statusLabel: string;
  syncedAt: string | null;
};

export type OfflineSyncInputItem = {
  clientId: string;
  destination: string;
  destinationShort?: string;
  styleNo: string;
  colour: string;
  sizes: DispatchSizeBreakdown;
  bundles: number;
  vehicleReg: string;
  driverName: string;
  driverPhone?: string;
  createdAtIso?: string;
};

export type OfflineSyncResponse = {
  syncedCount: number;
  synced: DispatchRecord[];
  queue: OfflineSyncQueueItem[];
  lastSyncedAt: string;
};

export type PassDetailResponse = {
  transferId: string;
  valid: boolean;
  status: string;
  passToken: string | null;
  signedHash: string;
  signedUrl: string;
  expiresAt: string | null;
  dispatch: DispatchRecord | null;
};

export type OfficerAlertFilter = 'all' | 'unread' | 'synced';

export type OfficerAlertRecord = {
  id: string;
  transferId: string;
  chipLabel: string;
  status: Extract<ChipStatus, 'danger' | 'warning' | 'info' | 'success'>;
  timeAgo: string;
  summary: string;
  details: string;
  unread: boolean;
  synced: boolean;
  showActions?: boolean;
  supervisorName: string;
  supervisorRole: string;
  supervisorPhone: string;
  createdAt: string;
  readAt: string | null;
};

export type OfficerAlertsSummary = {
  total: number;
  unread: number;
  synced: number;
};

export type OfficerAlertsResponse = {
  alerts: OfficerAlertRecord[];
  summary: OfficerAlertsSummary;
};
