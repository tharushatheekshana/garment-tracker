import { expect, type Page, test } from '@playwright/test';

async function visit(page: Page, path: string) {
  await page.goto(path);
  await page.waitForSelector('html[data-hydrated="true"]');
}

const frames = [
  { name: 'vehicle-released', path: '/gate/vehicle-released?preview=design', heading: 'VEHICLE RELEASED', action: 'Scan next vehicle' },
  { name: 'pass-rejected', path: '/gate/pass-rejected?preview=design', heading: 'PASS REJECTED', action: 'Call supervisor' },
  { name: 'queue-offline', path: '/gate/sync-queue?preview=offline', heading: 'Sync Queue', action: 'Keep scanning' },
  { name: 'queue-synced', path: '/gate/sync-queue?preview=synced', heading: 'ALL SCANS SYNCED', action: 'Keep scanning' },
  { name: 'shipments', path: '/gate/shipments?preview=design', heading: 'Shipments', action: 'Scan' },
];

for (const size of [{ width: 390, height: 844 }, { width: 320, height: 568 }]) {
  test(`five frames render and actions stay reachable at ${size.width} × ${size.height}`, async ({ page }) => {
    await page.setViewportSize(size);
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    for (const frame of frames) {
      await visit(page, frame.path);
      await expect(page.getByRole('heading', { name: frame.heading, exact: true })).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      await expect.poll(() => page.locator('img').count()).toBeGreaterThan(0);
      await expect.poll(() => page.locator('img').evaluateAll(nodes => nodes.every(img => (img as HTMLImageElement).complete && (img as HTMLImageElement).naturalWidth > 0))).toBe(true);
      await expect(page.getByRole('button', { name: frame.action, exact: true })).toBeInViewport();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      const images = await page.locator('img').evaluateAll(nodes => nodes.every(img => (img as HTMLImageElement).complete && (img as HTMLImageElement).naturalWidth > 0));
      expect(images).toBe(true);
      await page.screenshot({ path: `.artifacts/screens/${frame.name}-${size.width}.png` });
      if (size.width === 320) {
        const lastContent = frame.name === 'vehicle-released' ? page.getByText(/Receiving gate at Washing Plant has been notified/)
          : frame.name === 'pass-rejected' ? page.getByText(/Possible re-used or copied pass/)
          : frame.name === 'queue-offline' ? page.getByText('TRF-2610-0425', { exact: true })
          : frame.name === 'queue-synced' ? page.getByText('Waiting', { exact: true })
          : page.getByText('TRF-2610-0415', { exact: true });
        await lastContent.scrollIntoViewIfNeeded();
        await expect(lastContent).toBeInViewport();
        const contentBox = await lastContent.boundingBox();
        const actionBox = await page.getByRole('button', { name: frame.action, exact: true }).boundingBox();
        expect(contentBox!.y + contentBox!.height).toBeLessThanOrEqual(actionBox!.y);
        await page.screenshot({ path: `.artifacts/screens/${frame.name}-${size.width}-scrolled.png` });
      }
    }
    expect(errors).toEqual([]);
  });
}

test('search finds IDs, routes and normalized plates, and clears empty results', async ({ page }) => {
  await visit(page, '/gate/shipments?preview=design');
  await page.getByRole('button', { name: 'Search shipments' }).click();
  const input = page.getByRole('textbox', { name: 'Search by transfer ID, route, or vehicle' });
  for (const query of ['0418', 'biyagama katunayake', 'wp lb4521']) {
    await input.fill(query);
    await expect(page.getByText('TRF-2610-0418', { exact: true })).toBeVisible();
    await expect(page.getByText('TRF-2610-0411', { exact: true })).toHaveCount(0);
  }
  await input.fill('no-such-transfer');
  await expect(page.getByText('No shipments found')).toBeVisible();
  await page.getByRole('button', { name: 'Clear search' }).click();
  await expect(page.getByText('TRF-2610-0411', { exact: true })).toBeVisible();
});

test('result actions, home, shipments tabs, and scanner navigation', async ({ page }) => {
  await visit(page, '/gate/vehicle-released?preview=design');
  await page.getByRole('button', { name: 'Back to home' }).click();
  await expect(page).toHaveURL(/\/gate$/);
  await page.getByRole('tab', { name: 'Shipments' }).click();
  await expect(page).toHaveURL(/\/gate\/shipments$/);
  await expect(page.getByRole('tab', { name: 'Shipments' })).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('button', { name: 'Scan', exact: true }).click();
  await expect(page).toHaveURL(/\/gate\/scan$/);
  for (const [path, action] of [['/gate/vehicle-released?preview=design', 'Scan next vehicle'], ['/gate/pass-rejected?preview=design', 'Scan again'], ['/gate/sync-queue?preview=offline', 'Keep scanning'], ['/gate/sync-queue?preview=synced', 'Keep scanning']]) {
    await visit(page, path);
    await page.getByRole('button', { name: action, exact: true }).click();
    await expect(page).toHaveURL(/\/gate\/scan$/);
  }
});

test('persistent tab bar keeps active role layout and home target across shared tabs', async ({ page }) => {
  await visit(page, '/');
  await page.getByRole('tab', { name: 'Profile' }).click();
  await expect(page).toHaveURL(/\/profile$/);
  await expect(page.getByText('Sachini Fernando', { exact: true })).toBeVisible();
  await expect(page.getByText('TRD-03814', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Scan', exact: true })).toBeVisible();
  await page.getByRole('tab', { name: 'Home' }).click();
  await expect(page).toHaveURL(/\/$/);

  await visit(page, '/gate');
  await page.getByRole('tab', { name: 'Profile' }).click();
  await expect(page).toHaveURL(/\/profile$/);
  await expect(page.getByText('Kasun Perera', { exact: true })).toBeVisible();
  await expect(page.getByText('TRD-04217', { exact: true })).toBeVisible();

  await visit(page, '/receiving');
  await page.getByRole('tab', { name: 'Shipments' }).click();
  await expect(page).toHaveURL(/\/gate\/shipments$/);
  await expect(page.getByRole('button', { name: 'Scan', exact: true })).toBeVisible();
  await page.getByRole('tab', { name: 'Alerts' }).click();
  await expect(page).toHaveURL(/\/manager\/alerts$/);
  await expect(page.getByRole('button', { name: 'Scan', exact: true })).toBeVisible();
  await page.getByRole('tab', { name: 'Profile' }).click();
  await expect(page).toHaveURL(/\/profile$/);
  await expect(page.getByText('Ruwan Silva', { exact: true })).toBeVisible();
  await expect(page.getByText('TRD-05109', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Scan', exact: true })).toBeVisible();
  await page.getByRole('tab', { name: 'Home' }).click();
  await expect(page).toHaveURL(/\/receiving$/);

  await visit(page, '/manager');
  await expect(page.getByRole('button', { name: 'Scan', exact: true })).toHaveCount(0);
  await page.getByRole('tab', { name: 'Shipments' }).click();
  await expect(page).toHaveURL(/\/manager\/shipments$/);
  await expect(page.getByText('TRF-2610-0411', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Scan', exact: true })).toHaveCount(0);
  await page.getByRole('tab', { name: 'Alerts' }).click();
  await expect(page).toHaveURL(/\/manager\/alerts$/);
  await expect(page.getByRole('button', { name: 'Scan', exact: true })).toHaveCount(0);
  await page.getByRole('tab', { name: 'Profile' }).click();
  await expect(page).toHaveURL(/\/profile$/);
  await expect(page.getByText('Dilani Perera', { exact: true })).toBeVisible();
  await expect(page.getByText('TRD-01042', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Scan', exact: true })).toHaveCount(0);
  await page.getByRole('tab', { name: 'Home' }).click();
  await expect(page).toHaveURL(/\/manager$/);
});

test('offline preview retries never remove queued scans', async ({ page }) => {
  await visit(page, '/gate/sync-queue?preview=offline');
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Retry sync now' }).click();
  await expect(page.getByText('Queued', { exact: true })).toHaveCount(3);
  await expect(page.getByText('Still offline. All pending scans are safely saved on this device.')).toBeVisible();
});

test('live search calls the backend and supervisor fallback is explicit', async ({ page }) => {
  await visit(page, '/gate/shipments');
  await page.getByRole('button', { name: 'Search shipments' }).click();
  await page.getByRole('textbox', { name: 'Search by transfer ID, route, or vehicle' }).fill('cp6630');
  await expect(page.getByText('TRF-2610-0411', { exact: true })).toBeVisible();
  await expect(page.getByText('TRF-2610-0418', { exact: true })).toHaveCount(0);
  await page.route('**/api/gate/config', route => route.fulfill({ json: { supervisorPhone: null, sampleData: true } }));
  await visit(page, '/gate/pass-rejected?preview=design');
  await page.getByRole('button', { name: 'Call supervisor' }).click();
  await expect(page.getByText(/No supervisor number is configured/)).toBeVisible();
});

test('HTTP contract rejects malformed requests and returns the original acknowledgment', async ({ request }) => {
  const { fresh } = await (await request.post('/api/gate/demo')).json();
  const scan = { id: `http_${Date.now()}`, ...fresh, scannedAt: new Date().toISOString() };
  const headers = { 'Idempotency-Key': scan.id };
  const first = await request.post('/api/gate/scans', { data: scan, headers });
  expect(first.ok()).toBe(true);
  const result = await first.json();
  const duplicate = await request.post('/api/gate/scans', { data: scan, headers });
  expect(await duplicate.json()).toEqual(result);
  const conflict = await request.post('/api/gate/scans', { data: { ...scan, vehicle: 'WP WRONG-1' }, headers });
  expect(conflict.status()).toBe(409);
  const malformed = await request.post('/api/gate/scans', { data: '{invalid json', headers });
  expect(malformed.status()).toBe(400);
});

test('real scanner records a release and rejects reuse with a valid signature', async ({ page, request }) => {
  const response = await request.post('/api/gate/demo');
  expect(response.ok()).toBe(true);
  const { fresh } = await response.json();
  for (const outcome of ['VEHICLE RELEASED', 'PASS REJECTED']) {
    await visit(page, '/gate/scan');
    await page.getByRole('textbox', { name: 'Signed pass', exact: true }).fill(fresh.token);
    await page.getByRole('textbox', { name: 'Vehicle plate', exact: true }).fill(fresh.vehicle);
    await page.getByRole('button', { name: 'Verify & release' }).click();
    await expect(page.getByRole('heading', { name: outcome, exact: true })).toBeVisible();
  }
  await expect(page.getByText('Valid', { exact: true })).toBeVisible();
  await expect(page.getByText('Already exited', { exact: true })).toBeVisible();
});

test('real offline queue survives retries, reconnects once and persists acknowledgments', async ({ page, context, request }) => {
  const response = await request.post('/api/gate/demo');
  expect(response.ok()).toBe(true);
  const { fresh } = await response.json();
  let uploads = 0;
  page.on('request', req => { if (req.url().endsWith('/api/gate/scans') && req.method() === 'POST') uploads++; });
  await visit(page, '/gate/scan');
  await expect(page.getByRole('heading', { name: 'Scan Vehicle Pass' })).toBeVisible();
  await context.setOffline(true);
  await expect(page.getByText(/Offline scans are saved for verification/)).toBeVisible();
  await page.getByRole('textbox', { name: 'Signed pass', exact: true }).fill(fresh.token);
  await page.getByRole('textbox', { name: 'Vehicle plate', exact: true }).fill(fresh.vehicle);
  await page.getByRole('button', { name: 'Verify & release' }).click();
  await expect(page).toHaveURL(/\/gate\/sync-queue$/);
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Retry sync now' }).click();
  await expect(page.getByText('Queued', { exact: true })).toHaveCount(1);
  expect(uploads).toBe(0);
  await context.setOffline(false);
  await expect(page.getByRole('heading', { name: 'ALL SCANS SYNCED' })).toBeVisible();
  expect(uploads).toBe(1);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'ALL SCANS SYNCED' })).toBeVisible();
  expect(uploads).toBe(1);
});

test('entry check renders transit design and ENTRY · RECEIVE scans route to it', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));

  await visit(page, '/gate/scanner');
  await page.getByRole('tab', { name: 'ENTRY · RECEIVE' }).click();
  await page.getByRole('button', { name: /Master QR pass viewfinder/ }).click();
  await expect(page).toHaveURL(/\/gate\/entry-check/);
  await expect(page.getByText('Entry Check', { exact: true })).toBeVisible();
  await expect(page.getByText('Main Gate · Washing Plant', { exact: true })).toBeVisible();
  await expect(page.getByText('VALID TRANSIT PASS', { exact: true })).toBeVisible();
  await expect(page.getByText('Exited Biyagama · 09:41 · 1h 43m ago', { exact: true })).toBeVisible();
  await expect(page.getByText('TRF-2610-0418', { exact: true })).toBeVisible();
  await expect(page.getByText('In transit', { exact: true })).toBeVisible();
  await expect(page.getByText('Nimal Perera · Seal #8841', { exact: true })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await expect.poll(() => page.locator('img').count()).toBeGreaterThan(0);
  await expect.poll(() => page.locator('img').evaluateAll(nodes => nodes.every(img => (img as HTMLImageElement).complete && (img as HTMLImageElement).naturalWidth > 0))).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: '.artifacts/screens/gate-entry-check-390.png' });

  await page.getByRole('button', { name: 'Admit vehicle · Receiving' }).click();
  await expect(page.getByText(/Confirm both arriving vehicle and driver & seal check/)).toBeVisible();
  await page.getByRole('checkbox', { name: /Confirm driver and seal check/ }).click();
  await page.getByRole('button', { name: 'Admit vehicle · Receiving' }).click();
  await expect(page).toHaveURL(/\/receiving\/piece-count/);

  await visit(page, '/gate/scan?mode=entry');
  await page.getByRole('textbox', { name: 'Signed pass', exact: true }).fill('TRF-2610-0418');
  await page.getByRole('textbox', { name: 'Vehicle plate', exact: true }).fill('WP LB-4521');
  await page.getByRole('button', { name: 'Verify & check entry' }).click();
  await expect(page).toHaveURL(/\/gate\/entry-check/);
  expect(errors).toEqual([]);
});
