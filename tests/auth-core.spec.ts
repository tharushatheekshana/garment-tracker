import { expect, test } from '@playwright/test';

import { POST as changePasswordPost } from '../src/app/api/auth/change-password+api';
import { POST as forgotPasswordPost } from '../src/app/api/auth/forgot-password+api';
import { POST as loginPost } from '../src/app/api/auth/login+api';
import { POST as logoutPost } from '../src/app/api/auth/logout+api';
import { GET as meGet } from '../src/app/api/auth/me+api';
import { POST as resetWithCodePost } from '../src/app/api/auth/reset-with-code+api';
import { GET as branchesGet } from '../src/app/api/branches+api';
import { GET as healthGet, OPTIONS as healthOptions } from '../src/app/api/health+api';
import { GET as profileGet, PATCH as profilePatch } from '../src/app/api/profile+api';
import {
  CORE_SCHEMA_VERSION,
  CoreDatabase,
  hashPassword,
  setCoreDatabaseForTests,
  verifyPassword,
} from '../src/server/core-database';
import { GateDatabase, GateError } from '../src/server/gate-database';
import {
  checkRateLimit,
  corsHeaders,
  requireAuth,
  requireRole,
  resetRateLimits,
} from '../src/server/http-middleware';
import {
  assertValidShipmentTransition,
  canTransitionShipment,
  computeExpectedArrival,
  evaluateShipmentOverdue,
} from '../src/server/shipment-engine';

function expectGateErrorStatus(fn: () => unknown, expectedStatus: number): void {
  let caught: unknown;
  try {
    fn();
  } catch (error) {
    caught = error;
  }
  expect(caught).toBeInstanceOf(GateError);
  expect((caught as GateError).status).toBe(expectedStatus);
}

function jsonRequest(
  url: string,
  options: { method?: string; body?: unknown; token?: string; headers?: Record<string, string> } = {},
): Request {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...options.headers,
  };
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }
  return new Request(url, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
}

test('normalized schema shares SQLite safely with GateDatabase, seeds idempotently, and reports health', () => {
  const path = test.info().outputPath('shared-core-gate.sqlite');
  const gateDb = new GateDatabase(path, true);
  const coreDb = new CoreDatabase(gateDb.getConnection(), true);
  try {
    const health = coreDb.health();
    expect(health.status).toBe('ok');
    expect(health.service).toBe('trendypass-api');
    expect(health.database.connected).toBe(true);
    expect(health.database.schemaVersion).toBe(CORE_SCHEMA_VERSION);
    expect(health.database.branches).toBe(5);
    expect(health.database.users).toBe(4);
    expect(health.database.tables).toBeGreaterThanOrEqual(15);

    const branches = coreDb.listBranches();
    expect(branches.map((b) => b.id)).toContain('sewing-biyagama');
    expect(branches[branches.length - 1].id).toBe('all-branches');

    // Existing GateDatabase queries continue returning expected data on the shared file.
    expect(gateDb.shipments().summary).toEqual({ total: 23, inTransit: 6, received: 16, flagged: 1 });
  } finally {
    gateDb.close();
  }

  // Reopening stays idempotent with identical seed counts.
  const reopened = new CoreDatabase(path, true);
  try {
    expect(reopened.health().database.users).toBe(4);
    expect(reopened.health().database.branches).toBe(5);
  } finally {
    reopened.close();
  }
});

test('password hashing, login across roles, session validation, and logout work securely', () => {
  const h1 = hashPassword('TRD#pass26');
  const h2 = hashPassword('TRD#pass26');
  expect(h1).not.toBe(h2);
  expect(verifyPassword('TRD#pass26', h1)).toBe(true);
  expect(verifyPassword('wrong-pass', h1)).toBe(false);
  expect(verifyPassword('TRD#pass26', 'invalid-hash-format')).toBe(false);

  const db = new CoreDatabase(':memory:');
  try {
    const gateLogin = db.login({
      employeeId: 'trd-04217',
      password: 'TRD#pass26',
      branchId: 'washing-katunayake',
      deviceLabel: 'Gate Phone A',
    });
    expect(gateLogin.user.role).toBe('gate');
    expect(gateLogin.user.employeeId).toBe('TRD-04217');
    expect(gateLogin.user.branchId).toBe('washing-katunayake');
    expect(gateLogin.token.length).toBeGreaterThan(20);

    const authed = db.authenticateToken(gateLogin.token);
    expect(authed?.user.id).toBe(gateLogin.user.id);
    expect(db.authenticateToken(`${gateLogin.token}x`)).toBeNull();

    // Invalid password or unknown employee returns 401.
    expect(() => db.login({ employeeId: 'TRD-04217', password: 'BadPassword9' })).toThrow(GateError);
    expectGateErrorStatus(() => db.login({ employeeId: 'TRD-99999', password: 'TRD#pass26' }), 401);

    // Invalid branch returns 400.
    expectGateErrorStatus(
      () => db.login({ employeeId: 'TRD-04217', password: 'TRD#pass26', branchId: 'no-such-branch' }),
      400,
    );

    // Logout revokes only the logged-out session.
    const secondLogin = db.login({ employeeId: 'TRD-04217', password: 'TRD#pass26', deviceLabel: 'Gate Phone B' });
    db.logout(gateLogin.session.id);
    expect(db.authenticateToken(gateLogin.token)).toBeNull();
    expect(db.authenticateToken(secondLogin.token)?.session.id).toBe(secondLogin.session.id);
  } finally {
    db.close();
  }
});

test('changePassword enforces policy, revokes other active sessions, and logs an audit event', () => {
  const db = new CoreDatabase(':memory:');
  try {
    const devA = db.login({ employeeId: 'TRD-03814', password: 'TRD#pass26', deviceLabel: 'Device A' });
    const devB = db.login({ employeeId: 'TRD-03814', password: 'TRD#pass26', deviceLabel: 'Device B' });
    const authA = db.authenticateToken(devA.token)!;

    // Wrong current password -> 401
    expectGateErrorStatus(
      () => db.changePassword(authA, { currentPassword: 'Wrong#123', newPassword: 'NewPassword#9' }),
      401,
    );

    // Weak password (missing number) -> 400
    expectGateErrorStatus(
      () => db.changePassword(authA, { currentPassword: 'TRD#pass26', newPassword: 'NoDigitsHere!' }),
      400,
    );

    const changed = db.changePassword(authA, {
      currentPassword: 'TRD#pass26',
      newPassword: 'Dispatch#2026',
    });
    expect(changed).toEqual({ updated: true, revokedOtherSessions: 1 });

    // Current device remains signed in; Device B is revoked.
    expect(db.authenticateToken(devA.token)).not.toBeNull();
    expect(db.authenticateToken(devB.token)).toBeNull();

    // Old password no longer works; new password works.
    expect(() => db.login({ employeeId: 'TRD-03814', password: 'TRD#pass26' })).toThrow(/Invalid Employee ID/);
    const relogin = db.login({ employeeId: 'TRD-03814', password: 'Dispatch#2026' });
    expect(relogin.user.role).toBe('dispatch');

    const audits = db.listAuditEvents();
    expect(audits.some((e) => e.eventType === 'password_changed' && e.actorId === 'TRD-03814')).toBe(true);
  } finally {
    db.close();
  }
});

test('forgot-password and reset-with-code issue 6-digit code, prevent replay, and revoke all sessions', () => {
  const db = new CoreDatabase(':memory:');
  try {
    const activeSession = db.login({ employeeId: 'TRD-05109', password: 'TRD#pass26' });

    const req1 = db.requestPasswordReset({
      employeeId: 'TRD-05109',
      branchId: 'washing-katunayake',
      phone: '071 604 9921',
    });
    expect(req1.status).toBe('pending');
    expect(req1.devResetCode).toMatch(/^\d{6}$/);

    // Issuing a second request invalidates the first code.
    const req2 = db.requestPasswordReset({
      employeeId: 'TRD-05109',
      branchId: 'washing-katunayake',
    });
    expect(req2.devResetCode).toMatch(/^\d{6}$/);

    // Wrong code fails.
    const wrongCode = req2.devResetCode === '000000' ? '111111' : '000000';
    expect(() =>
      db.resetPasswordWithCode({
        employeeId: 'TRD-05109',
        code: wrongCode,
        newPassword: 'Receive#2026',
      }),
    ).toThrow(/Invalid or expired/);

    // Valid code resets password and revokes existing session.
    const resetResult = db.resetPasswordWithCode({
      employeeId: 'TRD-05109',
      code: req2.devResetCode!,
      newPassword: 'Receive#2026',
    });
    expect(resetResult).toEqual({ reset: true, revokedSessions: 1 });
    expect(db.authenticateToken(activeSession.token)).toBeNull();

    // Replaying the same code fails.
    expect(() =>
      db.resetPasswordWithCode({
        employeeId: 'TRD-05109',
        code: req2.devResetCode!,
        newPassword: 'Receive#2027',
      }),
    ).toThrow(/Invalid or expired/);

    // New password authenticates cleanly.
    const loggedIn = db.login({ employeeId: 'TRD-05109', password: 'Receive#2026' });
    expect(loggedIn.user.role).toBe('receiving');

    // Expired reset request is rejected.
    const req3 = db.requestPasswordReset({ employeeId: 'TRD-05109', branchId: 'washing-katunayake' });
    db.getConnection()
      .prepare('UPDATE password_reset_requests SET expires_at = ? WHERE id = ?')
      .run(new Date(Date.now() - 60_000).toISOString(), req3.requestId);
    expect(() =>
      db.resetPasswordWithCode({
        employeeId: 'TRD-05109',
        code: req3.devResetCode!,
        newPassword: 'Receive#2028',
      }),
    ).toThrow(/expired/i);
  } finally {
    db.close();
  }
});

test('profile preferences validate inputs and persist across SQLite reopen', () => {
  const path = test.info().outputPath('profile-persist.sqlite');
  const first = new CoreDatabase(path, true);
  let userId: string;
  try {
    const login = first.login({ employeeId: 'TRD-01042', password: 'TRD#pass26' });
    userId = login.user.id;
    const initial = first.getProfile(userId);
    expect(initial.user.role).toBe('manager');
    expect(initial.activeSessions).toBe(1);
    expect(initial.stats.flagged.label).toBe('Open issues');

    expect(() => first.updateProfile(userId, { languageId: 'fr' })).toThrow(/Unsupported language/);
    expect(() => first.updateProfile(userId, { branchId: 'invalid-branch' })).toThrow(/not found/);

    const updated = first.updateProfile(userId, {
      languageId: 'si',
      scanSoundEnabled: false,
      branchId: 'finishing-kandy',
    });
    expect(updated.user.languageId).toBe('si');
    expect(updated.user.scanSoundEnabled).toBe(false);
    expect(updated.user.branchId).toBe('finishing-kandy');
    expect(updated.user.branchShortName).toBe('Kandy');
  } finally {
    first.close();
  }

  const reopened = new CoreDatabase(path, true);
  try {
    const persisted = reopened.getProfile(userId);
    expect(persisted.user.languageId).toBe('si');
    expect(persisted.user.scanSoundEnabled).toBe(false);
    expect(persisted.user.branchId).toBe('finishing-kandy');
  } finally {
    reopened.close();
  }
});

test('shipment state machine, overdue ETA evaluation, and chain-of-custody audit trail', () => {
  expect(canTransitionShipment('awaiting-exit', 'in-transit')).toBe(true);
  expect(canTransitionShipment('awaiting-exit', 'voided')).toBe(true);
  expect(canTransitionShipment('in-transit', 'arrived')).toBe(true);
  expect(canTransitionShipment('arrived', 'flagged')).toBe(true);
  expect(canTransitionShipment('flagged', 'received')).toBe(true);
  expect(canTransitionShipment('received', 'in-transit')).toBe(false);
  expect(canTransitionShipment('voided', 'in-transit')).toBe(false);

  expect(() => assertValidShipmentTransition('awaiting-exit', 'received', 'TRF-2610-0422')).toThrow(
    /cannot move from "awaiting-exit" to "received"/,
  );
  expectGateErrorStatus(() => assertValidShipmentTransition('received', 'flagged', 'TRF-2610-0422'), 409);

  const departed = '2026-10-24T08:00:00.000Z';
  const eta = computeExpectedArrival(departed, 90);
  expect(eta).toBe('2026-10-24T09:30:00.000Z');
  expect(evaluateShipmentOverdue({ status: 'in-transit', expectedArrivalAt: eta }, new Date('2026-10-24T09:15:00.000Z'))).toEqual({
    isOverdue: false,
    overdueMinutes: 0,
    expectedArrivalAt: eta,
  });
  expect(evaluateShipmentOverdue({ status: 'in-transit', expectedArrivalAt: eta }, new Date('2026-10-24T10:15:00.000Z'))).toEqual({
    isOverdue: true,
    overdueMinutes: 45,
    expectedArrivalAt: eta,
  });
  expect(evaluateShipmentOverdue({ status: 'received', expectedArrivalAt: eta }, new Date('2026-10-24T12:00:00.000Z')).isOverdue).toBe(
    false,
  );

  const db = new CoreDatabase(':memory:');
  try {
    db.logAuditEvent({
      shipmentId: 'TRF-2610-0418',
      eventType: 'gate_entry',
      actorId: 'TRD-04217',
      actorName: 'Kasun Perera',
      branchId: 'washing-katunayake',
      fromStatus: 'in-transit',
      toStatus: 'arrived',
      summary: 'Gate entry admitted at Washing Plant',
    });
    const trail = db.listAuditEvents('TRF-2610-0418');
    expect(trail.length).toBeGreaterThanOrEqual(3);
    expect(trail[trail.length - 1].eventType).toBe('gate_entry');
  } finally {
    db.close();
  }
});

test('RBAC middleware, rate limiting, and CORS headers behave as specified', () => {
  const db = new CoreDatabase(':memory:');
  setCoreDatabaseForTests(db);
  resetRateLimits();
  try {
    const gateLogin = db.login({ employeeId: 'TRD-04217', password: 'TRD#pass26' });
    const managerLogin = db.login({ employeeId: 'TRD-01042', password: 'TRD#pass26' });

    const unauthReq = jsonRequest('http://localhost/api/profile');
    expect(() => requireAuth(unauthReq)).toThrow(/Authentication required/);

    const gateReq = jsonRequest('http://localhost/api/manager/kpis', { token: gateLogin.token });
    expectGateErrorStatus(() => requireRole(gateReq, ['manager']), 403);

    const mgrReq = jsonRequest('http://localhost/api/manager/kpis', { token: managerLogin.token });
    expect(requireRole(mgrReq, ['manager']).user.employeeId).toBe('TRD-01042');

    // Sliding window rate limiter
    const rlReq = jsonRequest('http://localhost/api/auth/login', {
      headers: { 'x-forwarded-for': '10.0.0.5' },
    });
    checkRateLimit(rlReq, 'test-bucket', { maxRequests: 2, windowMs: 60_000 });
    checkRateLimit(rlReq, 'test-bucket', { maxRequests: 2, windowMs: 60_000 });
    expectGateErrorStatus(() => checkRateLimit(rlReq, 'test-bucket', { maxRequests: 2, windowMs: 60_000 }), 429);

    const headers = corsHeaders(new Request('http://localhost/api/health', { headers: { Origin: 'http://localhost:8081' } }));
    expect(headers['Access-Control-Allow-Origin']).toBe('http://localhost:8081');
    expect(headers['Cache-Control']).toBe('no-store');
  } finally {
    resetRateLimits();
    setCoreDatabaseForTests(undefined);
    db.close();
  }
});

test('HTTP route handlers cover health, branches, login, me, profile, password flows, and logout', async () => {
  const db = new CoreDatabase(':memory:');
  setCoreDatabaseForTests(db);
  resetRateLimits();
  try {
    // Health & CORS preflight
    const optRes = healthOptions(new Request('http://localhost/api/health', { method: 'OPTIONS' }));
    expect(optRes.status).toBe(204);

    const healthRes = healthGet(new Request('http://localhost/api/health'));
    expect(healthRes.status).toBe(200);
    const healthBody = await healthRes.json();
    expect(healthBody.status).toBe('ok');
    expect(healthBody.database.users).toBe(4);

    // Public branches list
    const branchRes = branchesGet(new Request('http://localhost/api/branches'));
    expect(branchRes.status).toBe(200);
    const branchBody = await branchRes.json();
    expect(branchBody.branches).toHaveLength(5);

    // Unauthorized /api/auth/me -> 401
    const unauthMe = meGet(new Request('http://localhost/api/auth/me'));
    expect(unauthMe.status).toBe(401);

    // Login -> 200
    const loginRes = await loginPost(
      jsonRequest('http://localhost/api/auth/login', {
        method: 'POST',
        body: { employeeId: 'TRD-04217', password: 'TRD#pass26', branchId: 'sewing-biyagama' },
      }),
    );
    expect(loginRes.status).toBe(200);
    const loginBody = await loginRes.json();
    expect(loginBody.user.role).toBe('gate');
    const token: string = loginBody.token;

    // Authenticated /api/auth/me -> 200
    const meRes = meGet(jsonRequest('http://localhost/api/auth/me', { token }));
    expect(meRes.status).toBe(200);
    expect((await meRes.json()).user.employeeId).toBe('TRD-04217');

    // GET & PATCH /api/profile
    const profRes = profileGet(jsonRequest('http://localhost/api/profile', { token }));
    expect(profRes.status).toBe(200);
    expect((await profRes.json()).activeSessions).toBe(1);

    const patchRes = await profilePatch(
      jsonRequest('http://localhost/api/profile', {
        method: 'PATCH',
        token,
        body: { languageId: 'ta', scanSoundEnabled: false },
      }),
    );
    expect(patchRes.status).toBe(200);
    const patchedBody = await patchRes.json();
    expect(patchedBody.user.languageId).toBe('ta');
    expect(patchedBody.user.scanSoundEnabled).toBe(false);

    // POST /api/auth/change-password
    const changeRes = await changePasswordPost(
      jsonRequest('http://localhost/api/auth/change-password', {
        method: 'POST',
        token,
        body: { currentPassword: 'TRD#pass26', newPassword: 'GatePass#2026' },
      }),
    );
    expect(changeRes.status).toBe(200);
    expect(await changeRes.json()).toEqual({ updated: true, revokedOtherSessions: 0 });

    // POST /api/auth/forgot-password + POST /api/auth/reset-with-code
    const forgotRes = await forgotPasswordPost(
      jsonRequest('http://localhost/api/auth/forgot-password', {
        method: 'POST',
        body: { employeeId: 'TRD-04217', branchId: 'sewing-biyagama', phone: '077 318 4412' },
      }),
    );
    expect(forgotRes.status).toBe(201);
    const forgotBody = await forgotRes.json();
    expect(forgotBody.devResetCode).toMatch(/^\d{6}$/);

    const resetRes = await resetWithCodePost(
      jsonRequest('http://localhost/api/auth/reset-with-code', {
        method: 'POST',
        body: { employeeId: 'TRD-04217', code: forgotBody.devResetCode, newPassword: 'Recovered#2026' },
      }),
    );
    expect(resetRes.status).toBe(200);
    expect(await resetRes.json()).toEqual({ reset: true, revokedSessions: 1 });

    // Previous token was revoked by reset-with-code
    expect(meGet(jsonRequest('http://localhost/api/auth/me', { token })).status).toBe(401);

    // Login with recovered password & logout
    const reloginRes = await loginPost(
      jsonRequest('http://localhost/api/auth/login', {
        method: 'POST',
        body: { employeeId: 'TRD-04217', password: 'Recovered#2026' },
      }),
    );
    expect(reloginRes.status).toBe(200);
    const newToken = (await reloginRes.json()).token as string;

    const logoutRes = logoutPost(jsonRequest('http://localhost/api/auth/logout', { method: 'POST', token: newToken }));
    expect(logoutRes.status).toBe(200);
    expect(await logoutRes.json()).toEqual({ loggedOut: true });
    expect(meGet(jsonRequest('http://localhost/api/auth/me', { token: newToken })).status).toBe(401);
  } finally {
    resetRateLimits();
    setCoreDatabaseForTests(undefined);
    db.close();
  }
});
