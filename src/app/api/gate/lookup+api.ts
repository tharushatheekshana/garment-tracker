import { GateError, getGateDatabase } from '@/server/gate-database';
import { apiError, authorize, jsonResponse } from '@/server/gate-http';
import { triggerNotificationDelivery } from '@/server/notification-worker';
import type { ScanMode } from '@/types/gate';

export function GET(request: Request) {
  try {
    authorize(request);
    const { searchParams } = new URL(request.url);
    const db = getGateDatabase();

    if (searchParams.get('audit') === '1') {
      const rawLimit = Number(searchParams.get('limit') ?? '50');
      const limit = Number.isFinite(rawLimit) ? rawLimit : 50;
      return jsonResponse({ entries: db.manualLookupAudits(limit) });
    }

    const id = searchParams.get('id') ?? '';
    const rawMode = searchParams.get('mode');
    if (rawMode && rawMode !== 'exit' && rawMode !== 'entry') {
      throw new GateError('Mode must be "exit" or "entry".', 400);
    }
    const mode: ScanMode = rawMode === 'entry' ? 'entry' : 'exit';
    const officerId = searchParams.get('officerId') ?? undefined;
    const reason = searchParams.get('reason') ?? undefined;

    const result = db.lookupPass({ transferId: id, officerId, mode, reason });
    triggerNotificationDelivery();
    if (!result.found) {
      return Response.json(
        { error: 'Transfer pass not found.', ...result },
        { status: 404, headers: { 'Cache-Control': 'no-store' } },
      );
    }
    return jsonResponse(result);
  } catch (error) {
    return apiError(error);
  }
}
