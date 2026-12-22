import { getCoreDatabase } from '@/server/core-database';
import {
  apiErrorResponse,
  apiJson,
  checkRateLimit,
  optionsResponse,
  parseJsonBody,
  requireRole,
} from '@/server/http-middleware';
import { reportDiscrepancy } from '@/server/receiving-service';

function extractShipmentId(request: Request, params?: Record<string, string>): string {
  const fromParams = params?.id?.trim();
  if (fromParams) return decodeURIComponent(fromParams);
  const match = /\/api\/receiving\/([^/]+)\/discrepancy\/?$/i.exec(new URL(request.url).pathname);
  return match ? decodeURIComponent(match[1]) : '';
}

export async function POST(request: Request, params?: Record<string, string>) {
  try {
    checkRateLimit(request, 'receiving-write', { maxRequests: 60, windowMs: 60_000 });
    const auth = requireRole(request, ['receiving', 'manager']);
    const shipmentId = extractShipmentId(request, params);
    const body = await parseJsonBody<Record<string, unknown>>(request);
    const result = reportDiscrepancy(getCoreDatabase(), auth, shipmentId, {
      countedPieces: Number(body.countedPieces),
      remark: typeof body.remark === 'string' ? body.remark : undefined,
      likelyCause: typeof body.likelyCause === 'string' ? body.likelyCause : undefined,
    });
    return apiJson(result, 201, request);
  } catch (error) {
    return apiErrorResponse(error, request);
  }
}

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}
