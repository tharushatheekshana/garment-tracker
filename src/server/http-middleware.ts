// Shared HTTP helpers: CORS, sliding-window rate limiting, safe JSON parsing, and Auth/RBAC guards.
import type { AppRole } from '../contexts/role-context';
import type { AuthContext } from '../types/backend';
import { getCoreDatabase } from './core-database';
import { GateError } from './gate-database';

const rateBuckets = new Map<string, number[]>();

export function resetRateLimits() {
  rateBuckets.clear();
}

function clientFingerprint(request: Request): string {
  // Cloudflare always sets cf-connecting-ip; without it every client would share one bucket.
  const cloudflareIp = request.headers.get('cf-connecting-ip')?.trim();
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  const realIp = request.headers.get('x-real-ip')?.trim();
  return cloudflareIp || forwarded || realIp || 'local-client';
}

export function checkRateLimit(
  request: Request,
  bucket: string,
  options: { maxRequests: number; windowMs: number },
): void {
  const key = `${bucket}:${clientFingerprint(request)}`;
  const now = Date.now();
  const cutoff = now - options.windowMs;
  const recent = (rateBuckets.get(key) ?? []).filter((ts) => ts > cutoff);
  if (recent.length >= options.maxRequests) {
    throw new GateError('Too many requests. Please wait a moment and try again.', 429);
  }
  recent.push(now);
  rateBuckets.set(key, recent);
}

export function corsHeaders(request?: Request): Record<string, string> {
  const configured = process.env.ALLOWED_ORIGINS?.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  const requestOrigin = request?.headers.get('origin') ?? '';
  let allowOrigin = '*';
  if (configured && configured.length > 0) {
    allowOrigin = configured.includes(requestOrigin) ? requestOrigin : configured[0];
  } else if (requestOrigin) {
    allowOrigin = requestOrigin;
  }
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type, Idempotency-Key',
    'Cache-Control': 'no-store',
  };
}

export function optionsResponse(request?: Request): Response {
  return new Response(null, { status: 204, headers: corsHeaders(request) });
}

export function apiJson(data: unknown, status = 200, request?: Request): Response {
  return Response.json(data, { status, headers: corsHeaders(request) });
}

export function apiErrorResponse(error: unknown, request?: Request): Response {
  const status = error instanceof GateError ? error.status : 500;
  const message =
    error instanceof GateError
      ? error.message
      : 'The TrendyPass service could not complete this request.';
  return Response.json({ error: message }, { status, headers: corsHeaders(request) });
}

export async function parseJsonBody<T = Record<string, unknown>>(
  request: Request,
  maxBytes = 8192,
): Promise<T> {
  const contentLength = Number(request.headers.get('Content-Length'));
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    throw new GateError('Request payload is too large.', 413);
  }
  const raw = await request.text();
  if (raw.length > maxBytes) {
    throw new GateError('Request payload is too large.', 413);
  }
  if (!raw.trim()) {
    throw new GateError('Request body is required.', 400);
  }
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new GateError('Request body must be a JSON object.', 400);
    }
    return parsed as T;
  } catch (error) {
    if (error instanceof GateError) throw error;
    throw new GateError('Invalid JSON payload.', 400);
  }
}

export function extractBearerToken(request: Request): string | null {
  const header = request.headers.get('Authorization') ?? '';
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  return match ? match[1].trim() : null;
}

export function authenticateRequest(request: Request): AuthContext | null {
  const token = extractBearerToken(request);
  if (!token) return null;
  return getCoreDatabase().authenticateToken(token);
}

export function requireAuth(request: Request): AuthContext {
  const auth = authenticateRequest(request);
  if (!auth) {
    throw new GateError('Authentication required. Please sign in again.', 401);
  }
  return auth;
}

export function requireRole(request: Request, allowedRoles: readonly AppRole[]): AuthContext {
  const auth = requireAuth(request);
  if (!allowedRoles.includes(auth.user.role)) {
    throw new GateError(
      `Access denied. Role "${auth.user.role}" cannot perform this action.`,
      403,
    );
  }
  return auth;
}
