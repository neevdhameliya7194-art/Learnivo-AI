import { chromium, expect, test, type Page } from '@playwright/test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** Finish onboarding in local mode with the labelled sample material. */
async function onboardWithSample(page: Page) {
  await page.goto('/');
  await page.getByTestId('get-started').click();
  // On by default; announced to screen readers as a ticked checkbox.
  await expect(page.getByRole('checkbox', { name: /Include sample/ })).toBeChecked();
  for (let i = 0; i < 10 && !(await page.getByTestId('finish-onboarding').isVisible()); i++) {
    await page.getByTestId('onboarding-next').click();
  }
  await page.getByTestId('finish-onboarding').click();
  await expect(page.getByRole('tab', { name: 'Home' })).toBeVisible();
}

async function waitForOfflineReady(page: Page) {
  await page.waitForFunction(async () => {
    const reg = await navigator.serviceWorker.getRegistration();
    return reg?.active?.state === 'activated';
  });
  // The first page load happens before the worker exists; reload so it controls the page.
  await page.reload();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
}

test('manifest is installable', async ({ page, request }) => {
  await page.goto('/');
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  expect(href).toBe('/manifest.webmanifest');
  const manifest = await (await request.get(href!)).json();
  expect(manifest).toMatchObject({ name: 'Learnivo AI', display: 'standalone', start_url: '/' });
  const sizes = manifest.icons.map((i: { sizes: string }) => i.sizes);
  expect(sizes).toEqual(expect.arrayContaining(['192x192', '512x512']));
  for (const icon of manifest.icons) expect((await request.get(icon.src)).ok()).toBe(true);
});

test('Chrome reports no installability errors', async ({ baseURL }) => {
  // Chrome never offers installs in private windows, so use a throwaway normal profile.
  const dir = mkdtempSync(join(tmpdir(), 'learnivo-pwa-'));
  const ctx = await chromium.launchPersistentContext(dir, { channel: 'chrome' });
  try {
    const page = ctx.pages()[0] ?? (await ctx.newPage());
    await page.goto(baseURL!);
    await page.waitForFunction(async () => (await navigator.serviceWorker.getRegistration())?.active?.state === 'activated');
    await page.reload();
    const cdp = await ctx.newCDPSession(page);
    await expect.poll(async () => (await cdp.send('Page.getInstallabilityErrors')).installabilityErrors).toEqual([]);
    expect((await cdp.send('Page.getAppManifest')).errors).toEqual([]);
  } finally {
    await ctx.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('saved material opens with no internet, including screens not visited before', async ({ page, context }) => {
  await onboardWithSample(page);
  await waitForOfflineReady(page);

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('tab', { name: 'Home' })).toBeVisible();

  // Every tab, opened for the first time while offline.
  for (const tab of ['Study', 'Planner', 'Profile', 'AI Tutor', 'Home']) {
    await page.getByRole('tab', { name: tab }).click();
    await expect(page.getByRole('tab', { name: tab })).toHaveAttribute('aria-selected', 'true');
  }

  // A sample note opens and is readable offline.
  await page.getByRole('tab', { name: 'Study' }).click();
  // Study opens on Explore (ADR-283); saved notes are under My library.
  await page.getByRole('tab', { name: 'My library' }).click();
  await page.getByRole('button', { name: 'Notes', exact: true }).click();
  await page.getByText('Deadlocks — quick notes').filter({ visible: true }).first().click();
  await expect(page.getByText(/Coffman|mutual exclusion/i).filter({ visible: true }).first()).toBeVisible();

  // A change made offline survives closing and reopening the app offline.
  await page.goto('/planner');
  const task = page.getByRole('checkbox', { name: 'Mark Revise CPU scheduling numericals done' });
  await task.click();
  await expect(page.getByRole('checkbox', { name: 'Mark Revise CPU scheduling numericals not done' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('checkbox', { name: 'Mark Revise CPU scheduling numericals not done' })).toBeVisible();

  await context.setOffline(false);
});

test('no student data or API responses in the offline cache', async ({ page }) => {
  await onboardWithSample(page);
  await waitForOfflineReady(page);
  const cached = await page.evaluate(async () => {
    const out: string[] = [];
    for (const k of await caches.keys()) for (const r of await (await caches.open(k)).keys()) out.push(new URL(r.url).pathname);
    return out;
  });
  expect(cached.length).toBeGreaterThan(3);
  expect(cached.filter((p) => p.startsWith('/api/'))).toEqual([]);
  // Only files shipped with the site: the app shell plus the public study packs (/study) and past-paper questions (/pyq), which are the same for everyone.
  expect(cached.every((p) => p === '/' || /^\/(_expo|assets|icons|study|pyq)\/|^\/(favicon\.ico|manifest\.webmanifest)$/.test(p))).toBe(true);
});
