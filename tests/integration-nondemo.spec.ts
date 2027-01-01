import { expect, test } from '@playwright/test';

import { POST as loginPost } from '../src/app/api/auth/login+api';
import { GET as branchesGet } from '../src/app/api/branches+api';
import { GET as profileGet } from '../src/app/api/profile+api';
import { POST as confirmPost } from '../src/app/api/receiving/[id]/confirm+api';
import { POST as discrepancyPost } from '../src/app/api/receiving/[id]/discrepancy+api';
import { GET as receivingShipmentsGet } from '../src/app/api/receiving/shipments+api';
import { CoreDatabase, setCoreDatabaseForTests } from '../src/server/core-database';
import { GateDatabase } from '../src/server/gate-database';
import { resetRateLimits } from '../src/server/http-middleware';

function jsonRequest(
  url: string,
  options: { method?: string; body?: unknown; token?: string } = {},
): Request {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  return new Request(url, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
}

async function loginAs(employeeId: string): Promise<string> {
  const res = await loginPost(
    jsonRequest('http://localhost/api/auth/login', {
      method: 'POST',
      body: { employeeId, password: 'TRD#pass26' },
    }),
  );
  expect(res.status).toBe(200);
  const body = (await res.json()) as { token: string };
  return body.token;
}

test('clean non-demo database (seed=false) allows login and returns real zero stats without demo rows', async () => {
  const path = test.info().outputPath('nondemo-clean.sqlite');
  const gateDb = new GateDatabase(path, false);
  const coreDb = new CoreDatabase(gateDb.getConnection(), false);
  setCoreDatabaseForTests(coreDb);
  resetRateLimits();

  try {
    // Essential master tables exist, demo operational tables are empty.
    const health = coreDb.health();
    expect(health.database.branches).toBe(5);
    expect(health.database.users).toBe(4);
    expect(coreDb.listAuditEvents()).toHaveLength(0);
    expect(gateDb.shipments().shipments).toHaveLength(0);
    expect(gateDb.summary()).toMatchObject({
      outToday: 0,
      inToday: 0,
      flagged: 0,
      rejectedToday: 0,
      manualLookupsToday: 0,
    });

    // Branches endpoint works pre-login.
    const branchesRes = branchesGet(new Request('http://localhost/api/branches'));
    expect(branchesRes.status).toBe(200);
    expect((await branchesRes.json()).branches).toHaveLength(5);

    // Every role can sign in and gets real zeroed profile stats (no fake hardcoded floors).
    for (const empId of ['TRD-03814', 'TRD-04217', 'TRD-05109', 'TRD-01042']) {
      const token = await loginAs(empId);
      const profRes = profileGet(jsonRequest('http://localhost/api/profile', { token }));
      expect(profRes.status).toBe(200);
      const profBody = await profRes.json();
      expect(profBody.stats.primary.value).toBe(0);
      expect(profBody.stats.secondary.value).toBe(0);
      expect(profBody.stats.flagged.value).toBe(0);
    }

    // Receiving API does NOT auto-inject demo rows when seed=false.
    const recvToken = await loginAs('TRD-05109');
    const recvRes = receivingShipmentsGet(
      jsonRequest('http://localhost/api/receiving/shipments', { token: recvToken }),
    );
    expect(recvRes.status).toBe(200);
    const recvBody = await recvRes.json();
    expect(recvBody.shipments).toEqual([]);
    expect(recvBody.featured).toBeNull();
    expect(recvBody.summary).toEqual({
      expected: 0,
      arrived: 0,
      received: 0,
      flagged: 0,
      totalToday: 0,
    });
  } finally {
    resetRateLimits();
    setCoreDatabaseForTests(undefined);
    gateDb.close();
  }
});

test('non-demo shipment flows end-to-end across Gate lookup/exit/entry, Receiving confirm/discrepancy, and Profile stats', async () => {
  const path = test.info().outputPath('nondemo-e2e.sqlite');
  const gateDb = new GateDatabase(path, false);
  const coreDb = new CoreDatabase(gateDb.getConnection(), false);
  setCoreDatabaseForTests(coreDb);
  resetRateLimits();

  try {
    const db = coreDb.getConnection();
    const now = new Date().toISOString();
    const eta = new Date(Date.now() + 90 * 60 * 1000).toISOString();

    const insertShipment = db.prepare(`
      INSERT INTO shipment_records (
        id, origin_branch_id, destination_branch_id, style_id, vehicle_id, driver_id, created_by,
        declared_pieces, received_pieces, bundles, size_breakdown_json, seal_number,
        status, expected_arrival_at, departed_at, arrived_at, received_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, '{}', ?, 'awaiting-exit', ?, NULL, NULL, NULL, ?, ?)
    `);

    insertShipment.run(
      'TRF-2701-9001',
      'sewing-biyagama',
      'washing-katunayake',
      'sty-7781',
      'veh-4521',
      'drv-nimal',
      'usr-dispatch',
      800,
      16,
      '9911',
      eta,
      now,
      now,
    );
    insertShipment.run(
      'TRF-2701-9002',
      'sewing-biyagama',
      'washing-katunayake',
      'sty-7702',
      'veh-1184',
      'drv-bandara',
      'usr-dispatch',
      500,
      10,
      '9922',
      eta,
      now,
      now,
    );

    // 1. Gate sees newly created shipment_records rows even with zero demo data.
    expect(gateDb.shipments().summary.total).toBe(2);

    // 2. Gate Officer looks up TRF-2701-9001 and executes EXIT scan (awaiting-exit -> in-transit).
    const lookup9001 = gateDb.lookupPass({
      transferId: 'TRF-2701-9001',
      officerId: 'TRD-04217',
      mode: 'exit',
    });
    expect(lookup9001.found).toBe(true);
    expect(lookup9001.passToken).toMatch(/^TP1\.TRF-2701-9001\./);

    const exit9001 = gateDb.recordScan({
      id: 'scan_e2e_exit_9001',
      token: lookup9001.passToken!,
      vehicle: 'WP LB-4521',
      scannedAt: now,
      mode: 'exit',
      gate: 'Main Gate · Sewing Plant',
    });
    expect(exit9001.outcome).toBe('released');

    // Receiving immediately sees TRF-2701-9001 as in-transit!
    const recvToken = await loginAs('TRD-05109');
    const afterExitRes = receivingShipmentsGet(
      jsonRequest('http://localhost/api/receiving/shipments', { token: recvToken }),
    );
    const afterExit = await afterExitRes.json();
    expect(afterExit.summary.expected).toBe(2);
    expect(afterExit.featured?.id).toBe('TRF-2701-9001');
    expect(afterExit.featured?.status).toBe('in-transit');

    // 3. Destination Gate Officer executes ENTRY scan with seal #9911 (in-transit -> arrived).
    const entry9001 = gateDb.recordScan({
      id: 'scan_e2e_entry_9001',
      token: lookup9001.passToken!,
      vehicle: 'WP LB-4521',
      scannedAt: new Date().toISOString(),
      mode: 'entry',
      sealNumber: '9911',
      sealIntact: true,
      gate: 'Main Gate · Washing Plant',
    });
    expect(entry9001.outcome).toBe('admitted');

    const afterEntryRes = receivingShipmentsGet(
      jsonRequest('http://localhost/api/receiving/shipments', { token: recvToken }),
    );
    const afterEntry = await afterEntryRes.json();
    expect(afterEntry.featured?.id).toBe('TRF-2701-9001');
    expect(afterEntry.featured?.status).toBe('arrived');
    expect(afterEntry.featured?.custody.some((c: { eventType: string }) => c.eventType === 'gate_exit')).toBe(true);
    expect(afterEntry.featured?.custody.some((c: { eventType: string }) => c.eventType === 'gate_entry')).toBe(true);

    // 4. Receiving Officer confirms full count (800/800) -> synced across Receiving, Gate, and Profile!
    const confirmRes = await confirmPost(
      jsonRequest('http://localhost/api/receiving/TRF-2701-9001/confirm', {
        method: 'POST',
        token: recvToken,
        body: { countedPieces: 800 },
      }),
      { id: 'TRF-2701-9001' },
    );
    expect(confirmRes.status).toBe(200);
    expect((await confirmRes.json()).shipment.status).toBe('received');
    expect(gateDb.shipments().summary.received).toBe(1);

    // 5. Run TRF-2701-9002 through exit -> entry -> discrepancy (-15 pcs shortage).
    const lookup9002 = gateDb.lookupPass({ transferId: 'TRF-2701-9002', mode: 'exit' });
    expect(
      gateDb.recordScan({
        id: 'scan_e2e_exit_9002',
        token: lookup9002.passToken!,
        vehicle: 'CP-1184',
        scannedAt: now,
        mode: 'exit',
      }).outcome,
    ).toBe('released');
    expect(
      gateDb.recordScan({
        id: 'scan_e2e_entry_9002',
        token: lookup9002.passToken!,
        vehicle: 'CP-1184',
        scannedAt: new Date().toISOString(),
        mode: 'entry',
        sealNumber: '9922',
        sealIntact: true,
      }).outcome,
    ).toBe('admitted');

    const discRes = await discrepancyPost(
      jsonRequest('http://localhost/api/receiving/TRF-2701-9002/discrepancy', {
        method: 'POST',
        token: recvToken,
        body: { countedPieces: 485, remark: '1 bundle short on arrival' },
      }),
      { id: 'TRF-2701-9002' },
    );
    expect(discRes.status).toBe(201);
    const discBody = await discRes.json();
    expect(discBody.discrepancy.delta).toBe(-15);
    expect(discBody.shipment.status).toBe('flagged');

    // 6. Verify Gate summary, Manager Profile, and Gate Profile all reflect real non-demo numbers.
    expect(gateDb.shipments().summary).toEqual({ total: 2, inTransit: 0, received: 1, flagged: 1 });

    const managerToken = await loginAs('TRD-01042');
    const mgrProfile = await (
      await profileGet(jsonRequest('http://localhost/api/profile', { token: managerToken }))
    ).json();
    expect(mgrProfile.stats).toEqual({
      primary: { label: 'In transit', value: 0 },
      secondary: { label: 'Received', value: 1 },
      flagged: { label: 'Open issues', value: 1 },
    });

    const gateToken = await loginAs('TRD-04217');
    const gateProfile = await (
      await profileGet(jsonRequest('http://localhost/api/profile', { token: gateToken }))
    ).json();
    expect(gateProfile.stats.primary.value).toBe(4); // 2 exit + 2 entry scans today
    expect(gateProfile.stats.flagged.value).toBe(1);
  } finally {
    resetRateLimits();
    setCoreDatabaseForTests(undefined);
    gateDb.close();
  }
});
