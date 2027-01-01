import { apiErrorResponse, apiJson, optionsResponse, requireAuth } from '@/server/http-middleware';

export function GET(request: Request) {
  try {
    const auth = requireAuth(request);
    return apiJson(auth, 200, request);
  } catch (error) {
    return apiErrorResponse(error, request);
  }
}

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}
