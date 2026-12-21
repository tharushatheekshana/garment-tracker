import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

import type { PickerOption } from '@/components/option-picker-modal';
import {
  DEFAULT_USER_PROFILE,
  LANGUAGE_OPTIONS,
  SIGN_IN_BRANCH_OPTIONS,
} from '@/data/account';

const STORAGE_KEY = 'trendypass.account.v1';

export type StoredAccountState = {
  employeeId: string;
  branchId: string;
  languageId: string;
  scanSoundEnabled: boolean;
};

const DEFAULT_STATE: StoredAccountState = {
  employeeId: DEFAULT_USER_PROFILE.employeeId,
  branchId: SIGN_IN_BRANCH_OPTIONS[0].id,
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

export async function saveAccountState(patch: Partial<StoredAccountState>) {
  emit({ ...memoryState, ...patch });
}

export function getBranchShortName(branchId: string): string {
  const match = SIGN_IN_BRANCH_OPTIONS.find((item) => item.id === branchId);
  if (!match) return DEFAULT_USER_PROFILE.branch;
  const parts = match.label.split('–');
  return (parts[1] ?? match.label).trim();
}

export function useAccountPreferences() {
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
          employeeId:
            typeof parsed.employeeId === 'string' && parsed.employeeId.trim()
              ? parsed.employeeId
              : DEFAULT_STATE.employeeId,
          branchId:
            typeof parsed.branchId === 'string' &&
            SIGN_IN_BRANCH_OPTIONS.some((item) => item.id === parsed.branchId)
              ? parsed.branchId
              : DEFAULT_STATE.branchId,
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

  const language: PickerOption =
    LANGUAGE_OPTIONS.find((item) => item.id === state.languageId) ?? LANGUAGE_OPTIONS[0];
  const branch: PickerOption =
    SIGN_IN_BRANCH_OPTIONS.find((item) => item.id === state.branchId) ?? SIGN_IN_BRANCH_OPTIONS[0];

  const setLanguage = useCallback((option: PickerOption) => {
    emit({ ...memoryState, languageId: option.id });
  }, []);

  const toggleScanSound = useCallback(() => {
    emit({ ...memoryState, scanSoundEnabled: !memoryState.scanSoundEnabled });
  }, []);

  const updateSignIn = useCallback((employeeId: string, branchOption: PickerOption) => {
    emit({
      ...memoryState,
      employeeId: employeeId.trim() || DEFAULT_STATE.employeeId,
      branchId: branchOption.id,
    });
  }, []);

  return {
    employeeId: state.employeeId,
    branch,
    branchShortName: getBranchShortName(state.branchId),
    language,
    scanSoundEnabled: state.scanSoundEnabled,
    setLanguage,
    toggleScanSound,
    updateSignIn,
  };
}
