import type { ChipStatus } from '@/components/status-chip';

export type ReceivingStat = {
  id: string;
  label: string;
  value: number;
  danger?: boolean;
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
};

export const RECEIVING_OFFICER = {
  plantContext: 'Receiving · Washing Plant Katunayake',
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
    initialCount: 1500,
  },
];

export const DEFAULT_RECEIVING_TRANSFER = INCOMING_TRANSFERS[0];
export const DEFAULT_CONFIRMED_TRANSFER = INCOMING_TRANSFERS[1];

export function findReceivingTransfer(
  id?: string | string[],
  fallback: ReceivingTransfer = DEFAULT_RECEIVING_TRANSFER,
): ReceivingTransfer {
  const normalized = (Array.isArray(id) ? id[0] : id)?.trim().toUpperCase();
  if (!normalized) return fallback;

  const existing = INCOMING_TRANSFERS.find((transfer) => transfer.id === normalized);
  if (existing) return existing;

  return {
    ...fallback,
    id: normalized,
  };
}
