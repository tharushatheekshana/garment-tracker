import { getDispatchDatabase } from '@/server/dispatch-database';
import { apiError, authorize, jsonResponse } from '@/server/gate-http';

export function PATCH(request: Request, params: { id: string }) {
  try {
    authorize(request);
    return jsonResponse(getDispatchDatabase().markAlertRead(params.id));
  } catch (error) {
    return apiError(error);
  }
}
