import { getDispatchDatabase } from '@/server/dispatch-database';
import { GateError } from '@/server/gate-database';
import { apiError, authorize, jsonResponse } from '@/server/gate-http';
import type { UpdateDispatchInput } from '@/types/dispatch';

export function GET(request: Request, params: { id: string }) {
  try {
    authorize(request);
    const dispatch = getDispatchDatabase().getDispatch(params.id);
    return jsonResponse({ dispatch, passToken: dispatch.passToken });
  } catch (error) {
    return apiError(error);
  }
}

export async function PATCH(request: Request, params: { id: string }) {
  try {
    authorize(request);
    const raw = await request.text();
    if (raw.length > 16384) throw new GateError('Request payload is too large.', 413);
    let body: UpdateDispatchInput;
    try {
      body = JSON.parse(raw) as UpdateDispatchInput;
    } catch {
      throw new GateError('Invalid JSON payload.', 400);
    }
    const dispatch = getDispatchDatabase().updateDispatch(params.id, body);
    return jsonResponse({ dispatch, passToken: dispatch.passToken });
  } catch (error) {
    return apiError(error);
  }
}
