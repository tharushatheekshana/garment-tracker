import { expect, test } from '@playwright/test';

import {
  OPTIONS as confirmOptions,
  POST as confirmPost,
} from '../src/app/api/receiving/[id]/confirm+api';
import {
  OPTIONS as discrepancyOptions,
  POST as discrepancyPost,
} from '../src/app/api/receiving/[id]/discrepancy+api';
import {
  GET as receivingShipmentsGet,
  OPTIONS as receivingShipmentsOptions,
} from '../src/app/api/receiving/shipments+api';
import { CoreDatabase, setCoreDatabaseForTests } from '../src/server/core-database';
import { GateDatabase } from '../src/server/gate-database';
import { resetRateLimits } from '../src/server/http-middleware';
import type {
  ConfirmReceiptResponse,
  ReceivingShipmentsResponse,
  ReportDiscrepancyResponse,
} from '../src/types/receiving';

function jsonRequest(
  url: string,
  options: { method?: string; body?: unknown; token?: string } = {},
): Request {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }
  return new Request(url, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
}

function setupTestDb(filePath?: string) {
  resetRateLimits();
  const gateDb = new GateDatabase(filePath ?? ':memory:', true);
  const coreDb = new CoreDatabase(gateDb.getConnection(), true);
  setCoreDatabaseForTests(coreDb);
  const receivingToken = coreDb.login({
    employeeId: 'TRD-05109',
    password: 'TRD#pass26',
  }).token;
  const managerToken = coreDb.login({
    employeeId: 'TRD-01042',
    password: 'TRD#pass26',
  }).token;
  const dispatchToken = coreDb.login({
    employeeId: 'TRD-03814',
    password: 'TRD#pass26',
  }).token;
  const gateToken = coreDb.login({
    employeeId: 'TRD-04217',
    password: 'TRD#pass26',
  }).token;

  return {
    gateDb,
    coreDb,
    receivingToken,
    managerToken,
    dispatchToken,
    gateToken,
    cleanup() {
      setCoreDatabaseForTests(undefined);
      gateDb.close();
    },
  };
}

test('GET /api/receiving/shipments enforces RBAC, returns live shift counters, and supports filter/search', async () => {
  const ctx = setupTestDb();
  try {
    // CORS preflight
    expect(receivingShipmentsOptions(jsonRequest('http://localhost/api/receiving/shipments')).status).toBe(204);

    // Unauthenticated -> 401
    const unauth = receivingShipmentsGet(jsonRequest('http://localhost/api/receiving/shipments'));
    expect(unauth.status).toBe(401);

    // Dispatch and Gate roles -> 403
    const forbiddenDispatch = receivingShipmentsGet(
      jsonRequest('http://localhost/api/receiving/shipments', { token: ctx.dispatchToken }),
    );
    expect(forbiddenDispatch.status).toBe(403);
    const forbiddenGate = receivingShipmentsGet(
      jsonRequest('http://localhost/api/receiving/shipments', { token: ctx.gateToken }),
    );
    expect(forbiddenGate.status).toBe(403);

    // Receiving role -> 200 with Washing Plant Katunayake live incoming transfers & shift counters
    const res = receivingShipmentsGet(
      jsonRequest('http://localhost/api/receiving/shipments', { token: ctx.receivingToken }),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as ReceivingShipmentsResponse;
    expect(body.branch.id).toBe('washing-katunayake');
    expect(body.summary.totalToday).toBe(5);
    expect(body.summary.expected).toBe(3); // 0425 arrived + 0420 in-transit + 0422 awaiting-exit
    expect(body.summary.arrived).toBe(3); // 0425 arrived + 0406 received + 0418 flagged
    expect(body.summary.received).toBe(1); // 0406
    expect(body.summary.flagged).toBe(1); // 0418
    expect(body.filters).toEqual({ all: 5, arriving: 2, flagged: 1 });
    expect(body.featured?.id).toBe('TRF-2610-0425');

    // Manager role can query explicit branchId + filter + search query
    const flaggedRes = receivingShipmentsGet(
      jsonRequest(
        'http://localhost/api/receiving/shipments?branchId=washing-katunayake&filter=flagged',
        { token: ctx.managerToken },
      ),
    );
    expect(flaggedRes.status).toBe(200);
    const flaggedBody = (await flaggedRes.json()) as ReceivingShipmentsResponse;
    expect(flaggedBody.shipments.map((s) => s.id)).toEqual(['TRF-2610-0418']);
    expect(flaggedBody.shipments[0].discrepancy?.id).toBe('DSP-2610-014');
    expect(flaggedBody.shipments[0].custody.length).toBeGreaterThanOrEqual(2);

    const searchRes = receivingShipmentsGet(
      jsonRequest('http://localhost/api/receiving/shipments?q=CP-1184', {
        token: ctx.receivingToken,
      }),
    );
    expect(searchRes.status).toBe(200);
    const searchBody = (await searchRes.json()) as ReceivingShipmentsResponse;
    expect(searchBody.shipments.map((s) => s.id)).toEqual(['TRF-2610-0420']);

    // Invalid filter -> 400; unknown branch -> 404
    expect(
      receivingShipmentsGet(
        jsonRequest('http://localhost/api/receiving/shipments?filter=bogus', {
          token: ctx.receivingToken,
        }),
      ).status,
    ).toBe(400);
    expect(
      receivingShipmentsGet(
        jsonRequest('http://localhost/api/receiving/shipments?branchId=unknown-branch', {
          token: ctx.managerToken,
        }),
      ).status,
    ).toBe(404);
  } finally {
    ctx.cleanup();
  }
});

test('POST /api/receiving/:id/confirm transitions matching count to received, logs audit, and updates counters', async () => {
  const ctx = setupTestDb(test.info().outputPath('receiving-confirm.sqlite'));
  try {
    expect(confirmOptions(jsonRequest('http://localhost/api/receiving/TRF-2610-0420/confirm')).status).toBe(204);

    // Mismatch count -> 400
    const mismatchRes = await confirmPost(
      jsonRequest('http://localhost/api/receiving/TRF-2610-0420/confirm', {
        method: 'POST',
        token: ctx.receivingToken,
        body: { countedPieces: 1790 },
      }),
      { id: 'TRF-2610-0420' },
    );
    expect(mismatchRes.status).toBe(400);

    // Invalid transition (awaiting-exit -> received) -> 409
    const invalidStateRes = await confirmPost(
      jsonRequest('http://localhost/api/receiving/TRF-2610-0422/confirm', {
        method: 'POST',
        token: ctx.receivingToken,
        body: { countedPieces: 640 },
      }),
      { id: 'TRF-2610-0422' },
    );
    expect(invalidStateRes.status).toBe(409);

    // Exact match on in-transit TRF-2610-0420 (1,800 pcs) -> 200 received
    const okRes = await confirmPost(
      jsonRequest('http://localhost/api/receiving/TRF-2610-0420/confirm', {
        method: 'POST',
        token: ctx.receivingToken,
        body: { countedPieces: 1800 },
      }),
      { id: 'TRF-2610-0420' },
    );
    expect(okRes.status).toBe(200);
    const confirmed = (await okRes.json()) as ConfirmReceiptResponse;
    expect(confirmed.shipment.id).toBe('TRF-2610-0420');
    expect(confirmed.shipment.status).toBe('received');
    expect(confirmed.shipment.receivedPieces).toBe(1800);
    expect(confirmed.auditEventId).toMatch(/^evt_/);

    // Audit trail recorded 'received' event
    const events = ctx.coreDb.listAuditEvents('TRF-2610-0420');
    expect(events.some((e) => e.eventType === 'received' && e.toStatus === 'received')).toBe(true);

    // Live counters updated immediately
    const listAfter = (await receivingShipmentsGet(
      jsonRequest('http://localhost/api/receiving/shipments', { token: ctx.receivingToken }),
    ).json()) as ReceivingShipmentsResponse;
    expect(listAfter.summary.received).toBe(2);
    expect(listAfter.summary.expected).toBe(2);

    // Duplicate confirm -> 409
    const duplicateRes = await confirmPost(
      jsonRequest('http://localhost/api/receiving/TRF-2610-0420/confirm', {
        method: 'POST',
        token: ctx.receivingToken,
        body: { countedPieces: 1800 },
      }),
      { id: 'TRF-2610-0420' },
    );
    expect(duplicateRes.status).toBe(409);

    // Recounting a flagged shipment (TRF-2610-0418) with exact count resolves discrepancy -> received
    const recountRes = await confirmPost(
      jsonRequest('http://localhost/api/receiving/TRF-2610-0418/confirm', {
        method: 'POST',
        token: ctx.receivingToken,
        body: { countedPieces: 1500 },
      }),
      { id: 'TRF-2610-0418' },
    );
    expect(recountRes.status).toBe(200);
    const recountBody = (await recountRes.json()) as ConfirmReceiptResponse;
    expect(recountBody.shipment.status).toBe('received');
    expect(recountBody.shipment.discrepancy?.status).toBe('resolved');
  } finally {
    ctx.cleanup();
  }
});

test('POST /api/receiving/:id/discrepancy flags shipment, creates DSP case with delta/remark, and raises alerts', async () => {
  const ctx = setupTestDb(test.info().outputPath('receiving-discrepancy.sqlite'));
  try {
    expect(
      discrepancyOptions(jsonRequest('http://localhost/api/receiving/TRF-2610-0425/discrepancy')).status,
    ).toBe(204);

    // Exact matching count -> 400
    const matchRes = await discrepancyPost(
      jsonRequest('http://localhost/api/receiving/TRF-2610-0425/discrepancy', {
        method: 'POST',
        token: ctx.receivingToken,
        body: { countedPieces: 1500, remark: 'Should use confirm' },
      }),
      { id: 'TRF-2610-0425' },
    );
    expect(matchRes.status).toBe(400);

    // Shortage on arrived TRF-2610-0425 (1,480 vs 1,500 declared) -> 201 flagged + DSP-2610-015 + alerts
    const discRes = await discrepancyPost(
      jsonRequest('http://localhost/api/receiving/TRF-2610-0425/discrepancy', {
        method: 'POST',
        token: ctx.receivingToken,
        body: {
          countedPieces: 1480,
          remark: '1 bundle missing, seal intact',
        },
      }),
      { id: 'TRF-2610-0425' },
    );
    expect(discRes.status).toBe(201);
    const body = (await discRes.json()) as ReportDiscrepancyResponse;
    expect(body.discrepancy.id).toBe('DSP-2610-015');
    expect(body.discrepancy.delta).toBe(-20);
    expect(body.discrepancy.remark).toBe('1 bundle missing, seal intact');
    expect(body.discrepancy.status).toBe('open');
    expect(body.shipment.status).toBe('flagged');
    expect(body.shipment.receivedPieces).toBe(1480);
    expect(body.shipment.statusChipLabel).toBe('Short 20');
    expect(body.holdBay).toBe('Receiving Bay B');
    expect(body.alertIds).toHaveLength(2);

    // Verify alerts persisted in SQLite for both manager & receiving officer
    const alerts = ctx.coreDb
      .getConnection()
      .prepare('SELECT target_role, severity, chip_label FROM alerts WHERE shipment_id = ?')
      .all('TRF-2610-0425') as { target_role: string; severity: string; chip_label: string }[];
    expect(alerts.map((a) => a.target_role).sort()).toEqual(['manager', 'receiving']);
    expect(alerts.every((a) => a.severity === 'danger' && a.chip_label === 'Short 20')).toBe(true);

    // Verify audit event recorded
    const events = ctx.coreDb.listAuditEvents('TRF-2610-0425');
    expect(events.some((e) => e.eventType === 'discrepancy' && e.toStatus === 'flagged')).toBe(true);

    // Overage on in-transit TRF-2610-0420 (1,825 vs 1,800) -> DSP-2610-016 with positive delta
    const overRes = await discrepancyPost(
      jsonRequest('http://localhost/api/receiving/TRF-2610-0420/discrepancy', {
        method: 'POST',
        token: ctx.receivingToken,
        body: { countedPieces: 1825, remark: '1 extra bundle loaded' },
      }),
      { id: 'TRF-2610-0420' },
    );
    expect(overRes.status).toBe(201);
    const overBody = (await overRes.json()) as ReportDiscrepancyResponse;
    expect(overBody.discrepancy.id).toBe('DSP-2610-016');
    expect(overBody.discrepancy.delta).toBe(25);
    expect(overBody.shipment.statusChipLabel).toBe('Over +25');

    // Duplicate discrepancy on already flagged shipment -> 409
    const dupRes = await discrepancyPost(
      jsonRequest('http://localhost/api/receiving/TRF-2610-0425/discrepancy', {
        method: 'POST',
        token: ctx.receivingToken,
        body: { countedPieces: 1470 },
      }),
      { id: 'TRF-2610-0425' },
    );
    expect(dupRes.status).toBe(409);

    // Unknown shipment -> 404; unauthorized role -> 403
    expect(
      (
        await discrepancyPost(
          jsonRequest('http://localhost/api/receiving/TRF-9999-0000/discrepancy', {
            method: 'POST',
            token: ctx.receivingToken,
            body: { countedPieces: 10 },
          }),
          { id: 'TRF-9999-0000' },
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await discrepancyPost(
          jsonRequest('http://localhost/api/receiving/TRF-2610-0422/discrepancy', {
            method: 'POST',
            token: ctx.dispatchToken,
            body: { countedPieces: 600 },
          }),
          { id: 'TRF-2610-0422' },
        )
      ).status,
    ).toBe(403);
  } finally {
    ctx.cleanup();
  }
});
