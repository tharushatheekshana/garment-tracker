import { getDispatchDatabase } from '@/server/dispatch-database';
import { GateError } from '@/server/gate-database';
import { apiError, authorize, jsonResponse } from '@/server/gate-http';
import type { CreateDispatchInput, UpdateDispatchInput } from '@/types/dispatch';

async function readJson<T>(request: Request): Promise<T> {
  const raw = await request.text();
  if (raw.length > 16384) throw new GateError('Request payload is too large.', 413);
  try {
    return JSON.parse(raw) as T;
  } catch {
    throw new GateError('Invalid JSON payload.', 400);
  }
}

export function GET(request: Request) {
  try {
    authorize(request);
    const { searchParams } = new URL(request.url);
    const q = searchParams.get('q') ?? '';
    const filter = searchParams.get('filter') ?? 'all';
    return jsonResponse(getDispatchDatabase().listDispatches(q, filter));
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: Request) {
  try {
    authorize(request);
    const body = await readJson<CreateDispatchInput>(request);
    const dispatch = getDispatchDatabase().createDispatch(body);
    return Response.json(
      {
        dispatch,
        passToken: dispatch.passToken,
        signedHash: dispatch.signedHash,
        signedUrl: dispatch.signedUrl,
      },
      { status: 201, headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    return apiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    authorize(request);
    const body = await readJson<UpdateDispatchInput>(request);
    if (!body?.id || typeof body.id !== 'string') {
      throw new GateError('Provide a dispatch id to update.', 400);
    }
    const dispatch = getDispatchDatabase().updateDispatch(body.id, body);
    return jsonResponse({ dispatch, passToken: dispatch.passToken });
  } catch (error) {
    return apiError(error);
  }
}
