import { getCoreDatabase } from '@/server/core-database';
import { GateError } from '@/server/gate-database';
import {
  apiErrorResponse,
  apiJson,
  checkRateLimit,
  optionsResponse,
  parseJsonBody,
} from '@/server/http-middleware';
import type { LoginRequest } from '@/types/backend';

export async function POST(request: Request) {
  try {
    checkRateLimit(request, 'auth:login', { maxRequests: 20, windowMs: 5 * 60 * 1000 });
    const body = await parseJsonBody<Partial<LoginRequest>>(request);
    if (typeof body.employeeId !== 'string' || typeof body.password !== 'string') {
      throw new GateError('Enter both Employee ID and password.', 400);
    }
    const result = getCoreDatabase().login({
      employeeId: body.employeeId,
      password: body.password,
      branchId: typeof body.branchId === 'string' ? body.branchId : undefined,
      deviceLabel: typeof body.deviceLabel === 'string' ? body.deviceLabel : undefined,
    });
    return apiJson(result, 200, request);
  } catch (error) {
    return apiErrorResponse(error, request);
  }
}

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}
