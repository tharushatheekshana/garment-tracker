// Imported only by +api routes and backend tests. Never import this from a screen.
import { type GateDatabase, getGateDatabase } from './gate-database';
import type {
  NotificationChannel,
  NotificationDeliveryReport,
  NotificationRecord,
} from '../types/gate';

export type DeliveryResult = { providerMessageId: string };

export type NotificationTransport = Record<
  NotificationChannel,
  (item: NotificationRecord) => Promise<DeliveryResult>
>;

function isDryRunAllowed() {
  // An explicit opt-in keeps demos/pilots working in production before SMS/email providers exist.
  if (process.env.GATE_NOTIFICATION_DRY_RUN === 'true') return true;
  return (
    process.env.NODE_ENV !== 'production' && process.env.GATE_NOTIFICATION_DRY_RUN !== 'false'
  );
}

async function postJson(
  url: string,
  body: Record<string, unknown>,
  headers: Record<string, string> = {},
): Promise<Record<string, unknown>> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  });
  const text = await response.text();
  if (!response.ok) {
    throw new Error(`Provider returned HTTP ${response.status}: ${text.slice(0, 200)}`);
  }
  try {
    return text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export function createDefaultTransport(): NotificationTransport {
  return {
    push: async (item) => {
      const endpoint = process.env.GATE_PUSH_ENDPOINT?.trim();
      const token = process.env.GATE_PUSH_ACCESS_TOKEN?.trim();
      const hasRealTarget = Boolean(endpoint || (token && item.recipient.startsWith('ExponentPushToken[')));
      if (!hasRealTarget) {
        if (isDryRunAllowed()) return { providerMessageId: `dry-run:push:${item.id}` };
        throw new Error('Push delivery provider is not configured (set GATE_PUSH_ENDPOINT).');
      }
      const url = endpoint || 'https://exp.host/--/api/v2/push/send';
      const data = await postJson(
        url,
        { to: item.recipient, title: item.subject, body: item.body, data: item.payload },
        token ? { Authorization: `Bearer ${token}` } : {},
      );
      const id =
        (data.data as { id?: string } | undefined)?.id ??
        (typeof data.id === 'string' ? data.id : `push:${item.id}`);
      return { providerMessageId: id };
    },
    sms: async (item) => {
      const url = process.env.GATE_SMS_WEBHOOK_URL?.trim();
      if (!url) {
        if (isDryRunAllowed()) return { providerMessageId: `dry-run:sms:${item.id}` };
        throw new Error('SMS delivery provider is not configured (set GATE_SMS_WEBHOOK_URL).');
      }
      const apiKey = process.env.GATE_SMS_API_KEY?.trim();
      const data = await postJson(
        url,
        {
          to: item.recipient,
          message: `${item.subject} — ${item.body}`,
          kind: item.kind,
          eventId: item.eventId,
          payload: item.payload,
        },
        apiKey ? { Authorization: `Bearer ${apiKey}` } : {},
      );
      return {
        providerMessageId: typeof data.id === 'string' ? data.id : `sms:${item.id}`,
      };
    },
    email: async (item) => {
      const url = process.env.GATE_EMAIL_WEBHOOK_URL?.trim();
      if (!url) {
        if (isDryRunAllowed()) return { providerMessageId: `dry-run:email:${item.id}` };
        throw new Error('Email delivery provider is not configured (set GATE_EMAIL_WEBHOOK_URL).');
      }
      const apiKey = process.env.GATE_EMAIL_API_KEY?.trim();
      const from = process.env.GATE_EMAIL_FROM?.trim() || 'noreply@trendypass.local';
      const data = await postJson(
        url,
        {
          from,
          to: item.recipient,
          subject: item.subject,
          text: item.body,
          kind: item.kind,
          eventId: item.eventId,
          payload: item.payload,
        },
        apiKey ? { Authorization: `Bearer ${apiKey}` } : {},
      );
      return {
        providerMessageId: typeof data.id === 'string' ? data.id : `email:${item.id}`,
      };
    },
  };
}

export class NotificationWorker {
  private db: GateDatabase;
  private transport: NotificationTransport;
  private baseBackoffMs: number;
  private maxBackoffMs: number;
  private now: () => Date;
  private batchSize: number;
  private active: Promise<NotificationDeliveryReport> | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(options: {
    db: GateDatabase;
    transport?: NotificationTransport;
    baseBackoffMs?: number;
    maxBackoffMs?: number;
    now?: () => Date;
    batchSize?: number;
  }) {
    this.db = options.db;
    this.transport = options.transport ?? createDefaultTransport();
    this.baseBackoffMs = options.baseBackoffMs ?? 5000;
    this.maxBackoffMs = options.maxBackoffMs ?? 300000;
    this.now = options.now ?? (() => new Date());
    this.batchSize = options.batchSize ?? 20;
  }

  processBatch(limit = this.batchSize): Promise<NotificationDeliveryReport> {
    if (this.active) return this.active;
    this.active = this.runBatch(limit).finally(() => {
      this.active = null;
    });
    return this.active;
  }

  private async runBatch(limit: number): Promise<NotificationDeliveryReport> {
    const nowDate = this.now();
    const claimed = this.db.claimDueNotifications(limit, nowDate.toISOString());
    let delivered = 0;
    let retried = 0;
    let failed = 0;
    const processedIds: string[] = [];

    for (const item of claimed) {
      processedIds.push(item.id);
      try {
        const result = await this.transport[item.channel](item);
        this.db.markNotificationDelivered(
          item.id,
          result.providerMessageId,
          this.now().toISOString(),
        );
        delivered++;
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Notification delivery failed.';
        if (item.attempts < item.maxAttempts) {
          const delayMs = Math.min(
            this.maxBackoffMs,
            this.baseBackoffMs * 2 ** Math.max(0, item.attempts - 1),
          );
          const retryAt = new Date(this.now().getTime() + delayMs).toISOString();
          this.db.markNotificationFailed(item.id, message, retryAt);
          retried++;
        } else {
          this.db.markNotificationFailed(item.id, message, null);
          failed++;
        }
      }
    }

    return {
      claimed: claimed.length,
      delivered,
      retried,
      failed,
      processedIds,
    };
  }

  start(intervalMs = 15000) {
    if (this.timer) return;
    this.timer = setInterval(() => {
      void this.processBatch().catch(() => {});
    }, intervalMs);
    this.timer.unref?.();
  }

  stop() {
    if (!this.timer) return;
    clearInterval(this.timer);
    this.timer = null;
  }
}

let worker: NotificationWorker | undefined;

export function getNotificationWorker() {
  if (!worker) {
    worker = new NotificationWorker({ db: getGateDatabase() });
    worker.start();
  }
  return worker;
}

export function triggerNotificationDelivery() {
  void getNotificationWorker()
    .processBatch()
    .catch(() => {});
}
