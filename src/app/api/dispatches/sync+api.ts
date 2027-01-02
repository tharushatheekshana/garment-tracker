import { getDispatchDatabase } from '@/server/dispatch-database';
import { GateError } from '@/server/gate-database';
import { apiError, authorize, jsonResponse } from '@/server/gate-http';
import type { OfflineSyncInputItem } from '@/types/dispatch';

export function GET(request: Request) {
  try {
    authorize(request);
    return jsonResponse(getDispatchDatabase().getOfflineQueue());
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: Request) {
  try {
    authorize(request);
    const raw = await request.text();
    let items: OfflineSyncInputItem[] = [];
    if (raw.trim().length > 0) {
      if (raw.length > 65536) throw new GateError('Sync payload is too large.', 413);
      let body: { items?: OfflineSyncInputItem[] };
      try {
        body = JSON.parse(raw) as { items?: OfflineSyncInputItem[] };
      } catch {
        throw new GateError('Invalid JSON payload.', 400);
      }
      if (body.items !== undefined && !Array.isArray(body.items)) {
        throw new GateError('items must be an array.', 400);
      }
      items = body.items ?? [];
    }
    return jsonResponse(getDispatchDatabase().syncOfflineDispatches(items));
  } catch (error) {
    return apiError(error);
  }
}
