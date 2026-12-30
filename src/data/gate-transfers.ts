import type { ChipStatus } from '@/components/status-chip';

export type GateTransfer = {
  id: string;
  originShort: string;
  destinationShort: string;
  destinationFull: string;
  destinationUnit: string;
  pieces: number;
  bundles: number;
  vehicleReg: string;
  driverName: string;
  gateName: string;
  entryGateName: string;
  entryExitSummary: string;
  sealNumber: string;
  status: ChipStatus;
  statusLabel: string;
  homeSubtitle: string;
  departedDefault: string;
  expectedArrival: string;
};

// shortcut: static sample transfers matching the Figma mocks; replace with the gate API.
export const GATE_TRANSFERS: readonly GateTransfer[] = [
  {
    id: 'TRF-2610-0418',
    originShort: 'Sewing – Biyagama',
    destinationShort: 'Washing – Katunayake',
    destinationFull: 'Washing Plant – Katunayake',
    destinationUnit: 'Washing Plant',
    pieces: 1500,
    bundles: 30,
    vehicleReg: 'WP LB-4521',
    driverName: 'Nimal Perera',
    gateName: 'Main Gate · Sewing Plant',
    entryGateName: 'Main Gate · Washing Plant',
    entryExitSummary: 'Exited Biyagama · 09:41 · 1h 43m ago',
    sealNumber: '8841',
    status: 'info',
    statusLabel: 'In transit',
    homeSubtitle: '→ Washing Plant · WP-4521 · 1,500 pcs',
    departedDefault: '09:41:12 · 28 Oct',
    expectedArrival: '11:20',
  },
  {
    id: 'TRF-2610-0415',
    originShort: 'Embroidery – Biyagama',
    destinationShort: 'Sewing – Biyagama',
    destinationFull: 'Sewing Plant – Biyagama',
    destinationUnit: 'Sewing Plant',
    pieces: 800,
    bundles: 16,
    vehicleReg: 'LH-8890',
    driverName: 'Kasun Silva',
    gateName: 'Main Gate · Sewing Plant',
    entryGateName: 'Main Gate · Sewing Plant',
    entryExitSummary: 'Exited Embroidery · 08:15 · 1h 15m ago',
    sealNumber: '8812',
    status: 'success',
    statusLabel: 'Received',
    homeSubtitle: '← Embroidery Sub. · LH-8890 · 800 pcs',
    departedDefault: '08:15:40 · 28 Oct',
    expectedArrival: '09:30',
  },
  {
    id: 'TRF-2610-0409',
    originShort: 'Washing – Katunayake',
    destinationShort: 'Sewing – Biyagama',
    destinationFull: 'Sewing Plant – Biyagama',
    destinationUnit: 'Sewing Plant',
    pieces: 1480,
    bundles: 30,
    vehicleReg: 'CAB-1123',
    driverName: 'Ruwan Bandara',
    gateName: 'Main Gate · Sewing Plant',
    entryGateName: 'Main Gate · Sewing Plant',
    entryExitSummary: 'Exited Katunayake · 07:50 · 1h 20m ago',
    sealNumber: '8794',
    status: 'danger',
    statusLabel: 'Short 20',
    homeSubtitle: '← Washing Plant · CAB-1123 · 1,480/1,500',
    departedDefault: '07:50:05 · 28 Oct',
    expectedArrival: '09:10',
  },
];

export const DEFAULT_GATE_TRANSFER = GATE_TRANSFERS[0];

export function findGateTransfer(id?: string | string[]): GateTransfer {
  const normalized = (Array.isArray(id) ? id[0] : id)?.trim().toUpperCase();
  if (!normalized) return DEFAULT_GATE_TRANSFER;

  const existing = GATE_TRANSFERS.find((t) => t.id === normalized);
  if (existing) return existing;

  return {
    ...DEFAULT_GATE_TRANSFER,
    id: normalized,
  };
}
