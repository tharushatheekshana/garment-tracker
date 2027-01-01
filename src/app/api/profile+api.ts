import { getCoreDatabase } from '@/server/core-database';
import {
  apiErrorResponse,
  apiJson,
  optionsResponse,
  parseJsonBody,
  requireAuth,
} from '@/server/http-middleware';
import type { ProfilePatchRequest } from '@/types/backend';

export function GET(request: Request) {
  try {
    const auth = requireAuth(request);
    const profile = getCoreDatabase().getProfile(auth.user.id);
    return apiJson(profile, 200, request);
  } catch (error) {
    return apiErrorResponse(error, request);
  }
}

export async function PATCH(request: Request) {
  try {
    const auth = requireAuth(request);
    const body = await parseJsonBody<Record<string, unknown>>(request);
    const patch: ProfilePatchRequest = {};
    if ('languageId' in body) patch.languageId = body.languageId as string;
    if ('scanSoundEnabled' in body) patch.scanSoundEnabled = body.scanSoundEnabled as boolean;
    if ('branchId' in body) patch.branchId = body.branchId as string;
    const updated = getCoreDatabase().updateProfile(auth.user.id, patch);
    return apiJson(updated, 200, request);
  } catch (error) {
    return apiErrorResponse(error, request);
  }
}

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}
