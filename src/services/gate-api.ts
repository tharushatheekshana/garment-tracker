import { fetch } from 'expo/fetch';

import { getApiBaseUrl, loadAuthToken } from '@/services/api-client';
import type {
  DemoPassesResponse,
  GateConfig,
  GateSummary,
  ManualLookupAuditEntry,
  ManualLookupResponse,
  NotificationChannel,
  NotificationDeliveryReport,
  NotificationRecord,
  NotificationStatus,
  NotificationSummary,
  ScanMode,
  ScanRequest,
  ScanResult,
  ShipmentList,
} from '@/types/gate';

export class GateApiError extends Error {
  status: number;
  body?: unknown;
  constructor(message: string, status: number, body?: unknown) {
    super(message);
    this.status = status;
    this.body = body;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = await loadAuthToken();
  const baseUrl = getApiBaseUrl();
  const response = await fetch(`${baseUrl}/api/gate/${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init?.headers,
    },
    signal: AbortSignal.timeout(15000),
  });
  const body = await response.json();
  if (!response.ok) {
    throw new GateApiError(
      body.error || 'The gate service is unavailable. Please try again.',
      response.status,
      body,
    );
  }
  return body as T;
}

export const gateApi = {
  shipments: (query = '') => request<ShipmentList>(`shipments?q=${encodeURIComponent(query)}`),
  config: () => request<GateConfig>('config'),
  summary: (day?: string) =>
    request<GateSummary>(day ? `summary?day=${encodeURIComponent(day)}` : 'summary'),
  lookup: (
    transferId: string,
    options?: { mode?: ScanMode; officerId?: string; reason?: string },
  ) => {
    const params = new URLSearchParams({ id: transferId });
    if (options?.mode) params.set('mode', options.mode);
    if (options?.officerId) params.set('officerId', options.officerId);
    if (options?.reason) params.set('reason', options.reason);
    return request<ManualLookupResponse>(`lookup?${params.toString()}`);
  },
  lookupAudit: (limit = 50) =>
    request<{ entries: ManualLookupAuditEntry[] }>(`lookup?audit=1&limit=${limit}`),
  scan: (scan: ScanRequest) =>
    request<ScanResult>('scans', {
      method: 'POST',
      body: JSON.stringify(scan),
      headers: { 'Idempotency-Key': scan.id },
    }),
  result: (id: string) => request<ScanResult>(`scans?id=${encodeURIComponent(id)}`),
  notifications: (filter?: {
    status?: NotificationStatus;
    channel?: NotificationChannel;
    limit?: number;
  }) => {
    const params = new URLSearchParams();
    if (filter?.status) params.set('status', filter.status);
    if (filter?.channel) params.set('channel', filter.channel);
    if (filter?.limit) params.set('limit', String(filter.limit));
    const qs = params.toString();
    return request<{ notifications: NotificationRecord[]; summary: NotificationSummary }>(
      qs ? `notifications?${qs}` : 'notifications',
    );
  },
  deliverNotifications: (limit = 20) =>
    request<{ report: NotificationDeliveryReport; summary: NotificationSummary }>(
      `notifications?limit=${limit}`,
      { method: 'POST' },
    ),
  demoPasses: () => request<DemoPassesResponse>('demo', { method: 'POST' }),
};
