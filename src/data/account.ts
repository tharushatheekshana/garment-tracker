import type { PickerOption } from '@/components/option-picker-modal';

export const SIGN_IN_BRANCH_OPTIONS: readonly PickerOption[] = [
  { id: 'sewing-biyagama', label: 'Sewing Plant – Biyagama' },
  { id: 'washing-katunayake', label: 'Washing Plant – Katunayake' },
  { id: 'finishing-kandy', label: 'Finishing Plant – Kandy' },
  { id: 'embroidery-biyagama', label: 'Embroidery Sub. – Biyagama' },
];

export const LANGUAGE_OPTIONS: readonly PickerOption[] = [
  { id: 'en', label: 'English' },
  { id: 'si', label: 'සිංහල' },
  { id: 'ta', label: 'தமிழ்' },
];

export type UserProfile = {
  initials: string;
  fullName: string;
  employeeId: string;
  roleLabel: string;
  shiftStatus: string;
  branch: string;
  gate: string;
  shiftHours: string;
  stats: {
    scansToday: number;
    thisWeek: number;
    flagged: number;
  };
};

// shortcut: static default account matching the Figma mock; replace with auth/profile API.
export const DEFAULT_USER_PROFILE: UserProfile = {
  initials: 'KP',
  fullName: 'Kasun Perera',
  employeeId: 'TRD-04217',
  roleLabel: 'Gate Security',
  shiftStatus: 'On shift',
  branch: 'Biyagama',
  gate: 'Main Gate',
  shiftHours: '06:00 – 14:00',
  stats: {
    scansToday: 23,
    thisWeek: 118,
    flagged: 1,
  },
};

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
