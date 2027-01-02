import { getDispatchDatabase } from '@/server/dispatch-database';
import { apiError, authorize, jsonResponse } from '@/server/gate-http';

export function GET(request: Request) {
  try {
    authorize(request);
    return jsonResponse(getDispatchDatabase().masterData());
  } catch (error) {
    return apiError(error);
  }
}
