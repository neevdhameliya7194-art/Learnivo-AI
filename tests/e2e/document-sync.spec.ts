import crypto from 'node:crypto';
import fs from 'node:fs';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { audit, onboard, type Finding } from './helpers';

/**
 * Optional document sync on the real Supabase project, with two "devices" (two browser contexts)
 * signed in to one throwaway student (*@example.test). The session is placed in the browser, so
 * nobody types a password; the student is always deleted afterwards (which deletes their rows).
 */
const read = (f: string, k: string) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8').match(new RegExp(`^${k}=(.*)$`, 'm'))?.[1]?.trim() : undefined);
const URL_ = read('backend/.dev.vars', 'SUPABASE_URL');
const SEC = read('backend/.dev.vars', 'SUPABASE_SERVICE_ROLE_KEY');
const PUB = read('mobile/.env', 'EXPO_PUBLIC_SUPABASE_ANON_KEY');

const TEXT = Array.from({ length: 12 }, (_, i) => `Section ${i + 1}. Thrashing happens when a process spends more time paging than executing; the working-set model limits it.`).join('\n\n');

test.describe('document sync between two devices', () => {
  test.skip(!URL_ || !SEC || !PUB, 'needs Supabase configured');
  const admin = () => ({ apikey: SEC!, Authorization: `Bearer ${SEC}`, 'Content-Type': 'application/json' });
  let userId = '';
  let session: unknown;

  test.beforeAll(async () => {
    const email = `learnivo-docsync-e2e-${Date.now()}@example.test`;
    const pw = crypto.randomBytes(18).toString('base64url');
    const r = await fetch(`${URL_}/auth/v1/admin/users`, { method: 'POST', headers: admin(), body: JSON.stringify({ email, password: pw, email_confirm: true }) });
    expect(r.ok).toBe(true);
    userId = ((await r.json()) as { id: string }).id;
    const s = await fetch(`${URL_}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: PUB!, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: pw }) });
    expect(s.ok).toBe(true);
    session = await s.json();
  });

  test.afterAll(async () => {
    if (userId) await fetch(`${URL_}/auth/v1/admin/users/${userId}`, { method: 'DELETE', headers: admin() });
  });

  async function device(browser: Browser): Promise<Page> {
    const ref = new URL(URL_!).hostname.split('.')[0];
    const context = await browser.newContext();
    await context.addInitScript(
      ([key, value]) => {
        if (!localStorage.getItem(key!)) localStorage.setItem(key!, value!);
      },
      [`sb-${ref}-auth-token`, JSON.stringify(session)],
    );
    const page = await context.newPage();
    page.on('dialog', (d) => void d.accept());
    await onboard(page);
    await page.waitForTimeout(900);
    return page;
  }

  async function syncNow(page: Page) {
    await page.goto('/account');
    await page.getByRole('button', { name: 'Sync now' }).click();
    await expect(page.getByText(/^Synced: /).last()).toBeVisible({ timeout: 30_000 });
  }

  test('switch on, appears on the other device, switch off, disappears there', async ({ browser }) => {
    test.setTimeout(240_000);
    const findings: Finding[] = [];
    const one = await device(browser);
    const two = await device(browser);

    // Device 1 imports pasted text: stored on this device only at first.
    await one.goto('/import');
    await one.getByTestId('paste-title').fill('OS — Thrashing');
    await one.getByTestId('paste-text').fill(TEXT);
    await one.getByTestId('import-paste').click();
    await expect(one).toHaveURL(/\/document\//);
    const docUrl = new URL(one.url()).pathname;
    await expect(one.getByText(/stored on this device$/)).toBeVisible();
    await expect(one.getByTestId('document-cloud-hint')).toContainText('Only on this device');
    await audit(one, '/document/[id] (sync off)', 'light', findings);

    // Nothing reaches device 2 while sync is off.
    await syncNow(one);
    await syncNow(two);
    await two.goto(docUrl);
    await expect(two.getByText('Document not found')).toBeVisible();

    // Switch sync on.
    await one.goto(docUrl);
    await one.getByTestId('document-cloud').click();
    await expect(one.getByText('Synced', { exact: true })).toBeVisible();
    await expect(one.getByTestId('document-cloud-hint')).toContainText('of your 5.0 MB');
    await audit(one, '/document/[id] (sync on)', 'light', findings);
    await syncNow(one);

    // Device 2 gets the text and can search it.
    await syncNow(two);
    await two.goto(docUrl);
    await expect(two.getByText('OS — Thrashing').first()).toBeVisible();
    await expect(two.getByText(/synced to your devices$/)).toBeVisible();
    await two.getByPlaceholder('Search inside this document').fill('working-set');
    await two.getByPlaceholder('Search inside this document').press('Enter');
    await expect(two.getByRole('button', { name: /Go to page/ }).first()).toBeVisible();

    // Device 1 switches it off (after confirming): it stays there, and leaves device 2.
    await one.goto(docUrl);
    await one.getByTestId('document-cloud').click();
    await expect(one.getByText(/stored on this device$/)).toBeVisible();
    await syncNow(one);
    await one.goto(docUrl);
    await expect(one.getByText('OS — Thrashing').first()).toBeVisible();

    await syncNow(two);
    await two.goto(docUrl);
    await expect(two.getByText('Document not found')).toBeVisible();

    // The cloud keeps no text for it.
    const rows = (await (await fetch(`${URL_}/rest/v1/sync_records?select=collection,deleted,payload&user_id=eq.${userId}&collection=in.(documents,chunks)`, { headers: admin() })).json()) as { deleted: boolean; payload: unknown }[];
    expect(rows.length).toBeGreaterThan(1);
    for (const r of rows) {
      expect(r.deleted).toBe(true);
      expect(JSON.stringify(r.payload)).not.toMatch(/Thrashing|working-set/);
    }
    expect(findings).toEqual([]);
  });
});
