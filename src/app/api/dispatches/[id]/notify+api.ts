import { getDispatchDatabase } from '@/server/dispatch-database';
import { GateError } from '@/server/gate-database';
import { apiError, authorize, jsonResponse } from '@/server/gate-http';
import { triggerNotificationDelivery } from '@/server/notification-worker';
import type { NotifyDispatchInput } from '@/types/dispatch';

export async function POST(request: Request, params: { id: string }) {
  try {
    authorize(request);
    const raw = await request.text();
    let body: NotifyDispatchInput;
    try {
      body = JSON.parse(raw) as NotifyDispatchInput;
    } catch {
      throw new GateError('Invalid JSON payload.', 400);
    }
    const result = getDispatchDatabase().notifyDispatch(params.id, body);
    triggerNotificationDelivery();
    return jsonResponse(result);
  } catch (error) {
    return apiError(error);
  }
}
