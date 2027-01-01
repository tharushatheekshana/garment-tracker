import { getCoreDatabase } from '@/server/core-database';
import { GateError } from '@/server/gate-database';
import {
  apiErrorResponse,
  apiJson,
  checkRateLimit,
  optionsResponse,
  parseJsonBody,
  requireAuth,
} from '@/server/http-middleware';
import type { ChangePasswordRequest } from '@/types/backend';

export async function POST(request: Request) {
  try {
    const auth = requireAuth(request);
    checkRateLimit(request, 'auth:change-password', { maxRequests: 10, windowMs: 15 * 60 * 1000 });
    const body = await parseJsonBody<Partial<ChangePasswordRequest>>(request);
    if (typeof body.currentPassword !== 'string' || typeof body.newPassword !== 'string') {
      throw new GateError('Provide both currentPassword and newPassword.', 400);
    }
    const result = getCoreDatabase().changePassword(auth, {
      currentPassword: body.currentPassword,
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
