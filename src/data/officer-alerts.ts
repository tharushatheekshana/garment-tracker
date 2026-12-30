import type { ChipStatus } from '@/components/status-chip';

export type OfficerAlertFilter = 'all' | 'unread' | 'synced';

export type OfficerAlert = {
  id: string;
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
};

// shortcut: static sample officer alerts matching Figma 32 – Officer alerts; replace with alerts API.
export const OFFICER_ALERTS: readonly OfficerAlert[] = [
  {
    id: 'TRF-2610-0418',
    chipLabel: 'Pass rejected',
    status: 'danger',
    timeAgo: '6 min ago',
    summary: 'Duplicate exit scan blocked · Main Gate',
    details: 'Already exited 09:41 · Vehicle WP CAB-1123',
    unread: true,
    synced: false,
    showActions: true,
    supervisorName: 'Pradeep Jayawardena',
    supervisorRole: 'Shift Security Supervisor · Main Gate',
    supervisorPhone: '077 412 8890',
  },
  {
    id: 'TRF-2610-0409',
    chipLabel: 'Shortage −20',
    status: 'warning',
    timeAgo: '18 min ago',
    summary: 'Sewing Biyagama to Washing Katunayake',
    details: '1,480 of 1,500 pcs logged · Your exit pass',
    unread: true,
    synced: false,
    supervisorName: 'Pradeep Jayawardena',
    supervisorRole: 'Shift Security Supervisor · Main Gate',
    supervisorPhone: '077 412 8890',
  },
  {
    id: 'TRF-2610-0420',
    chipLabel: 'Arriving soon',
    status: 'info',
    timeAgo: '24 min ago',
    summary: 'Sewing Biyagama to Washing Katunayake',
    details: 'ETA 12:05 · 1,800 pcs · Vehicle CP-1184',
    unread: false,
    synced: true,
    supervisorName: 'Pradeep Jayawardena',
    supervisorRole: 'Shift Security Supervisor · Main Gate',
    supervisorPhone: '077 412 8890',
  },
  {
    id: 'TRF-2610-0415',
    chipLabel: 'Synced',
    status: 'success',
    timeAgo: '42 min ago',
    summary: 'Embroidery Sub. to Sewing Biyagama',
    details: '800 pcs · Offline exit scan uploaded',
    unread: false,
    synced: true,
    supervisorName: 'Pradeep Jayawardena',
    supervisorRole: 'Shift Security Supervisor · Main Gate',
    supervisorPhone: '077 412 8890',
  },
];
