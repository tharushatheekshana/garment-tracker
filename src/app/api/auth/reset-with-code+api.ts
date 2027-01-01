import { getCoreDatabase } from '@/server/core-database';
import { GateError } from '@/server/gate-database';
import {
  apiErrorResponse,
  apiJson,
  checkRateLimit,
  optionsResponse,
  parseJsonBody,
} from '@/server/http-middleware';
import type { ResetWithCodeRequest } from '@/types/backend';

export async function POST(request: Request) {
  try {
    checkRateLimit(request, 'auth:reset-with-code', { maxRequests: 10, windowMs: 15 * 60 * 1000 });
    const body = await parseJsonBody<Partial<ResetWithCodeRequest>>(request);
    if (
      typeof body.employeeId !== 'string' ||
      typeof body.code !== 'string' ||
      typeof body.newPassword !== 'string'
    ) {
      throw new GateError('Provide employeeId, 6-digit code, and newPassword.', 400);
    }
    const result = getCoreDatabase().resetPasswordWithCode({
      employeeId: body.employeeId,
      code: body.code,
      newPassword: body.newPassword,
    });
    return apiJson(result, 200, request);
  } catch (error) {
    return apiErrorResponse(error, request);
  }
}

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}
