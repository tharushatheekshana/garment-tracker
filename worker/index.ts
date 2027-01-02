// TrendyPass backend on Cloudflare Workers.
// A single SQLite-backed Durable Object owns the database and runs the existing synchronous
// backend code (src/server/*), giving serialized, transactional access in one place.
import { DurableObject } from 'cloudflare:workers';

import { getNotificationWorker } from '@/server/notification-worker';

import { dispatch } from './routes';

type Env = {
  TRENDYPASS: {
    idFromName(name: string): unknown;
    get(id: unknown, options?: { locationHint?: string }): { fetch(request: Request): Promise<Response> };
  };
};

const DELIVER_PATH = '/__internal/deliver';

export class TrendyPassBackend extends DurableObject {
  constructor(ctx: DurableObjectState, env: unknown) {
    super(ctx, env);
    (globalThis as { __TP_STORAGE__?: unknown }).__TP_STORAGE__ = ctx.storage;
  }

  async fetch(request: Request): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === DELIVER_PATH) {
      const report = await getNotificationWorker().processBatch(20);
      return Response.json(report);
    }
    return dispatch(request);
  }
}

function backend(env: Env) {
  // Hint Asia-Pacific so the database sits close to the Sri Lankan factories.
  return env.TRENDYPASS.get(env.TRENDYPASS.idFromName('primary'), { locationHint: 'apac' });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname.startsWith('/api/')) {
      return backend(env).fetch(request);
    }
    if (pathname === '/') {
      return Response.json({ service: 'TrendyPass API', status: 'ok', health: '/api/health' });
    }
    return Response.json({ error: 'Not found.' }, { status: 404 });
  },

  // Cron trigger: deliver queued push / SMS / email notifications with retry backoff.
  async scheduled(_event: unknown, env: Env, ctx: { waitUntil(promise: Promise<unknown>): void }) {
    ctx.waitUntil(backend(env).fetch(new Request(`https://internal.invalid${DELIVER_PATH}`)));
  },
};
