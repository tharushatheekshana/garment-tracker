import { getCoreDatabase } from '@/server/core-database';
import {
  apiErrorResponse,
  apiJson,
  optionsResponse,
  requireRole,
} from '@/server/http-middleware';
import { listIncomingShipments } from '@/server/receiving-service';

export function GET(request: Request) {
  try {
    const auth = requireRole(request, ['receiving', 'manager']);
    const url = new URL(request.url);
    const branchId = url.searchParams.get('branchId') ?? undefined;
    const filter = url.searchParams.get('filter') ?? undefined;
    const query = url.searchParams.get('q') ?? undefined;
    const data = listIncomingShipments(getCoreDatabase(), {
      branchId,
      filter,
      query,
      auth,
    });
    return apiJson(data, 200, request);
  } catch (error) {
    return apiErrorResponse(error, request);
  }
}

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}
