import type { PickerOption } from '@/components/option-picker-modal';
import type { AppRole } from '@/contexts/role-context';

export const SIGN_IN_BRANCH_OPTIONS: readonly PickerOption[] = [
  { id: 'sewing-biyagama', label: 'Sewing Plant – Biyagama' },
  { id: 'washing-katunayake', label: 'Washing Plant – Katunayake' },
  { id: 'finishing-kandy', label: 'Finishing Plant – Kandy' },
  { id: 'embroidery-biyagama', label: 'Embroidery Sub. – Biyagama' },
  { id: 'all-branches', label: 'All branches – HQ' },
];

export const ROLE_SWITCH_OPTIONS: readonly PickerOption[] = [
  { id: 'dispatch', label: 'Dispatch Officer' },
  { id: 'gate', label: 'Gate Security' },
  { id: 'receiving', label: 'Receiving Officer' },
  { id: 'manager', label: 'Logistics Manager' },
];

export const LANGUAGE_OPTIONS: readonly PickerOption[] = [
  { id: 'en', label: 'English' },
  { id: 'si', label: 'සිංහල' },
  { id: 'ta', label: 'தமிழ்' },
];

export type ProfileStat = {
  label: string;
  value: number;
};

export type UserProfile = {
  role: AppRole;
  initials: string;
  fullName: string;
  employeeId: string;
  roleLabel: string;
  shiftStatus: string;
  branchId: string;
  branch: string;
  stationLabel: string;
  stationValue: string;
  shiftHours: string;
  syncQueueRoute: '/dispatch/offline-queue' | '/gate/sync-queue';
  shipmentsRoute: '/dispatch/my-dispatches' | '/gate/shipments';
  homeRoute: '/' | '/gate' | '/receiving' | '/manager';
  showCameraAccess: boolean;
  soundPreferenceLabel: string;
  stats: {
    primary: ProfileStat;
    secondary: ProfileStat;
    flagged: ProfileStat;
  };
};

// shortcut: static role accounts matching the Figma mocks; replace with auth/profile API.
export const ROLE_PROFILES: Record<AppRole, UserProfile> = {
  dispatch: {
    role: 'dispatch',
    initials: 'SF',
    fullName: 'Sachini Fernando',
    employeeId: 'TRD-03814',
    roleLabel: 'Dispatch Officer',
    shiftStatus: 'On shift',
    branchId: 'sewing-biyagama',
    branch: 'Biyagama',
    stationLabel: 'Station',
    stationValue: 'Dispatch Bay',
    shiftHours: '06:00 – 14:00',
    syncQueueRoute: '/dispatch/offline-queue',
    shipmentsRoute: '/dispatch/my-dispatches',
    homeRoute: '/',
    showCameraAccess: true,
    soundPreferenceLabel: 'Scan sound & vibration',
    stats: {
      primary: { label: 'Dispatches', value: 6 },
      secondary: { label: 'This month', value: 42 },
      flagged: { label: 'Flagged', value: 1 },
    },
  },
  gate: {
    role: 'gate',
    initials: 'KP',
    fullName: 'Kasun Perera',
    employeeId: 'TRD-04217',
    roleLabel: 'Gate Security',
    shiftStatus: 'On shift',
    branchId: 'sewing-biyagama',
    branch: 'Biyagama',
    stationLabel: 'Gate',
    stationValue: 'Main Gate',
    shiftHours: '06:00 – 14:00',
    syncQueueRoute: '/gate/sync-queue',
    shipmentsRoute: '/gate/shipments',
    homeRoute: '/gate',
    showCameraAccess: true,
    soundPreferenceLabel: 'Scan sound & vibration',
    stats: {
      primary: { label: 'Scans today', value: 23 },
      secondary: { label: 'This week', value: 118 },
      flagged: { label: 'Flagged', value: 1 },
    },
  },
  receiving: {
    role: 'receiving',
    initials: 'RS',
    fullName: 'Ruwan Silva',
    employeeId: 'TRD-05109',
    roleLabel: 'Receiving',
    shiftStatus: 'On shift',
    branchId: 'washing-katunayake',
    branch: 'Katunayake',
    stationLabel: 'Bay',
    stationValue: 'Receiving Bay',
    shiftHours: '06:00 – 14:00',
    syncQueueRoute: '/gate/sync-queue',
    shipmentsRoute: '/gate/shipments',
    homeRoute: '/receiving',
    showCameraAccess: true,
    soundPreferenceLabel: 'Scan sound & vibration',
    stats: {
      primary: { label: 'Arrived today', value: 3 },
      secondary: { label: 'This week', value: 47 },
      flagged: { label: 'Flagged', value: 1 },
    },
  },
  manager: {
    role: 'manager',
    initials: 'DP',
    fullName: 'Dilani Perera',
    employeeId: 'TRD-01042',
    roleLabel: 'Logistics Manager',
    shiftStatus: 'Live',
    branchId: 'all-branches',
    branch: 'All branches',
    stationLabel: 'Scope',
    stationValue: '4 branches',
    shiftHours: '08:00 – 17:00',
    syncQueueRoute: '/gate/sync-queue',
    shipmentsRoute: '/gate/shipments',
    homeRoute: '/manager',
    showCameraAccess: false,
    soundPreferenceLabel: 'Alert sound & vibration',
    stats: {
      primary: { label: 'In transit', value: 6 },
      secondary: { label: 'Received', value: 16 },
      flagged: { label: 'Open issues', value: 3 },
    },
  },
};

export const DEFAULT_USER_PROFILE: UserProfile = ROLE_PROFILES.gate;

export type PasswordStrengthLevel = 'empty' | 'weak' | 'fair' | 'strong' | 'very-strong';

export type PasswordStrengthResult = {
  level: PasswordStrengthLevel;
  bars: number;
  label: string;
  meetsRequirements: boolean;
};

export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  if (!password) {
    return { level: 'empty', bars: 0, label: '', meetsRequirements: false };
  }

  const hasMinLength = password.length >= 8;
  const hasNumber = /\d/.test(password);
  const hasMixedCase = /[a-z]/.test(password) && /[A-Z]/.test(password);
  const hasSymbol = /[^A-Za-z0-9]/.test(password);
  const meetsRequirements = hasMinLength && hasNumber;

  if (!hasMinLength) {
    return { level: 'weak', bars: 1, label: 'Weak', meetsRequirements: false };
  }
  if (!hasNumber || (!hasMixedCase && !hasSymbol)) {
    return { level: 'fair', bars: 2, label: 'Fair', meetsRequirements };
  }
  if (password.length >= 14 && hasMixedCase && hasSymbol) {
    return { level: 'very-strong', bars: 4, label: 'Very strong', meetsRequirements: true };
  }
  return { level: 'strong', bars: 3, label: 'Strong', meetsRequirements: true };
}
