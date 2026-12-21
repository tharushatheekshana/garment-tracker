import type { ChipStatus } from '@/components/status-chip';
import type { ShipmentStatus } from '@/types/gate';

export type ReceivingFilter = 'all' | 'arriving' | 'flagged' | 'expected' | 'received';

export type ReceivingCustodyStep = {
  eventType: string;
  title: string;
  subtitle: string;
  timestamp: string;
  tone: 'default' | 'info' | 'danger' | 'success';
};

export type ReceivingDiscrepancyDto = {
  id: string;
  shipmentId: string;
  declaredPieces: number;
  receivedPieces: number;
  delta: number;
  remark: string;
  likelyCause: string | null;
  status: 'open' | 'investigating' | 'resolved' | 'escalated';
  reportedBy: string | null;
  createdAt: string;
  loggedAtStamp: string;
};

export type ReceivingShipmentDto = {
  id: string;
  originBranchId: string;
  originBranchName: string;
  originShortName: string;
  destinationBranchId: string;
  destinationBranchName: string;
  destinationShortName: string;
  styleNo: string;
  colour: string;
  vehiclePlate: string;
  driverName: string;
  declaredPieces: number;
  receivedPieces: number | null;
  bundles: number;
  sealNumber: string | null;
  status: ShipmentStatus;
  statusChipLabel: string;
  statusChipTone: ChipStatus;
  statusChipDot: boolean;
  subtitle: string;
  featuredRouteLine: string;
  featuredManifestLine: string;
  expectedArrivalAt: string | null;
  departedAt: string | null;
  arrivedAt: string | null;
  receivedAt: string | null;
  inTransitDuration: string;
  transitTimeShort: string;
  etaTimeShort: string;
  exitedTimeShort: string;
  arrivedStamp: string;
  isOverdue: boolean;
  overdueMinutes: number;
  discrepancy: ReceivingDiscrepancyDto | null;
  custody: ReceivingCustodyStep[];
};

export type ReceivingShiftSummary = {
  expected: number;
  arrived: number;
  received: number;
  flagged: number;
  totalToday: number;
};

export type ReceivingShipmentsResponse = {
  branch: {
    id: string;
    code: string;
    name: string;
    shortName: string;
  };
  summary: ReceivingShiftSummary;
  filters: {
    all: number;
    arriving: number;
    flagged: number;
  };
  featured: ReceivingShipmentDto | null;
  shipments: ReceivingShipmentDto[];
};

export type ConfirmReceiptRequest = {
  countedPieces: number;
};

export type ConfirmReceiptResponse = {
  shipment: ReceivingShipmentDto;
  confirmedAt: string;
  arrivedStamp: string;
  transitTimeShort: string;
  auditEventId: string;
};

export type ReportDiscrepancyRequest = {
  countedPieces: number;
  remark?: string;
  likelyCause?: string;
};

export type ReportDiscrepancyResponse = {
  discrepancy: ReceivingDiscrepancyDto;
  shipment: ReceivingShipmentDto;
  alertIds: string[];
  auditEventId: string;
  holdBay: string;
};
