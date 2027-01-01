import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

import type { PickerOption } from '@/components/option-picker-modal';
import type { AppRole } from '@/contexts/role-context';
import {
  DEFAULT_USER_PROFILE,
  LANGUAGE_OPTIONS,
  ROLE_PROFILES,
  SIGN_IN_BRANCH_OPTIONS,
} from '@/data/account';
import { loadAuthToken, profileApi } from '@/services/api-client';
import type { ProfilePatchRequest } from '@/types/backend';

const STORAGE_KEY = 'trendypass.account.v2';

type RoleSignInOverride = {
  employeeId?: string;
  branchId?: string;
};

export type StoredAccountState = {
  overrides: Partial<Record<AppRole, RoleSignInOverride>>;
  languageId: string;
  scanSoundEnabled: boolean;
};

const DEFAULT_STATE: StoredAccountState = {
  overrides: {},
  languageId: LANGUAGE_OPTIONS[0].id,
  scanSoundEnabled: true,
};

let memoryState: StoredAccountState = DEFAULT_STATE;
const listeners = new Set<() => void>();

function emit(next: StoredAccountState) {
  memoryState = next;
  listeners.forEach((listener) => listener());
  void AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
}

async function syncProfilePatch(patch: ProfilePatchRequest): Promise<void> {
  try {
    const token = await loadAuthToken();
    if (!token) return;
    await profileApi.update(patch);
  } catch {
    // Keep optimistic local preference change when offline or in static preview.
  }
}

export async function saveAccountState(patch: Partial<StoredAccountState>) {
  emit({ ...memoryState, ...patch });
}

export function getBranchShortName(branchId: string, fallback = DEFAULT_USER_PROFILE.branch): string {
  if (branchId === 'all-branches') return 'All branches';
  const match = SIGN_IN_BRANCH_OPTIONS.find((item) => item.id === branchId);
  if (!match) return fallback;
  const parts = match.label.split('–');
  return (parts[1] ?? match.label).trim();
}

export function useAccountPreferences(role: AppRole = 'gate') {
  const [state, setState] = useState<StoredAccountState>(memoryState);

  useEffect(() => {
    const sync = () => setState(memoryState);
    listeners.add(sync);

    let active = true;
    void AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!active || !raw) return;
        const parsed = JSON.parse(raw) as Partial<StoredAccountState>;
        memoryState = {
          overrides:
            parsed.overrides && typeof parsed.overrides === 'object' ? parsed.overrides : {},
          languageId:
            typeof parsed.languageId === 'string' &&
            LANGUAGE_OPTIONS.some((item) => item.id === parsed.languageId)
              ? parsed.languageId
              : DEFAULT_STATE.languageId,
          scanSoundEnabled:
            typeof parsed.scanSoundEnabled === 'boolean'
              ? parsed.scanSoundEnabled
              : DEFAULT_STATE.scanSoundEnabled,
        };
        setState(memoryState);
      })
      .catch(() => {});

    return () => {
      active = false;
      listeners.delete(sync);
    };
  }, []);

  const baseProfile = ROLE_PROFILES[role];
  const roleOverride = state.overrides[role];
  const employeeId = roleOverride?.employeeId?.trim() || baseProfile.employeeId;
  const branchId =
    roleOverride?.branchId &&
    SIGN_IN_BRANCH_OPTIONS.some((item) => item.id === roleOverride.branchId)
      ? roleOverride.branchId
      : baseProfile.branchId;

  const language: PickerOption =
    LANGUAGE_OPTIONS.find((item) => item.id === state.languageId) ?? LANGUAGE_OPTIONS[0];
  const branch: PickerOption =
    SIGN_IN_BRANCH_OPTIONS.find((item) => item.id === branchId) ?? SIGN_IN_BRANCH_OPTIONS[0];

  const setLanguage = useCallback((option: PickerOption) => {
    emit({ ...memoryState, languageId: option.id });
    void syncProfilePatch({ languageId: option.id });
  }, []);

  const toggleScanSound = useCallback(() => {
    const nextEnabled = !memoryState.scanSoundEnabled;
    emit({ ...memoryState, scanSoundEnabled: nextEnabled });
    void syncProfilePatch({ scanSoundEnabled: nextEnabled });
  }, []);

  const updateSignIn = useCallback(
    (nextEmployeeId: string, branchOption: PickerOption, targetRole: AppRole = role) => {
      const targetProfile = ROLE_PROFILES[targetRole];
      emit({
        ...memoryState,
        overrides: {
          ...memoryState.overrides,
          [targetRole]: {
            employeeId: nextEmployeeId.trim() || targetProfile.employeeId,
            branchId: branchOption.id,
          },
        },
      });
    },
    [role],
  );

  return {
    profile: baseProfile,
    employeeId,
    branch,
    branchShortName: getBranchShortName(branchId, baseProfile.branch),
    language,
    scanSoundEnabled: state.scanSoundEnabled,
    setLanguage,
    toggleScanSound,
    updateSignIn,
  };
}
