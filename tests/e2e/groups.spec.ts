import crypto from 'node:crypto';
import fs from 'node:fs';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { audit, onboard, type Finding } from './helpers';

/**
 * Study groups are shown only in builds exported with EXPO_PUBLIC_GROUPS=1 (switched on 2026-12-07).
 * The full flow runs against such a build; the hidden-mode test runs against a build without it. It creates two throwaway confirmed
 * students (*@example.test) on the real Supabase project, signs them in by placing their session in
 * the browser (nobody types a password), and always deletes them afterwards (which deletes the group).
 */
// A groups build: E2E_GROUPS=1, or EXPO_PUBLIC_GROUPS=1 in mobile/.env (what npm run test:e2e exports with).
const envGroups = () => (fs.existsSync('mobile/.env') ? fs.readFileSync('mobile/.env', 'utf8').match(/^EXPO_PUBLIC_GROUPS=(.*)$/m)?.[1]?.trim() : undefined);
const FLAGGED = process.env.E2E_GROUPS === '1' || (process.env.E2E_GROUPS !== '0' && (process.env.EXPO_PUBLIC_GROUPS ?? envGroups()) === '1');

const settle = (page: Page) => page.waitForTimeout(900);

test('study groups are hidden unless switched on', async ({ page }) => {
  test.skip(FLAGGED, 'this build has groups switched on');
  await onboard(page);
  await settle(page);
  await page.goto('/groups');
  await expect(page.getByText('Coming soon')).toBeVisible();
  await page.goto('/tools');
  await expect(page.getByText('Planned · V2.0')).toBeVisible();
  await expect(page.getByRole('link', { name: /Open Study groups/ })).toHaveCount(0);
});

const read = (f: string, k: string) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8').match(new RegExp(`^${k}=(.*)$`, 'm'))?.[1]?.trim() : undefined);
const URL_ = read('backend/.dev.vars', 'SUPABASE_URL');
const SEC = read('backend/.dev.vars', 'SUPABASE_SERVICE_ROLE_KEY');
const PUB = read('mobile/.env', 'EXPO_PUBLIC_SUPABASE_ANON_KEY');

test.describe('study groups between two students', () => {
  test.skip(!FLAGGED || !URL_ || !SEC || !PUB, 'needs a groups build (E2E_GROUPS=1) and Supabase configured');
  const admin = () => ({ apikey: SEC!, Authorization: `Bearer ${SEC}`, 'Content-Type': 'application/json' });
  const created: string[] = [];
  const tag = Date.now();
  const pw = crypto.randomBytes(18).toString('base64url');

  async function student(browser: Browser, n: string) {
    const email = `learnivo-groups-e2e-${n}-${tag}@example.test`;
    const r = await fetch(`${URL_}/auth/v1/admin/users`, { method: 'POST', headers: admin(), body: JSON.stringify({ email, password: pw, email_confirm: true }) });
    expect(r.ok).toBe(true);
    created.push(((await r.json()) as { id: string }).id);
    const s = await fetch(`${URL_}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: PUB!, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: pw }) });
    expect(s.ok).toBe(true);
    const session = await s.json();
    const ref = new URL(URL_!).hostname.split('.')[0];
    const context = await browser.newContext();
    await context.addInitScript(
      ([key, value]) => {
        if (!localStorage.getItem(key!)) localStorage.setItem(key!, value!);
      },
      [`sb-${ref}-auth-token`, JSON.stringify(session)],
    );
    const page = await context.newPage();
    await onboard(page);
    await settle(page);
    return page;
  }

  test.afterAll(async () => {
    for (const id of created) await fetch(`${URL_}/auth/v1/admin/users/${id}`, { method: 'DELETE', headers: admin() });
  });

  test('create, share, join, copy, report, moderate and delete', async ({ browser }) => {
    test.setTimeout(240_000);
    const a = await student(browser, 'a');
    const b = await student(browser, 'b');
    const findings: Finding[] = [];

    // A starts a group and shares a note from the sample library.
    await a.goto('/groups');
    await a.getByTestId('groups-display-name').fill('Asha');
    await a.getByTestId('groups-name').fill('Sem 5 OS revision');
    await a.getByTestId('groups-create').click();
    const code = (await a.getByTestId('group-code').last().innerText()).trim();
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
    await a.getByTestId('group-share-open').last().click();
    await a.getByTestId('group-share-item').first().click();
    await expect(a.getByText('Shared with the group')).toBeVisible();
    await expect(a.getByTestId('group-shared')).toHaveCount(1);
    await a.getByTestId('group-share-open').last().click();
    await audit(a, '/groups/[id] (owner, share picker)', 'light', findings);
    await a.getByTestId('group-share-open').last().click();
    const title = (await a.getByTestId('group-shared').first().locator('div').first().innerText()).split('\n')[0]!.trim();

    // A wrong code is refused in plain language; the right one lets B in.
    await b.goto('/groups');
    await b.getByTestId('groups-display-name').fill('Ravi');
    await b.getByTestId('groups-code').fill('ABCD-EFGH');
    await b.getByTestId('groups-join').click();
    await expect(b.getByTestId('groups-error')).toContainText('No group has that code');
    await audit(b, '/groups (with error)', 'light', findings);
    await b.getByTestId('groups-code').fill(code.toLowerCase());
    await b.getByTestId('groups-join').click();
    await expect(b.getByText('Sem 5 OS revision').last()).toBeVisible();
    await expect(b.getByText('Shared by Asha').last()).toBeVisible();

    // B copies it into their own library, credited.
    await b.getByTestId('group-copy').last().click();
    await expect(b.getByText(/Shared by Asha in "Sem 5 OS revision"/).last()).toBeVisible();
    await b.goBack();

    // B reports it; A sees and closes the report, then removes B.
    await b.getByTestId('group-report-open').last().click();
    await b.getByTestId('group-report-reason').last().fill('wrong answer in part 2');
    await audit(b, '/groups/[id] (member, report form)', 'light', findings);
    await b.emulateMedia({ colorScheme: 'dark' });
    await audit(b, '/groups/[id] (member, report form)', 'dark', findings);
    await b.emulateMedia({ colorScheme: 'light' });
    await b.getByTestId('group-report-send').last().click();
    await expect(b.getByText('Report sent to the group owner')).toBeVisible();

    await a.reload();
    await expect(a.getByTestId('group-report')).toContainText('wrong answer in part 2');
    await expect(a.getByTestId('group-report')).toContainText(title.slice(0, 20));
    await audit(a, '/groups/[id] (owner, report to review)', 'light', findings);
    await a.emulateMedia({ colorScheme: 'dark' });
    await audit(a, '/groups/[id] (owner, report to review)', 'dark', findings);
    await a.emulateMedia({ colorScheme: 'light' });
    // The report is about A's own item: A can't close it; Learnivo's moderators do (the service key stands in here).
    await expect(a.getByTestId('group-report')).toContainText('Learnivo’s moderators will review it');
    await expect(a.getByTestId('group-resolve')).toHaveCount(0);
    const gid = new URL(a.url()).pathname.split('/').pop();
    const closed = await fetch(`${URL_}/rest/v1/group_reports?group_id=eq.${gid}&status=eq.open`, {
      method: 'PATCH',
      headers: { ...admin(), Prefer: 'return=representation' },
      body: JSON.stringify({ status: 'resolved', resolved_by: 'moderator', resolved_at: new Date().toISOString() }),
    });
    expect(((await closed.json()) as unknown[]).length).toBe(1);
    await a.reload();
    await expect(a.getByTestId('group-report')).toHaveCount(0);
    a.on('dialog', (d) => void d.accept());
    await a.getByTestId('group-remove-member').click();
    const confirmBtn = a.getByRole('button', { name: 'Remove', exact: true });
    if (await confirmBtn.isVisible().catch(() => false)) await confirmBtn.click();
    await expect(a.getByText('Members (1)')).toBeVisible();

    await b.reload();
    await expect(b.getByText('Group not found')).toBeVisible();

    // B cannot come straight back with the code; A sees the removal and can allow B back.
    await b.goto('/groups');
    await b.getByTestId('groups-display-name').fill('Ravi');
    await b.getByTestId('groups-code').fill(code);
    await b.getByTestId('groups-join').click();
    await expect(b.getByTestId('groups-error')).toContainText('The owner removed you');
    await a.reload();
    await expect(a.getByText('Removed (1)')).toBeVisible();
    await a.getByTestId('group-allow-back').click();
    await expect(a.getByText('They can join again with the code')).toBeVisible();
    await expect(a.getByText('Removed (1)')).toHaveCount(0);
    await b.getByTestId('groups-join').click();
    await expect(b.getByText('Shared by Asha').last()).toBeVisible();
    await a.reload();
    await expect(a.getByText('Members (2)')).toBeVisible();

    // A deletes the group.
    await a.getByTestId('group-delete').click();
    const del = a.getByRole('button', { name: 'Delete', exact: true });
    if (await del.isVisible().catch(() => false)) await del.click();
    await expect(a.getByText('No groups yet')).toBeVisible();
    await audit(a, '/groups (empty)', 'light', findings);
    expect(findings).toEqual([]);
  });
});
