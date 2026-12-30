export type ShipmentStatus =
  | 'in-transit'
  | 'arrived'
  | 'received'
  | 'flagged'
  | 'awaiting-exit'
  | 'voided';

export type ScanMode = 'exit' | 'entry';

export type ScanRejectionReason =
  | 'already-exited'
  | 'already-arrived'
  | 'not-in-transit'
  | 'voided-pass'
  | 'invalid-pass'
  | 'vehicle-mismatch'
  | 'seal-mismatch';

export type Shipment = {
  id: string;
  from: string;
  to: string;
  destination: string;
  vehicle: string;
  pieces: number;
  bundles: number;
  style: string;
  departed: string;
  expectedArrival: string;
  gate: string;
  status: ShipmentStatus;
  subtitle?: string;
  arrivedAt?: string;
  voidedAt?: string;
  sealNumber?: string;
  driverName?: string;
  entryGate?: string;
};

export type ShipmentSummary = { total: number; inTransit: number; received: number; flagged: number };
export type ShipmentList = { shipments: Shipment[]; summary: ShipmentSummary };

export type ScanRequest = {
  id: string;
  token: string;
  vehicle: string;
  scannedAt: string;
  mode?: ScanMode;
  sealNumber?: string;
  sealIntact?: boolean;
  gate?: string;
};

export type ScanResult = {
  scanId: string;
  transferId: string;
  mode?: ScanMode;
  outcome: 'released' | 'admitted' | 'rejected';
  signature: 'valid' | 'invalid';
  reason?: ScanRejectionReason;
  vehicle: string;
  firstExit?: string;
  arrivedAt?: string;
  sealVerified?: boolean;
  shipment?: Shipment;
  recordedAt: string;
  notificationRecorded: boolean;
};

export type QueuedScan = ScanRequest & {
  transferId: string;
  kind: 'Exit' | 'Entry';
  quantity: string;
  status: 'pending' | 'synced';
  result?: ScanResult;
};

export type QueueData = {
  version: 1;
  scans: QueuedScan[];
  syncedToday: number;
  syncDay: string;
  lastUpload: string | null;
};

export type GateConfig = { supervisorPhone: string | null; sampleData: boolean };

export type DemoPassSample = {
  transferId: string;
  token: string;
  vehicle: string;
  sealNumber?: string;
};

export type DemoPassesResponse = {
  fresh: DemoPassSample;
  exited: DemoPassSample;
  inTransit: DemoPassSample;
  voided: DemoPassSample;
};

export type ManualLookupAuditEntry = {
  id: string;
  transferId: string;
  officerId: string;
  mode: ScanMode;
  found: boolean;
  shipmentStatus: ShipmentStatus | null;
  reason: string;
  createdAt: string;
};

export type ManualLookupResponse = {
  transferId: string;
  found: boolean;
  shipment?: Shipment;
  passToken?: string;
  audit: ManualLookupAuditEntry;
};

export type GateSummary = {
  day: string;
  outToday: number;
  inToday: number;
  flagged: number;
  rejectedToday: number;
  manualLookupsToday: number;
  pendingNotifications: number;
  totals: {
    total: number;
    awaitingExit: number;
    inTransit: number;
    arrived: number;
    received: number;
    flagged: number;
    voided: number;
  };
};

export type NotificationChannel = 'push' | 'sms' | 'email';
export type NotificationKind =
  | 'receiving-gate'
  | 'receiving-bay'
  | 'security-alert'
  | 'supervisor-audit';
export type NotificationStatus = 'pending' | 'processing' | 'delivered' | 'failed';

export type NotificationRecord = {
  id: string;
  eventId: string;
  kind: NotificationKind;
  channel: NotificationChannel;
  recipient: string;
  subject: string;
  body: string;
  payload: Record<string, unknown>;
  status: NotificationStatus;
  attempts: number;
  maxAttempts: number;
  nextAttemptAt: string;
  lastError: string | null;
  providerMessageId: string | null;
  createdAt: string;
  deliveredAt: string | null;
};

export type NotificationSummary = {
  total: number;
  pending: number;
  processing: number;
  delivered: number;
  failed: number;
};

export type NotificationDeliveryReport = {
  claimed: number;
  delivered: number;
  retried: number;
  failed: number;
  processedIds: string[];
};
