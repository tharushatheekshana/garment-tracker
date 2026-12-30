import type { PickerOption } from '@/components/option-picker-modal';
import type { ChipStatus } from '@/components/status-chip';

export type AlertBucket = 'open' | 'investigating' | 'resolved';
export type ManagerShipmentFilter = 'all' | 'in-transit' | 'issues';

export type ManagerShipmentItem = {
  id: string;
  branch: string;
  bucket: 'in-transit' | 'issues' | 'received';
  subtitle: string;
  vehicleReg: string;
  status: ChipStatus;
  statusLabel: string;
  statusDot?: boolean;
  target: 'shipment-detail' | 'investigate';
};

export type ManagerAlert = {
  id: string;
  bucket: AlertBucket;
  branch: string;
  severity: 'danger' | 'warning';
  chipLabel: string;
  timeAgo: string;
  route: string;
  details?: string;
  showActions?: boolean;
  driverName: string;
  driverPhone: string;
  vehicleReg: string;
  kind: 'discrepancy' | 'overdue';
};

export type AttentionItem = {
  id: string;
  subtitle: string;
  status: ChipStatus;
  statusLabel: string;
  statusDot?: boolean;
  target: 'investigate' | 'shipment-detail';
};

export type DiscrepancyCase = {
  id: string;
  dispatched: number;
  received: number;
  deltaLabel: string;
  deltaValue: string;
  defaultCause: string;
  defaultAssigneeId: string;
  timeline: readonly {
    title: string;
    subtitle: string;
    state: 'done' | 'danger-end';
  }[];
};

export type ManagedShipment = {
  id: string;
  routeShort: string;
  statusLabel: string;
  status: ChipStatus;
  progressPercent: number;
  leftTime: string;
  etaSummary: string;
  style: string;
  bundles: number;
  vehicleReg: string;
  driverName: string;
  driverPhone: string;
  timeline: readonly {
    title: string;
    subtitle: string;
    state: 'done' | 'info' | 'pending-end';
  }[];
};

// shortcut: static sample data matching the Figma Logistics Manager mocks; replace with APIs.
export const MANAGER_KPI_ROW_1 = [
  { label: 'In transit', value: '6', subtext: '7,240 pcs on road', route: '/manager/shipments' as const },
  { label: 'Received today', value: '16', subtext: '17,140 pcs', route: '/manager/shipments' as const },
] as const;

export const MANAGER_SHIPMENT_STATS = [
  { label: 'On road', value: '7,240', status: 'info' as const, filter: 'in-transit' as const },
  { label: 'Received', value: '16', status: 'success' as const, filter: 'all' as const },
  { label: 'Issues', value: '3', status: 'danger' as const, filter: 'issues' as const },
] as const;

export const OVERDUE_HIGHLIGHT_SHIPMENT = {
  id: 'TRF-2610-0411',
  branch: 'kandy',
  route: 'Washing Katunayake to Finishing Kandy · CP-6630',
  vehicleReg: 'CP-6630',
  statusLabel: 'Overdue +55m',
  leftSummary: 'Left 08:45 · 1,200 pcs',
  etaSummary: 'Expected 10:35 · 78%',
  progressPercent: 78,
} as const;

export const MANAGER_SHIPMENTS_LIST: readonly ManagerShipmentItem[] = [
  {
    id: 'TRF-2610-0420',
    branch: 'katunayake',
    bucket: 'in-transit',
    subtitle: 'Biyagama → Katunayake · 1,800',
    vehicleReg: 'CP-1184',
    status: 'info',
    statusLabel: 'In transit',
    statusDot: true,
    target: 'shipment-detail',
  },
  {
    id: 'TRF-2610-0418',
    branch: 'katunayake',
    bucket: 'issues',
    subtitle: 'Biyagama → Katunayake · −20 pcs',
    vehicleReg: 'WP LB-4521',
    status: 'danger',
    statusLabel: 'Short −20',
    statusDot: true,
    target: 'investigate',
  },
  {
    id: 'TRF-2610-0416',
    branch: 'ja-ela',
    bucket: 'in-transit',
    subtitle: 'Biyagama → Embroidery · 600',
    vehicleReg: 'WP NB-7810',
    status: 'info',
    statusLabel: 'In transit',
    statusDot: false,
    target: 'shipment-detail',
  },
  {
    id: 'TRF-2610-0415',
    branch: 'biyagama',
    bucket: 'received',
    subtitle: 'Embroidery → Biyagama · 800/800',
    vehicleReg: 'LH-8890',
    status: 'success',
    statusLabel: 'Received',
    statusDot: false,
    target: 'shipment-detail',
  },
  {
    id: 'TRF-2610-0402',
    branch: 'biyagama',
    bucket: 'issues',
    subtitle: 'Ja-Ela → Biyagama · +6 pcs',
    vehicleReg: 'WP NB-7810',
    status: 'danger',
    statusLabel: 'Excess +6',
    statusDot: false,
    target: 'investigate',
  },
];

export const MANAGER_KPI_ROW_2 = [
  { label: 'Open issues', value: '3', subtext: '−26 pcs net', danger: true, route: '/manager/alerts' as const },
  { label: 'On-time', value: '94%', subtext: '1 overdue now', danger: false, route: '/manager/alerts' as const },
] as const;

export const NEEDS_ATTENTION: readonly AttentionItem[] = [
  {
    id: 'TRF-2610-0418',
    subtitle: 'Biyagama → Katunayake · −20 pcs',
    status: 'danger',
    statusLabel: 'Shortage',
    statusDot: true,
    target: 'investigate',
  },
  {
    id: 'TRF-2610-0411',
    subtitle: 'Katunayake → Kandy · +55 min late',
    status: 'warning',
    statusLabel: 'Overdue',
    statusDot: true,
    target: 'shipment-detail',
  },
  {
    id: 'TRF-2610-0402',
    subtitle: 'Ja-Ela → Biyagama · +6 pcs',
    status: 'danger',
    statusLabel: 'Excess',
    statusDot: false,
    target: 'investigate',
  },
];

export const BRANCH_FILTER_OPTIONS: readonly PickerOption[] = [
  { id: 'all', label: 'All branches' },
  { id: 'biyagama', label: 'Sewing Biyagama' },
  { id: 'katunayake', label: 'Washing Katunayake' },
  { id: 'kandy', label: 'Finishing Kandy' },
  { id: 'ja-ela', label: 'Embroidery Sub. · Ja-Ela' },
];

export const MANAGER_ALERTS: readonly ManagerAlert[] = [
  {
    id: 'TRF-2610-0418',
    bucket: 'open',
    branch: 'katunayake',
    severity: 'danger',
    chipLabel: 'Shortage −20',
    timeAgo: '4 min ago',
    route: 'Sewing Biyagama → Washing Katunayake',
    details: 'ST-7781 Navy · 1,480 of 1,500 · WP LB-4521',
    showActions: true,
    driverName: 'Nimal Perera',
    driverPhone: '077 123 4567',
    vehicleReg: 'WP LB-4521',
    kind: 'discrepancy',
  },
  {
    id: 'TRF-2610-0411',
    bucket: 'open',
    branch: 'kandy',
    severity: 'warning',
    chipLabel: 'Overdue +55 min',
    timeAgo: '22 min ago',
    route: 'Washing Katunayake → Finishing Kandy',
    details: 'Expected 10:35 · still in transit · CP-6630',
    driverName: 'R. Jayawardena',
    driverPhone: '071 482 9104',
    vehicleReg: 'CP-6630',
    kind: 'overdue',
  },
  {
    id: 'TRF-2610-0402',
    bucket: 'open',
    branch: 'biyagama',
    severity: 'danger',
    chipLabel: 'Excess +6',
    timeAgo: '1 h ago',
    route: 'Embroidery Sub. → Sewing Biyagama',
    driverName: 'Kasun Silva',
    driverPhone: '071 845 2210',
    vehicleReg: 'WP NB-7810',
    kind: 'discrepancy',
  },
  {
    id: 'TRF-2610-0394',
    bucket: 'investigating',
    branch: 'katunayake',
    severity: 'danger',
    chipLabel: 'Shortage −12',
    timeAgo: '2 h ago',
    route: 'Sewing Biyagama → Washing Katunayake',
    details: 'Assigned to N. Perera · Driver · awaiting recount',
    showActions: true,
    driverName: 'Nimal Perera',
    driverPhone: '077 123 4567',
    vehicleReg: 'WP LB-4521',
    kind: 'discrepancy',
  },
  {
    id: 'TRF-2610-0389',
    bucket: 'investigating',
    branch: 'kandy',
    severity: 'warning',
    chipLabel: 'Overdue +35 min',
    timeAgo: '3 h ago',
    route: 'Washing Katunayake → Finishing Kandy',
    details: 'Traffic delay near Kadawatha · CP-4412',
    driverName: 'A. Bandara',
    driverPhone: '076 309 8841',
    vehicleReg: 'CP-4412',
    kind: 'overdue',
  },
  {
    id: 'TRF-2610-0375',
    bucket: 'resolved',
    branch: 'biyagama',
    severity: 'warning',
    chipLabel: 'Count error',
    timeAgo: 'Yesterday',
    route: 'Embroidery Sub. → Sewing Biyagama',
    details: 'Reconciled 800 of 800 pcs · closed by D. Perera',
    driverName: 'Kasun Silva',
    driverPhone: '071 845 2210',
    vehicleReg: 'LH-8890',
    kind: 'discrepancy',
  },
];

export const LIKELY_CAUSES = ['Lost in transit', 'Count error', 'Data entry'] as const;

export const ASSIGNEE_OPTIONS: readonly PickerOption[] = [
  { id: 'n-perera', label: 'N. Perera · Driver' },
  { id: 'r-silva', label: 'R. Silva · Receiving' },
  { id: 's-fernando', label: 'S. Fernando · Dispatch' },
  { id: 'k-perera', label: 'K. Perera · Gate Security' },
];

const DISCREPANCY_CASES: readonly DiscrepancyCase[] = [
  {
    id: 'TRF-2610-0418',
    dispatched: 1500,
    received: 1480,
    deltaLabel: 'Short',
    deltaValue: '−20',
    defaultCause: 'Lost in transit',
    defaultAssigneeId: 'n-perera',
    timeline: [
      {
        title: 'Dispatched · 1,500 pcs',
        subtitle: 'S. Fernando · Sewing Biyagama · 09:38',
        state: 'done',
      },
      {
        title: 'Gate exit · WP LB-4521',
        subtitle: 'K. Perera · Main Gate · 09:41',
        state: 'done',
      },
      {
        title: 'Received · 1,480 pcs',
        subtitle: 'R. Silva · Washing Katunayake · 11:26',
        state: 'danger-end',
      },
    ],
  },
  {
    id: 'TRF-2610-0402',
    dispatched: 600,
    received: 606,
    deltaLabel: 'Excess',
    deltaValue: '+6',
    defaultCause: 'Count error',
    defaultAssigneeId: 's-fernando',
    timeline: [
      {
        title: 'Dispatched · 600 pcs',
        subtitle: 'P. Kumara · Embroidery Sub. · 08:50',
        state: 'done',
      },
      {
        title: 'Gate exit · WP NB-7810',
        subtitle: 'M. Jayasuriya · Ja-Ela Gate · 08:58',
        state: 'done',
      },
      {
        title: 'Received · 606 pcs',
        subtitle: 'S. Fernando · Sewing Biyagama · 10:22',
        state: 'danger-end',
      },
    ],
  },
];

const MANAGED_SHIPMENTS: readonly ManagedShipment[] = [
  {
    id: 'TRF-2610-0420',
    routeShort: 'Biyagama → Katunayake',
    statusLabel: 'In transit',
    status: 'info',
    progressPercent: 62,
    leftTime: 'Left 10:40',
    etaSummary: 'ETA 12:05 · 62%',
    style: 'ST-7702 Black',
    bundles: 36,
    vehicleReg: 'CP-1184',
    driverName: 'A. Bandara',
    driverPhone: '076 309 8841',
    timeline: [
      {
        title: 'Created · 1,800 pcs',
        subtitle: 'S. Fernando · Dispatch · 10:31',
        state: 'done',
      },
      {
        title: 'Gate exit',
        subtitle: 'K. Perera · Main Gate · 10:40',
        state: 'done',
      },
      {
        title: 'In transit',
        subtitle: 'On schedule · ETA 12:05',
        state: 'info',
      },
      {
        title: 'Arrival & count',
        subtitle: 'Washing Plant – Katunayake',
        state: 'pending-end',
      },
    ],
  },
  {
    id: 'TRF-2610-0411',
    routeShort: 'Katunayake → Kandy',
    statusLabel: 'Overdue',
    status: 'warning',
    progressPercent: 78,
    leftTime: 'Left 08:45',
    etaSummary: 'Expected 10:35 · +55 min',
    style: 'ST-7640 Olive',
    bundles: 24,
    vehicleReg: 'CP-6630',
    driverName: 'R. Jayawardena',
    driverPhone: '071 482 9104',
    timeline: [
      {
        title: 'Created · 1,200 pcs',
        subtitle: 'M. Fernando · Washing Dispatch · 08:30',
        state: 'done',
      },
      {
        title: 'Gate exit',
        subtitle: 'H. Bandara · Katunayake Gate · 08:45',
        state: 'done',
      },
      {
        title: 'In transit',
        subtitle: 'Delayed +55 min · Expected 10:35',
        state: 'info',
      },
      {
        title: 'Arrival & count',
        subtitle: 'Finishing Plant – Kandy',
        state: 'pending-end',
      },
    ],
  },
  {
    id: 'TRF-2610-0416',
    routeShort: 'Biyagama → Embroidery Sub.',
    statusLabel: 'In transit',
    status: 'info',
    progressPercent: 45,
    leftTime: 'Left 10:15',
    etaSummary: 'ETA 11:45 · 45%',
    style: 'ST-7804 Charcoal',
    bundles: 12,
    vehicleReg: 'WP NB-7810',
    driverName: 'Kamal Silva',
    driverPhone: '071 845 2290',
    timeline: [
      {
        title: 'Created · 600 pcs',
        subtitle: 'S. Fernando · Dispatch · 10:05',
        state: 'done',
      },
      {
        title: 'Gate exit',
        subtitle: 'K. Perera · Main Gate · 10:15',
        state: 'done',
      },
      {
        title: 'In transit',
        subtitle: 'On schedule · ETA 11:45',
        state: 'info',
      },
      {
        title: 'Arrival & count',
        subtitle: 'Embroidery Sub. – Ja-Ela',
        state: 'pending-end',
      },
    ],
  },
  {
    id: 'TRF-2610-0415',
    routeShort: 'Embroidery Sub. → Biyagama',
    statusLabel: 'Received',
    status: 'success',
    progressPercent: 100,
    leftTime: 'Left 08:10',
    etaSummary: 'Received 09:20 · 100%',
    style: 'ST-7715 White',
    bundles: 16,
    vehicleReg: 'LH-8890',
    driverName: 'P. Kumara',
    driverPhone: '077 512 3340',
    timeline: [
      {
        title: 'Created · 800 pcs',
        subtitle: 'P. Kumara · Embroidery Sub. · 08:00',
        state: 'done',
      },
      {
        title: 'Gate exit',
        subtitle: 'M. Jayasuriya · Ja-Ela Gate · 08:10',
        state: 'done',
      },
      {
        title: 'Gate entry',
        subtitle: 'K. Perera · Main Gate · 09:14',
        state: 'done',
      },
      {
        title: 'Received · 800/800 pcs',
        subtitle: 'R. Silva · Sewing Biyagama · 09:20',
        state: 'done',
      },
    ],
  },
];

export function findDiscrepancyCase(id?: string | string[]): DiscrepancyCase {
  const normalized = (Array.isArray(id) ? id[0] : id)?.trim().toUpperCase();
  if (!normalized) return DISCREPANCY_CASES[0];
  return (
    DISCREPANCY_CASES.find((c) => c.id === normalized) ?? {
      ...DISCREPANCY_CASES[0],
      id: normalized,
    }
  );
}

export function findManagedShipment(id?: string | string[]): ManagedShipment {
  const normalized = (Array.isArray(id) ? id[0] : id)?.trim().toUpperCase();
  if (!normalized) return MANAGED_SHIPMENTS[0];
  return (
    MANAGED_SHIPMENTS.find((s) => s.id === normalized) ?? {
      ...MANAGED_SHIPMENTS[0],
      id: normalized,
    }
  );
}
