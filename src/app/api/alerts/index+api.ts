import { getDispatchDatabase } from '@/server/dispatch-database';
import { GateError } from '@/server/gate-database';
import { apiError, authorize, jsonResponse } from '@/server/gate-http';
import type { OfficerAlertFilter } from '@/types/dispatch';

export function GET(request: Request) {
  try {
    authorize(request);
    const rawFilter = new URL(request.url).searchParams.get('filter') ?? 'all';
    if (rawFilter !== 'all' && rawFilter !== 'unread' && rawFilter !== 'synced') {
      throw new GateError('Filter must be "all", "unread", or "synced".', 400);
    }
    return jsonResponse(getDispatchDatabase().listAlerts(rawFilter as OfficerAlertFilter));
  } catch (error) {
    return apiError(error);
  }
}
