import { getDispatchDatabase } from '@/server/dispatch-database';
import { GateError } from '@/server/gate-database';
import { apiError, authorize, jsonResponse } from '@/server/gate-http';
import { triggerNotificationDelivery } from '@/server/notification-worker';
import type { CancelDispatchInput } from '@/types/dispatch';

export async function POST(request: Request, params: { id: string }) {
  try {
    authorize(request);
    const raw = await request.text();
    let body: CancelDispatchInput;
    try {
      body = JSON.parse(raw) as CancelDispatchInput;
    } catch {
      throw new GateError('Invalid JSON payload.', 400);
    }
    const dispatch = getDispatchDatabase().cancelDispatch(params.id, body);
    triggerNotificationDelivery();
    return jsonResponse({ dispatch });
  } catch (error) {
    return apiError(error);
  }
}
