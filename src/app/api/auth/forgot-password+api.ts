import { getCoreDatabase } from '@/server/core-database';
import { GateError } from '@/server/gate-database';
import {
  apiErrorResponse,
  apiJson,
  checkRateLimit,
  optionsResponse,
  parseJsonBody,
} from '@/server/http-middleware';
import type { ForgotPasswordRequest } from '@/types/backend';

export async function POST(request: Request) {
  try {
    checkRateLimit(request, 'auth:forgot-password', { maxRequests: 10, windowMs: 15 * 60 * 1000 });
    const body = await parseJsonBody<Partial<ForgotPasswordRequest>>(request);
    if (typeof body.employeeId !== 'string' || typeof body.branchId !== 'string') {
      throw new GateError('Provide both employeeId and branchId.', 400);
    }
    const result = getCoreDatabase().requestPasswordReset({
      employeeId: body.employeeId,
      branchId: body.branchId,
      phone: typeof body.phone === 'string' ? body.phone : undefined,
    });
    return apiJson(result, 201, request);
  } catch (error) {
    return apiErrorResponse(error, request);
  }
}

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}
