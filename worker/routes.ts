// Static route table for the Cloudflare Worker. It mirrors the Expo Router `+api.ts` files so the
// exact same handlers run on Workers without the Metro/expo-server build pipeline.
import * as authChangePassword from '@/app/api/auth/change-password+api';
import * as authForgotPassword from '@/app/api/auth/forgot-password+api';
import * as authLogin from '@/app/api/auth/login+api';
import * as authLogout from '@/app/api/auth/logout+api';
import * as authMe from '@/app/api/auth/me+api';
import * as authResetWithCode from '@/app/api/auth/reset-with-code+api';
import * as branches from '@/app/api/branches+api';
import * as gateConfig from '@/app/api/gate/config+api';
import * as gateDemo from '@/app/api/gate/demo+api';
import * as gateLookup from '@/app/api/gate/lookup+api';
import * as gateNotifications from '@/app/api/gate/notifications+api';
import * as gateScans from '@/app/api/gate/scans+api';
import * as gateShipments from '@/app/api/gate/shipments+api';
import * as gateSummary from '@/app/api/gate/summary+api';
import * as health from '@/app/api/health+api';
import * as profile from '@/app/api/profile+api';
import * as receivingConfirm from '@/app/api/receiving/[id]/confirm+api';
import * as receivingDiscrepancy from '@/app/api/receiving/[id]/discrepancy+api';
import * as receivingShipments from '@/app/api/receiving/shipments+api';
import { corsHeaders } from '@/server/http-middleware';

type Method = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE' | 'OPTIONS';
type Handler = (request: Request, params?: Record<string, string>) => Response | Promise<Response>;
type RouteModule = Partial<Record<Method, Handler>>;

const ROUTES: { path: string; module: RouteModule }[] = [
  { path: '/api/health', module: health },
  { path: '/api/branches', module: branches },
  { path: '/api/profile', module: profile },
  { path: '/api/auth/login', module: authLogin },
  { path: '/api/auth/logout', module: authLogout },
  { path: '/api/auth/me', module: authMe },
  { path: '/api/auth/change-password', module: authChangePassword },
  { path: '/api/auth/forgot-password', module: authForgotPassword },
  { path: '/api/auth/reset-with-code', module: authResetWithCode },
  { path: '/api/gate/config', module: gateConfig },
  { path: '/api/gate/demo', module: gateDemo },
  { path: '/api/gate/lookup', module: gateLookup },
  { path: '/api/gate/notifications', module: gateNotifications },
  { path: '/api/gate/scans', module: gateScans },
  { path: '/api/gate/shipments', module: gateShipments },
  { path: '/api/gate/summary', module: gateSummary },
  { path: '/api/receiving/shipments', module: receivingShipments },
  { path: '/api/receiving/:id/confirm', module: receivingConfirm },
  { path: '/api/receiving/:id/discrepancy', module: receivingDiscrepancy },
];

const COMPILED = ROUTES.map((route) => {
  const keys: string[] = [];
  const pattern = route.path.replace(/:([A-Za-z]+)/g, (_match, key: string) => {
    keys.push(key);
    return '([^/]+)';
  });
  return { keys, regex: new RegExp(`^${pattern}/?$`), module: route.module };
});

function json(status: number, body: unknown, request: Request): Response {
  return Response.json(body, { status, headers: corsHeaders(request) });
}

export async function dispatch(request: Request): Promise<Response> {
  const { pathname } = new URL(request.url);
  for (const route of COMPILED) {
    const match = route.regex.exec(pathname);
    if (!match) continue;
    const params: Record<string, string> = {};
    route.keys.forEach((key, index) => {
      params[key] = match[index + 1];
    });
    const method = request.method.toUpperCase() as Method;
    const handler = route.module[method];
    if (handler) return handler(request, params);
    if (method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(request) });
    }
    return json(405, { error: `Method ${method} is not allowed for this endpoint.` }, request);
  }
  return json(404, { error: 'Endpoint not found.' }, request);
}
