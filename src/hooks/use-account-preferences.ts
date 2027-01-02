import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';

import type { PickerOption } from '@/components/option-picker-modal';
import type { AppRole } from '@/contexts/role-context';
import {
  DEFAULT_USER_PROFILE,
  LANGUAGE_OPTIONS,
  ROLE_PROFILES,
  SIGN_IN_BRANCH_OPTIONS,
  type UserProfile,
} from '@/data/account';
import { loadAuthToken, profileApi } from '@/services/api-client';
import type { AuthUser, ProfilePatchRequest, ProfileResponse } from '@/types/backend';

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
let memoryServerProfile: ProfileResponse | null = null;
let inflightProfileFetch: Promise<ProfileResponse | null> | null = null;
const listeners = new Set<() => void>();

function notifyListeners() {
  listeners.forEach((listener) => listener());
}

function emit(next: StoredAccountState) {
  memoryState = next;
  notifyListeners();
  void AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
}

export function setServerUser(user: AuthUser) {
  const existingStats =
    memoryServerProfile?.user.id === user.id
      ? memoryServerProfile.stats
      : ROLE_PROFILES[user.role].stats;
  memoryServerProfile = {
    user,
    stats: existingStats,
    activeSessions: memoryServerProfile?.activeSessions ?? 1,
  };
  notifyListeners();
}

export function clearServerProfile() {
  memoryServerProfile = null;
  notifyListeners();
}

export function refreshServerProfile(): Promise<ProfileResponse | null> {
  if (inflightProfileFetch) return inflightProfileFetch;
  inflightProfileFetch = (async () => {
    try {
      const token = await loadAuthToken();
      if (!token) {
        if (memoryServerProfile !== null) {
          memoryServerProfile = null;
          notifyListeners();
        }
        return null;
      }
      const res = await profileApi.get();
      memoryServerProfile = res;
      if (
        res.user.languageId !== memoryState.languageId ||
        res.user.scanSoundEnabled !== memoryState.scanSoundEnabled
      ) {
        emit({
          ...memoryState,
          languageId: LANGUAGE_OPTIONS.some((item) => item.id === res.user.languageId)
            ? res.user.languageId
            : memoryState.languageId,
          scanSoundEnabled: res.user.scanSoundEnabled,
        });
      } else {
        notifyListeners();
      }
      return res;
    } catch {
      return memoryServerProfile;
    } finally {
      inflightProfileFetch = null;
    }
  })();
  return inflightProfileFetch;
}

async function syncProfilePatch(patch: ProfilePatchRequest): Promise<void> {
  try {
    const token = await loadAuthToken();
    if (!token) return;
    const updated = await profileApi.update(patch);
    memoryServerProfile = updated;
    notifyListeners();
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
  const [serverProfile, setServerProfile] = useState<ProfileResponse | null>(memoryServerProfile);

  useEffect(() => {
    const sync = () => {
      setState(memoryState);
      setServerProfile(memoryServerProfile);
    };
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

    void refreshServerProfile();

    const appStateSub = AppState.addEventListener('change', (nextStatus) => {
      if (nextStatus === 'active') {
        void refreshServerProfile();
      }
    });

    return () => {
      active = false;
      listeners.delete(sync);
      appStateSub.remove();
    };
  }, []);

  const baseProfile = ROLE_PROFILES[role];
  const activeServerProfile = serverProfile?.user.role === role ? serverProfile : null;
  const roleOverride = state.overrides[role];

  const employeeId =
    activeServerProfile?.user.employeeId ||
    roleOverride?.employeeId?.trim() ||
    baseProfile.employeeId;

  const branchId =
    activeServerProfile?.user.branchId ||
    (roleOverride?.branchId &&
    SIGN_IN_BRANCH_OPTIONS.some((item) => item.id === roleOverride.branchId)
      ? roleOverride.branchId
      : baseProfile.branchId);

  const branchShortName =
    activeServerProfile?.user.branchShortName ||
    getBranchShortName(branchId, baseProfile.branch);

  const profile: UserProfile = useMemo(() => {
    if (!activeServerProfile) return baseProfile;
    const { user, stats } = activeServerProfile;
    return {
      ...baseProfile,
      fullName: user.fullName || baseProfile.fullName,
      initials: user.initials || baseProfile.initials,
      employeeId: user.employeeId || baseProfile.employeeId,
      roleLabel: user.roleLabel || baseProfile.roleLabel,
      branch: user.branchShortName || baseProfile.branch,
      branchId: user.branchId || baseProfile.branchId,
      stationLabel: user.stationLabel || baseProfile.stationLabel,
      stationValue: user.stationValue || baseProfile.stationValue,
      shiftHours: user.shiftHours || baseProfile.shiftHours,
      stats: stats ?? baseProfile.stats,
    };
  }, [activeServerProfile, baseProfile]);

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

  const refreshProfile = useCallback(() => refreshServerProfile(), []);

  return {
    profile,
    serverProfile: activeServerProfile,
    employeeId,
    branch,
    branchShortName,
    language,
    scanSoundEnabled: state.scanSoundEnabled,
    setLanguage,
    toggleScanSound,
    updateSignIn,
    refreshProfile,
  };
}
