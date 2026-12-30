import { getGateDatabase } from '@/server/gate-database';
import { apiError, authorize, jsonResponse } from '@/server/gate-http';

export function GET(request: Request) {
  try {
    authorize(request);
    const day = new URL(request.url).searchParams.get('day') ?? undefined;
    return jsonResponse(getGateDatabase().summary(day));
  } catch (error) {
    return apiError(error);
  }
}
