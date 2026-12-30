import { GateError, getGateDatabase } from '@/server/gate-database';
import { apiError, authorize, jsonResponse } from '@/server/gate-http';
import { getNotificationWorker } from '@/server/notification-worker';
import type { NotificationChannel, NotificationStatus } from '@/types/gate';

const VALID_STATUSES = new Set<NotificationStatus>(['pending', 'processing', 'delivered', 'failed']);
const VALID_CHANNELS = new Set<NotificationChannel>(['push', 'sms', 'email']);

export function GET(request: Request) {
  try {
    authorize(request);
    const { searchParams } = new URL(request.url);
    const statusParam = searchParams.get('status') ?? undefined;
    const channelParam = searchParams.get('channel') ?? undefined;
    if (statusParam && !VALID_STATUSES.has(statusParam as NotificationStatus)) {
      throw new GateError('Invalid notification status filter.', 400);
    }
    if (channelParam && !VALID_CHANNELS.has(channelParam as NotificationChannel)) {
      throw new GateError('Invalid notification channel filter.', 400);
    }
    const rawLimit = Number(searchParams.get('limit') ?? '50');
    const limit = Number.isFinite(rawLimit) ? rawLimit : 50;
    return jsonResponse(
      getGateDatabase().notifications({
        status: statusParam as NotificationStatus | undefined,
        channel: channelParam as NotificationChannel | undefined,
        limit,
      }),
    );
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: Request) {
  try {
    authorize(request);
    const { searchParams } = new URL(request.url);
    const rawLimit = Number(searchParams.get('limit') ?? '20');
    const limit = Number.isFinite(rawLimit) ? rawLimit : 20;
    const report = await getNotificationWorker().processBatch(limit);
    const { summary } = getGateDatabase().notifications({ limit: 1 });
    return jsonResponse({ report, summary });
  } catch (error) {
    return apiError(error);
  }
}
