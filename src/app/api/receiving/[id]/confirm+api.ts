import { getCoreDatabase } from '@/server/core-database';
import {
  apiErrorResponse,
  apiJson,
  checkRateLimit,
  optionsResponse,
  parseJsonBody,
  requireRole,
} from '@/server/http-middleware';
import { confirmReceipt } from '@/server/receiving-service';

function extractShipmentId(request: Request, params?: Record<string, string>): string {
  const fromParams = params?.id?.trim();
  if (fromParams) return decodeURIComponent(fromParams);
  const match = /\/api\/receiving\/([^/]+)\/confirm\/?$/i.exec(new URL(request.url).pathname);
  return match ? decodeURIComponent(match[1]) : '';
}

export async function POST(request: Request, params?: Record<string, string>) {
  try {
    checkRateLimit(request, 'receiving-write', { maxRequests: 60, windowMs: 60_000 });
    const auth = requireRole(request, ['receiving', 'manager']);
    const shipmentId = extractShipmentId(request, params);
    const body = await parseJsonBody<Record<string, unknown>>(request);
    const result = confirmReceipt(getCoreDatabase(), auth, shipmentId, {
      countedPieces: Number(body.countedPieces),
    });
    return apiJson(result, 200, request);
  } catch (error) {
    return apiErrorResponse(error, request);
  }
}

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}
