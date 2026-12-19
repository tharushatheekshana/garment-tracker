import type { ChipStatus } from '@/components/status-chip';

export type ReceivingStat = {
  id: string;
  label: string;
  value: number;
  danger?: boolean;
};

export type IncomingSummaryStat = {
  id: 'expected' | 'received' | 'flagged';
  label: string;
  value: number;
  tone: 'info' | 'success' | 'danger';
};

export type IncomingFilterId = 'all' | 'arriving' | 'flagged';

export type IncomingFilterPill = {
  id: IncomingFilterId;
  label: string;
};

export type FeaturedIncomingShipment = {
  id: string;
  statusLabel: string;
  status: ChipStatus;
  routeLine: string;
  manifestLine: string;
  searchText: string;
  filterTags: readonly IncomingFilterId[];
};

export type IncomingShipmentListItem = {
  id: string;
  subtitle: string;
  status: ChipStatus;
  statusLabel: string;
  statusDot?: boolean;
  countedPieces?: number;
  routeTarget: 'piece-count' | 'discrepancy' | 'receipt-confirmed';
  searchText: string;
  filterTags: readonly IncomingFilterId[];
};

export type ReceivingCustodyInfo = {
  dispatchedBy: string;
  dispatchedPlantShort: string;
  dispatchedTime: string;
  gateOfficer: string;
  gateName: string;
  gateExitTime: string;
  receiverName: string;
  receivedPlantShort: string;
  receivedTimeDefault: string;
};

export type ReceivingTransfer = {
  id: string;
  subtitle: string;
  status: ChipStatus;
  statusLabel: string;
  statusDot?: boolean;
  originPlant: string;
  vehicleReg: string;
  inTransitDuration: string;
  transitTimeShort: string;
  arrivedDefault: string;
  declaredPieces: number;
  initialCount: number;
  custody: ReceivingCustodyInfo;
};

export const RECEIVING_OFFICER = {
  plantContext: 'Receiving · Washing Plant Katunayake',
  plantName: 'Washing Plant Katunayake',
  plantShort: 'Washing Plant · Katunayake',
  greetingName: 'Ruwan',
  initials: 'RS',
  roleLabel: 'Role: Receiving',
} as const;

// shortcut: static shift counters from the Figma mock; replace with the receiving summary API.
export const RECEIVING_STATS: readonly ReceivingStat[] = [
  { id: 'expected', label: 'Expected', value: 4 },
  { id: 'arrived', label: 'Arrived', value: 3 },
  { id: 'flagged', label: 'Flagged', value: 1, danger: true },
];

// shortcut: static daily incoming summary from Figma 34 – Incoming shipments.
export const INCOMING_TOTAL_TODAY = 12;

export const INCOMING_SUMMARY_STATS: readonly IncomingSummaryStat[] = [
  { id: 'expected', label: 'EXPECTED', value: 4, tone: 'info' },
  { id: 'received', label: 'RECEIVED', value: 7, tone: 'success' },
  { id: 'flagged', label: 'FLAGGED', value: 1, tone: 'danger' },
];

export const INCOMING_FILTER_PILLS: readonly IncomingFilterPill[] = [
  { id: 'all', label: 'All · 12' },
  { id: 'arriving', label: 'Arriving · 2' },
  { id: 'flagged', label: 'Flagged · 1' },
];

export const FEATURED_INCOMING_SHIPMENT: FeaturedIncomingShipment = {
  id: 'TRF-2610-0418',
  status: 'info',
  statusLabel: 'Arriving · 5m',
  routeLine: 'From Sewing Biyagama · WP LB-4521 · Exited 09:41',
  manifestLine: '1,500 pcs · 30 bundles · ST-7781',
  searchText: 'trf-2610-0418 sewing biyagama wp lb-4521 st-7781 arriving 1500',
  filterTags: ['all', 'arriving'],
};

export const INCOMING_SHIPMENTS_LIST: readonly IncomingShipmentListItem[] = [
  {
    id: 'TRF-2610-0420',
    subtitle: '← Biyagama · ETA 12:05 · 1,800',
    status: 'info',
    statusLabel: 'In transit',
    statusDot: true,
    routeTarget: 'piece-count',
    searchText: 'trf-2610-0420 biyagama cp-1184 in transit 1800',
    filterTags: ['all', 'arriving'],
  },
  {
    id: 'TRF-2610-0422',
    subtitle: '← Embroidery · ETA 13:15 · 640',
    status: 'neutral',
    statusLabel: 'Scheduled',
    routeTarget: 'piece-count',
    searchText: 'trf-2610-0422 embroidery scheduled 640',
    filterTags: ['all'],
  },
  {
    id: 'TRF-2610-0409',
    subtitle: '← Biyagama · 1,480/1,500 pcs',
    status: 'danger',
    statusLabel: 'Short 20',
    statusDot: true,
    countedPieces: 1480,
    routeTarget: 'discrepancy',
    searchText: 'trf-2610-0409 biyagama wp cab-1123 short 20 flagged 1480 1500',
    filterTags: ['all', 'flagged'],
  },
  {
    id: 'TRF-2610-0406',
    subtitle: '← Biyagama · 1,200/1,200 · 09:20',
    status: 'success',
    statusLabel: 'Received',
    countedPieces: 1200,
    routeTarget: 'receipt-confirmed',
    searchText: 'trf-2610-0406 biyagama received 1200',
    filterTags: ['all'],
  },
];

// shortcut: static incoming transfers from the Figma mock; replace with the receiving queue API.
export const INCOMING_TRANSFERS: readonly ReceivingTransfer[] = [
  {
    id: 'TRF-2610-0418',
    subtitle: '← Sewing Biyagama · ETA 11:20 · 1,500 pcs',
    status: 'info',
    statusLabel: 'Arriving',
    statusDot: true,
    originPlant: 'Sewing – Biyagama',
    vehicleReg: 'WP LB-4521',
    inTransitDuration: '1 h 45 min',
    transitTimeShort: '1h 45m',
    arrivedDefault: '11:26 · 28 Oct',
    declaredPieces: 1500,
    initialCount: 1480,
    custody: {
      dispatchedBy: 'S. Fernando',
      dispatchedPlantShort: 'Sewing Biyagama',
      dispatchedTime: '09:38',
      gateOfficer: 'K. Perera',
      gateName: 'Main Gate',
      gateExitTime: '09:41',
      receiverName: 'R. Silva',
      receivedPlantShort: 'Washing Katunayake',
      receivedTimeDefault: '11:26',
    },
  },
  {
    id: 'TRF-2610-0420',
    subtitle: '← Sewing Biyagama · ETA 12:05 · 1,800 pcs',
    status: 'info',
    statusLabel: 'In transit',
    originPlant: 'Sewing – Biyagama',
    vehicleReg: 'CP-1184',
    inTransitDuration: '1 h 21 min',
    transitTimeShort: '1h 21m',
    arrivedDefault: '12:01 · 28 Oct',
    declaredPieces: 1800,
    initialCount: 1800,
    custody: {
      dispatchedBy: 'S. Fernando',
      dispatchedPlantShort: 'Sewing Biyagama',
      dispatchedTime: '10:36',
      gateOfficer: 'K. Perera',
      gateName: 'Main Gate',
      gateExitTime: '10:40',
      receiverName: 'R. Silva',
      receivedPlantShort: 'Washing Katunayake',
      receivedTimeDefault: '12:01',
    },
  },
  {
    id: 'TRF-2610-0409',
    subtitle: '← Sewing Biyagama · 1,500/1,500 · 09:20',
    status: 'success',
    statusLabel: 'Received',
    originPlant: 'Sewing – Biyagama',
    vehicleReg: 'WP CAB-1123',
    inTransitDuration: '1 h 30 min',
    transitTimeShort: '1h 30m',
    arrivedDefault: '09:20 · 28 Oct',
    declaredPieces: 1500,
    initialCount: 1480,
    custody: {
      dispatchedBy: 'S. Fernando',
      dispatchedPlantShort: 'Sewing Biyagama',
      dispatchedTime: '07:45',
      gateOfficer: 'K. Perera',
      gateName: 'Main Gate',
      gateExitTime: '07:50',
      receiverName: 'R. Silva',
      receivedPlantShort: 'Washing Katunayake',
      receivedTimeDefault: '09:20',
    },
  },
];

const EXTRA_RECEIVING_TRANSFERS: readonly ReceivingTransfer[] = [
  {
    id: 'TRF-2610-0422',
    subtitle: '← Embroidery · ETA 13:15 · 640',
    status: 'neutral',
    statusLabel: 'Scheduled',
    originPlant: 'Embroidery – Biyagama',
    vehicleReg: 'WP NB-7810',
    inTransitDuration: '1 h 10 min',
    transitTimeShort: '1h 10m',
    arrivedDefault: '13:15 · 28 Oct',
    declaredPieces: 640,
    initialCount: 640,
    custody: {
      dispatchedBy: 'S. Fernando',
      dispatchedPlantShort: 'Embroidery Sub.',
      dispatchedTime: '12:00',
      gateOfficer: 'K. Perera',
      gateName: 'Main Gate',
      gateExitTime: '12:05',
      receiverName: 'R. Silva',
      receivedPlantShort: 'Washing Katunayake',
      receivedTimeDefault: '13:15',
    },
  },
  {
    id: 'TRF-2610-0406',
    subtitle: '← Biyagama · 1,200/1,200 · 09:20',
    status: 'success',
    statusLabel: 'Received',
    originPlant: 'Sewing – Biyagama',
    vehicleReg: 'WP LH-2290',
    inTransitDuration: '1 h 15 min',
    transitTimeShort: '1h 15m',
    arrivedDefault: '09:20 · 28 Oct',
    declaredPieces: 1200,
    initialCount: 1200,
    custody: {
      dispatchedBy: 'S. Fernando',
      dispatchedPlantShort: 'Sewing Biyagama',
      dispatchedTime: '08:00',
      gateOfficer: 'K. Perera',
      gateName: 'Main Gate',
      gateExitTime: '08:05',
      receiverName: 'R. Silva',
      receivedPlantShort: 'Washing Katunayake',
      receivedTimeDefault: '09:20',
    },
  },
];

export const DEFAULT_RECEIVING_TRANSFER = INCOMING_TRANSFERS[0];
export const DEFAULT_CONFIRMED_TRANSFER = INCOMING_TRANSFERS[1];

export const DISCREPANCY_REPORT_DEFAULTS = {
  caseId: 'DSP-2610-014',
  loggedAt: '11:27 · 28 Oct',
  remark: '1 bundle missing, seal intact',
  holdBay: 'Receiving Bay B',
} as const;

export function findReceivingTransfer(
  id?: string | string[],
  fallback: ReceivingTransfer = DEFAULT_RECEIVING_TRANSFER,
): ReceivingTransfer {
  const normalized = (Array.isArray(id) ? id[0] : id)?.trim().toUpperCase();
  if (!normalized) return fallback;

  const existing = [...INCOMING_TRANSFERS, ...EXTRA_RECEIVING_TRANSFERS].find(
    (transfer) => transfer.id === normalized,
  );
  if (existing) return existing;

  return {
    ...fallback,
    id: normalized,
  };
}
