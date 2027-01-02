import { getDispatchDatabase } from '@/server/dispatch-database';
import { apiError, authorize, jsonResponse } from '@/server/gate-http';

export function GET(request: Request, params: { id: string }) {
  try {
    authorize(request);
    return jsonResponse(getDispatchDatabase().getPass(params.id));
  } catch (error) {
    return apiError(error);
  }
}
