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
  },
  {
    id: 'TRF-2610-0420',
    subtitle: '← Sewing Biyagama · ETA 12:05 · 1,800 pcs',
    status: 'info',
    statusLabel: 'In transit',
  },
  {
    id: 'TRF-2610-0409',
    subtitle: '← Sewing Biyagama · 1,500/1,500 · 09:20',
    status: 'success',
    statusLabel: 'Received',
  },
];
