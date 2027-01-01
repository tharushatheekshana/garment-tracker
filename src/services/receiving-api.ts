import { apiRequest } from '@/services/api-client';
import type {
  ConfirmReceiptRequest,
  ConfirmReceiptResponse,
  ReceivingFilter,
  ReceivingShipmentsResponse,
  ReportDiscrepancyRequest,
  ReportDiscrepancyResponse,
} from '@/types/receiving';

export const receivingApi = {
  listShipments: (options?: { branchId?: string; filter?: ReceivingFilter; query?: string }) => {
    const params = new URLSearchParams();
    if (options?.branchId) params.set('branchId', options.branchId);
    if (options?.filter && options.filter !== 'all') params.set('filter', options.filter);
    if (options?.query?.trim()) params.set('q', options.query.trim());
    const qs = params.toString();
    return apiRequest<ReceivingShipmentsResponse>(`/api/receiving/shipments${qs ? `?${qs}` : ''}`);
  },
  confirmReceipt: (shipmentId: string, payload: ConfirmReceiptRequest) =>
    apiRequest<ConfirmReceiptResponse>(
      `/api/receiving/${encodeURIComponent(shipmentId.trim().toUpperCase())}/confirm`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),
  reportDiscrepancy: (shipmentId: string, payload: ReportDiscrepancyRequest) =>
    apiRequest<ReportDiscrepancyResponse>(
      `/api/receiving/${encodeURIComponent(shipmentId.trim().toUpperCase())}/discrepancy`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),
};
