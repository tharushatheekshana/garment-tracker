import type { ChipStatus } from '@/components/status-chip';

export type DispatchSizeBreakdown = {
  XS: number;
  S: number;
  M: number;
  L: number;
  XL: number;
};

export type DispatchTransfer = {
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
  officerName: string;
  gateStatus: string;
  thermalPrintStatus: string;
  signedHash: string;
  signedUrl: string;
  status: ChipStatus;
  statusLabel: string;
  filterBucket: 'at_gate' | 'in_transit' | 'flagged' | 'received';
  listSubtitle: string;
  homeSubtitle: string;
};

export type OfflineDispatchItem = {
  id: string;
  routeSummary: string;
  status: 'queued' | 'synced';
  statusLabel: string;
};

// shortcut: static sample dispatches matching the Figma mocks; replace with the dispatch API.
export const DISPATCH_TRANSFERS: readonly DispatchTransfer[] = [
  {
    id: 'TRF-2610-0421',
    origin: 'Sewing – Biyagama',
    destination: 'Embroidery Sub. – Biyagama',
    destinationShort: 'Embroidery Sub.',
    styleNo: 'ST-7804',
    colour: 'Charcoal',
    pieces: 600,
    bundles: 12,
    sizes: { XS: 60, S: 120, M: 200, L: 140, XL: 80 },
    vehicleReg: 'WP NB-7810',
    driverName: 'Kamal Silva',
    driverPhone: '071 845 2290',
    createdAt: 'Created today · 10:58 · Sachini',
    officerName: 'Sachini',
    gateStatus: 'Waiting at Main Gate exit',
    thermalPrintStatus: '2 copies printed · 10:59',
    signedHash: 'hash c42d...9a1b',
    signedUrl: 'trendypass.app/p/0421?sig=c42d',
    status: 'neutral',
    statusLabel: 'Awaiting exit',
    filterBucket: 'at_gate',
    listSubtitle: '→ Embroidery Sub. · 600 pcs · 10:58',
    homeSubtitle: '→ Embroidery Sub. · WP NB-7810 · 600 pcs',
  },
  {
    id: 'TRF-2610-0419',
    origin: 'Sewing – Biyagama',
    destination: 'Finishing Plant – Kandy',
    destinationShort: 'Finishing Kandy',
    styleNo: 'ST-7792',
    colour: 'Olive',
    pieces: 1240,
    bundles: 25,
    sizes: { XS: 120, S: 280, M: 420, L: 280, XL: 140 },
    vehicleReg: 'WP LH-2290',
    driverName: 'Ruwan Bandara',
    driverPhone: '076 309 8841',
    createdAt: 'Created today · 10:12 · Sachini',
    officerName: 'Sachini',
    gateStatus: 'Departed Main Gate · 10:24',
    thermalPrintStatus: '2 copies printed · 10:13',
    signedHash: 'hash e78a...3f10',
    signedUrl: 'trendypass.app/p/0419?sig=e78a',
    status: 'info',
    statusLabel: 'In transit',
    filterBucket: 'in_transit',
    listSubtitle: '→ Finishing Kandy · 1,240 pcs · 10:12',
    homeSubtitle: '→ Finishing Kandy · WP LH-2290 · 1,240 pcs',
  },
  {
    id: 'TRF-2610-0418',
    origin: 'Sewing – Biyagama',
    destination: 'Washing Plant – Katunayake',
    destinationShort: 'Washing – Katunayake',
    styleNo: 'ST-7781',
    colour: 'Navy',
    pieces: 1500,
    bundles: 30,
    sizes: { XS: 150, S: 350, M: 500, L: 350, XL: 150 },
    vehicleReg: 'WP LB-4521',
    driverName: 'Nimal Perera',
    driverPhone: '077 123 4567',
    createdAt: 'Created today · 09:38 · Sachini',
    officerName: 'Sachini',
    gateStatus: 'Discrepancy flagged · Short 20 pcs',
    thermalPrintStatus: '2 copies printed · 09:39',
    signedHash: 'hash a91f...7c2e',
    signedUrl: 'trendypass.app/p/0418?sig=a91f',
    status: 'danger',
    statusLabel: 'Short 20',
    filterBucket: 'flagged',
    listSubtitle: '→ Washing Plant · 1,480/1,500 · 09:38',
    homeSubtitle: '→ Washing Plant · WP LB-4521 · 1,480/1,500',
  },
  {
    id: 'TRF-2610-0416',
    origin: 'Sewing – Biyagama',
    destination: 'Embroidery Sub. – Biyagama',
    destinationShort: 'Embroidery Sub.',
    styleNo: 'ST-7760',
    colour: 'Ivory',
    pieces: 600,
    bundles: 12,
    sizes: { XS: 50, S: 130, M: 220, L: 130, XL: 70 },
    vehicleReg: 'WP NB-7810',
    driverName: 'Kamal Silva',
    driverPhone: '071 845 2290',
    createdAt: 'Created today · 08:50 · Sachini',
    officerName: 'Sachini',
    gateStatus: 'Departed Main Gate · 09:04',
    thermalPrintStatus: '2 copies printed · 08:51',
    signedHash: 'hash 91bc...4d2a',
    signedUrl: 'trendypass.app/p/0416?sig=91bc',
    status: 'info',
    statusLabel: 'In transit',
    filterBucket: 'in_transit',
    listSubtitle: '→ Embroidery Sub. · 600 pcs · 08:50',
    homeSubtitle: '→ Embroidery Sub. · WP NB-7810 · 600 pcs',
  },
  {
    id: 'TRF-2610-0414',
    origin: 'Sewing – Biyagama',
    destination: 'Washing Plant – Katunayake',
    destinationShort: 'Washing Plant',
    styleNo: 'ST-7745',
    colour: 'Crimson',
    pieces: 900,
    bundles: 18,
    sizes: { XS: 90, S: 210, M: 300, L: 200, XL: 100 },
    vehicleReg: 'WP LB-4521',
    driverName: 'Nimal Perera',
    driverPhone: '077 123 4567',
    createdAt: 'Created yesterday · 16:40 · Sachini',
    officerName: 'Sachini',
    gateStatus: 'Received in full · 900/900',
    thermalPrintStatus: '2 copies printed · Yesterday',
    signedHash: 'hash 3f01...8e9c',
    signedUrl: 'trendypass.app/p/0414?sig=3f01',
    status: 'success',
    statusLabel: 'Received',
    filterBucket: 'received',
    listSubtitle: '→ Washing Plant · 900/900 · Yesterday',
    homeSubtitle: '→ Washing Plant · WP LB-4521 · 900 pcs',
  },
];

export const OFFLINE_DISPATCH_QUEUE: readonly OfflineDispatchItem[] = [
  {
    id: 'TRF-LOCAL-0423',
    routeSummary: 'To Washing Plant · WP LB-4521 · 1,200 pcs · 14:04',
    status: 'queued',
    statusLabel: 'Queued',
  },
  {
    id: 'TRF-LOCAL-0422',
    routeSummary: 'To Embroidery Sub. · WP NB-7810 · 450 pcs · 13:58',
    status: 'queued',
    statusLabel: 'Queued',
  },
  {
    id: 'TRF-2610-0421',
    routeSummary: 'To Embroidery Sub. · WP NB-7810 · 600 pcs · 13:51',
    status: 'synced',
    statusLabel: 'Synced',
  },
  {
    id: 'TRF-2610-0420',
    routeSummary: 'To Finishing Kandy · WP LH-2290 · 900 pcs · 13:40',
    status: 'synced',
    statusLabel: 'Synced',
  },
];

export const DEFAULT_DISPATCH_TRANSFER = DISPATCH_TRANSFERS[2]; // TRF-2610-0418

export function findDispatchTransfer(id?: string | string[]): DispatchTransfer {
  const normalized = (Array.isArray(id) ? id[0] : id)?.trim().toUpperCase();
  if (!normalized) return DEFAULT_DISPATCH_TRANSFER;
  return DISPATCH_TRANSFERS.find((item) => item.id === normalized) ?? {
    ...DEFAULT_DISPATCH_TRANSFER,
    id: normalized,
  };
}
