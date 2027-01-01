import { getCoreDatabase } from '@/server/core-database';
import { apiErrorResponse, apiJson, optionsResponse, requireAuth } from '@/server/http-middleware';

export function POST(request: Request) {
  try {
    const auth = requireAuth(request);
    getCoreDatabase().logout(auth.session.id);
    return apiJson({ loggedOut: true }, 200, request);
  } catch (error) {
    return apiErrorResponse(error, request);
  }
}

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}
