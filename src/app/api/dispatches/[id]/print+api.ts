import { getDispatchDatabase } from '@/server/dispatch-database';
import { GateError } from '@/server/gate-database';
import { apiError, authorize, jsonResponse } from '@/server/gate-http';
import type { PrintDispatchInput } from '@/types/dispatch';

export async function POST(request: Request, params: { id: string }) {
  try {
    authorize(request);
    const raw = await request.text();
    let body: PrintDispatchInput;
    try {
      body = JSON.parse(raw) as PrintDispatchInput;
    } catch {
      throw new GateError('Invalid JSON payload.', 400);
    }
    const result = getDispatchDatabase().recordPrint(params.id, body);
    return jsonResponse(result);
  } catch (error) {
    return apiError(error);
  }
}
