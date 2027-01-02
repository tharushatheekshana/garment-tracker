import { fetch } from 'expo/fetch';

import type {
  CancelDispatchInput,
  CreateDispatchInput,
  DispatchListResponse,
  DispatchRecord,
  MasterDataResponse,
  NotifyDispatchInput,
  NotifyDispatchResponse,
  OfficerAlertFilter,
  OfficerAlertRecord,
  OfficerAlertsResponse,
  OfficerAlertsSummary,
  OfflineSyncInputItem,
  OfflineSyncQueueItem,
  OfflineSyncResponse,
  PassDetailResponse,
  PrintDispatchInput,
  PrintJobRecord,
  UpdateDispatchInput,
} from '@/types/dispatch';

export class DispatchApiError extends Error {
  status: number;
  body?: unknown;
  constructor(message: string, status: number, body?: unknown) {
    super(message);
    this.status = status;
    this.body = body;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const baseUrl = process.env.EXPO_PUBLIC_GATE_API_URL ?? '';
  const response = await fetch(`${baseUrl}/api/${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
    signal: AbortSignal.timeout(15000),
  });
  const body = await response.json();
  if (!response.ok) {
    throw new DispatchApiError(
      body?.error || 'The dispatch service is unavailable. Please try again.',
      response.status,
      body,
    );
  }
  return body as T;
}

export const dispatchApi = {
  masterData: () => request<MasterDataResponse>('master-data'),

  listDispatches: (options?: { q?: string; filter?: string }) => {
    const params = new URLSearchParams();
    if (options?.q) params.set('q', options.q);
    if (options?.filter && options.filter !== 'all') params.set('filter', options.filter);
    const qs = params.toString();
    return request<DispatchListResponse>(qs ? `dispatches?${qs}` : 'dispatches');
  },

  getDispatch: (id: string) =>
    request<{ dispatch: DispatchRecord; passToken: string }>(
      `dispatches/${encodeURIComponent(id)}`,
    ),

  createDispatch: (input: CreateDispatchInput) =>
    request<{
      dispatch: DispatchRecord;
      passToken: string;
      signedHash: string;
      signedUrl: string;
    }>('dispatches', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  updateDispatch: (id: string, input: UpdateDispatchInput) =>
    request<{ dispatch: DispatchRecord; passToken: string }>(
      `dispatches/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(input),
      },
    ),

  cancelDispatch: (id: string, input: CancelDispatchInput) =>
    request<{ dispatch: DispatchRecord }>(`dispatches/${encodeURIComponent(id)}/cancel`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  printDispatch: (id: string, input: PrintDispatchInput) =>
    request<{ job: PrintJobRecord; dispatch: DispatchRecord }>(
      `dispatches/${encodeURIComponent(id)}/print`,
      {
        method: 'POST',
        body: JSON.stringify(input),
      },
    ),

  notifyDispatch: (id: string, input: NotifyDispatchInput) =>
    request<NotifyDispatchResponse>(`dispatches/${encodeURIComponent(id)}/notify`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  getOfflineQueue: () =>
    request<{ queue: OfflineSyncQueueItem[]; lastSyncedAt: string }>('dispatches/sync'),

  syncOfflineDispatches: (items: OfflineSyncInputItem[] = []) =>
    request<OfflineSyncResponse>('dispatches/sync', {
      method: 'POST',
      body: JSON.stringify({ items }),
    }),

  getPass: (id: string) => request<PassDetailResponse>(`passes/${encodeURIComponent(id)}`),

  listAlerts: (filter: OfficerAlertFilter = 'all') =>
    request<OfficerAlertsResponse>(
      filter === 'all' ? 'alerts' : `alerts?filter=${encodeURIComponent(filter)}`,
    ),

  markAlertRead: (id: string) =>
    request<{ alert: OfficerAlertRecord; summary: OfficerAlertsSummary }>(
      `alerts/${encodeURIComponent(id)}/read`,
      { method: 'PATCH' },
    ),
};
