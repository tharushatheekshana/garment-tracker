import { getCoreDatabase } from '@/server/core-database';
import { apiErrorResponse, apiJson, optionsResponse } from '@/server/http-middleware';

export function GET(request: Request) {
  try {
    const branches = getCoreDatabase().listBranches();
    return apiJson({ branches }, 200, request);
  } catch (error) {
    return apiErrorResponse(error, request);
  }
}

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}
