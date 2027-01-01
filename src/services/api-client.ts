import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { fetch } from 'expo/fetch';
import { Platform } from 'react-native';

import type {
  AuthContext,
  BranchRecord,
  ChangePasswordRequest,
  ChangePasswordResponse,
  ForgotPasswordRequest,
  ForgotPasswordResponse,
  HealthResponse,
  LoginRequest,
  LoginResponse,
  ProfilePatchRequest,
  ProfileResponse,
  ResetWithCodeRequest,
  ResetWithCodeResponse,
} from '@/types/backend';

const TOKEN_STORAGE_KEY = 'trendypass.auth.token.v1';

let cachedToken: string | null | undefined;

export class ApiClientError extends Error {
  status: number;
  body?: unknown;
  isNetworkError: boolean;

  constructor(message: string, status: number, body?: unknown, isNetworkError = false) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.body = body;
    this.isNetworkError = isNetworkError;
  }
}

export function getApiBaseUrl(): string {
  const configured = (
    process.env.EXPO_PUBLIC_API_URL ??
    process.env.EXPO_PUBLIC_GATE_API_URL ??
    ''
  ).trim();
  if (configured) return configured.replace(/\/+$/, '');
  if (Platform.OS === 'web') return '';
  const hostUri = Constants.expoConfig?.hostUri ?? Constants.linkingUri;
  if (hostUri) {
    const cleaned = hostUri.replace(/^[a-z]+:\/\//i, '').split('/')[0];
    if (cleaned) return `http://${cleaned}`;
  }
  return __DEV__ ? 'http://127.0.0.1:8081' : '';
}

export function getAuthToken(): string | null {
  return cachedToken ?? null;
}

export async function loadAuthToken(): Promise<string | null> {
  if (cachedToken !== undefined) return cachedToken;
  try {
    const stored = await AsyncStorage.getItem(TOKEN_STORAGE_KEY);
    cachedToken = stored && stored.trim().length > 0 ? stored.trim() : null;
  } catch {
    cachedToken = null;
  }
  return cachedToken;
}

export async function setAuthToken(token: string | null): Promise<void> {
  const normalized = token && token.trim().length > 0 ? token.trim() : null;
  cachedToken = normalized;
  try {
    if (normalized) {
      await AsyncStorage.setItem(TOKEN_STORAGE_KEY, normalized);
    } else {
      await AsyncStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Keep in-memory token active even if device storage is unavailable.
  }
}

export type ApiRequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: string;
  headers?: Record<string, string>;
  auth?: boolean;
  timeoutMs?: number;
};

export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const { auth = true, headers = {}, timeoutMs = 15000, method = 'GET', body } = options;
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${getApiBaseUrl()}${normalizedPath}`;

  const mergedHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    ...headers,
  };

  if (auth && !mergedHeaders.Authorization) {
    const token = await loadAuthToken();
    if (token) {
      mergedHeaders.Authorization = `Bearer ${token}`;
    }
  }

  let response: Awaited<ReturnType<typeof fetch>>;
  try {
    response = await fetch(url, {
      method,
      body,
      headers: mergedHeaders,
      signal: typeof AbortSignal?.timeout === 'function' ? AbortSignal.timeout(timeoutMs) : undefined,
    });
  } catch {
    throw new ApiClientError('Unable to reach the TrendyPass server.', 0, undefined, true);
  }

  const contentType = response.headers.get('content-type') ?? '';
  let parsed: unknown;
  try {
    if (contentType.includes('application/json')) {
      parsed = await response.json();
    } else {
      const text = await response.text();
      parsed = text ? JSON.parse(text) : null;
    }
  } catch {
    throw new ApiClientError(
      'TrendyPass API is unavailable.',
      response.status || 0,
      undefined,
      true,
    );
  }

  if (!response.ok) {
    const errorMessage =
      parsed && typeof parsed === 'object' && 'error' in parsed && typeof (parsed as { error?: unknown }).error === 'string'
        ? (parsed as { error: string }).error
        : 'The TrendyPass service could not complete this request.';
    throw new ApiClientError(errorMessage, response.status, parsed, false);
  }

  return parsed as T;
}

export const healthApi = {
  check: () => apiRequest<HealthResponse>('/api/health', { auth: false }),
};

export const branchesApi = {
  list: () => apiRequest<{ branches: BranchRecord[] }>('/api/branches', { auth: false }),
};

export const authApi = {
  login: async (payload: LoginRequest): Promise<LoginResponse> => {
    const result = await apiRequest<LoginResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
      auth: false,
    });
    await setAuthToken(result.token);
    return result;
  },
  me: () => apiRequest<AuthContext>('/api/auth/me'),
  logout: async (): Promise<void> => {
    try {
      const token = await loadAuthToken();
      if (token) {
        await apiRequest<{ loggedOut: true }>('/api/auth/logout', { method: 'POST' });
      }
    } catch {
      // Clear local session even if device is offline or token already expired.
    } finally {
      await setAuthToken(null);
    }
  },
  changePassword: (payload: ChangePasswordRequest) =>
    apiRequest<ChangePasswordResponse>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  forgotPassword: (payload: ForgotPasswordRequest) =>
    apiRequest<ForgotPasswordResponse>('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify(payload),
      auth: false,
    }),
  resetWithCode: (payload: ResetWithCodeRequest) =>
    apiRequest<ResetWithCodeResponse>('/api/auth/reset-with-code', {
      method: 'POST',
      body: JSON.stringify(payload),
      auth: false,
    }),
};

export const profileApi = {
  get: () => apiRequest<ProfileResponse>('/api/profile'),
  update: (patch: ProfilePatchRequest) =>
    apiRequest<ProfileResponse>('/api/profile', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
};
