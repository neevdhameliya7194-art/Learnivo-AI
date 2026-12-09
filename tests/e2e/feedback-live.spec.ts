import crypto from 'node:crypto';
import fs from 'node:fs';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { audit, onboard, type Finding } from './helpers';

/**
 * Feedback, the team inbox and opt-in usage numbers on the real Supabase project, signed in
 * (ADR-140). Two throwaway accounts (*@example.test): a student and a test moderator. Sessions are
 * placed in the browser, so nobody types a password. Both accounts are always deleted afterwards,
 * which deletes their feedback and usage rows. The moderator only touches the test's own message.
 */
const read = (f: string, k: string) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8').match(new RegExp(`^${k}=(.*)$`, 'm'))?.[1]?.trim() : undefined);
const URL_ = read('backend/.dev.vars', 'SUPABASE_URL');
const SEC = read('backend/.dev.vars', 'SUPABASE_SERVICE_ROLE_KEY');
const PUB = read('mobile/.env', 'EXPO_PUBLIC_SUPABASE_ANON_KEY');

test.describe('feedback and team inbox, signed in', () => {
  test.skip(!URL_ || !SEC || !PUB, 'needs Supabase configured');
  const admin = () => ({ apikey: SEC!, Authorization: `Bearer ${SEC}`, 'Content-Type': 'application/json' });
  const tag = `${Date.now()}`;
  const users: { id: string; session: unknown }[] = [];

  async function mkUser(name: string) {
    const email = `learnivo-fb-e2e-${name}-${tag}@example.test`;
    const pw = crypto.randomBytes(18).toString('base64url');
    const r = await fetch(`${URL_}/auth/v1/admin/users`, { method: 'POST', headers: admin(), body: JSON.stringify({ email, password: pw, email_confirm: true }) });
    expect(r.ok).toBe(true);
    const id = ((await r.json()) as { id: string }).id;
    const s = await fetch(`${URL_}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: PUB!, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: pw }) });
    expect(s.ok).toBe(true);
    const u = { id, session: await s.json() };
    users.push(u);
    return u;
  }

  test.afterAll(async () => {
    for (const u of users) await fetch(`${URL_}/auth/v1/admin/users/${u.id}`, { method: 'DELETE', headers: admin() });
  });

  async function device(browser: Browser, session: unknown): Promise<Page> {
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

  test('a student sends feedback and shares usage; the team replies; the student sees the reply', async ({ browser }) => {
    test.setTimeout(240_000);
    const findings: Finding[] = [];
    const student = await mkUser('s');
    const mod = await mkUser('m');
    const grant = await fetch(`${URL_}/rest/v1/platform_admins`, { method: 'POST', headers: admin(), body: JSON.stringify({ user_id: mod.id, note: 'automated browser test' }) });
    expect(grant.ok).toBe(true);
    const message = `automated browser test ${tag}: the planner did not save my task`;

    // The student writes a bug report.
    const s = await device(browser, student.session);
    await s.goto('/feedback');
    await s.getByTestId('feedback-kind-bug').click();
    await s.getByTestId('feedback-text').fill('short');
    await s.getByTestId('feedback-send').click();
    await expect(s.getByTestId('feedback-error')).toBeVisible();
    await s.getByTestId('feedback-text').fill(message);
    await s.getByTestId('feedback-send').click();
    await expect(s.getByTestId('feedback-item-message').filter({ hasText: message })).toBeVisible({ timeout: 20_000 });
    await expect(s.getByTestId('feedback-item').filter({ hasText: message })).toContainText('Sent');
    await audit(s, '/feedback (signed in)', 'light', findings);

    // Sharing usage numbers is off until the student turns it on; then today's row is stored.
    await s.goto('/privacy');
    const toggle = s.getByRole('switch', { name: 'Share basic usage numbers' });
    await expect(toggle).toBeEnabled();
    await expect(toggle).not.toBeChecked();
    await toggle.click();
    await expect(toggle).toBeChecked({ timeout: 20_000 });
    await s.getByTestId('measure-show').click();
    await expect(s.getByTestId('measure-row').first()).toBeVisible({ timeout: 20_000 });
    await audit(s, '/privacy (sharing on)', 'light', findings);

    // A student cannot open the team inbox.
    await s.goto('/team');
    await expect(s.getByText('Learnivo team only')).toBeVisible({ timeout: 20_000 });

    // The test moderator sees the message with no account details and replies.
    const m = await device(browser, mod.session);
    await m.goto('/team');
    const card = m.getByTestId('team-feedback').filter({ hasText: message });
    await expect(card).toBeVisible({ timeout: 20_000 });
    await expect(m.getByTestId('team-count')).toContainText('no name, email or account');
    await expect(card).not.toContainText('@example.test');
    await audit(m, '/team (signed in)', 'light', findings);
    await card.getByTestId('team-feedback-reply').fill('Thank you, fixed in the next update.');
    await card.getByTestId('team-feedback-close').click();
    await expect(m.getByTestId('team-feedback').filter({ hasText: message })).toHaveCount(0, { timeout: 20_000 });
    await m.getByRole('tab', { name: 'Closed' }).click();
    await expect(m.getByTestId('team-feedback').filter({ hasText: message })).toContainText('Your team replied: Thank you, fixed in the next update.', { timeout: 20_000 });

    // The student sees the answer.
    await s.goto('/feedback');
    const mine = s.getByTestId('feedback-item').filter({ hasText: message });
    await expect(mine).toContainText('Answered', { timeout: 20_000 });
    await expect(mine.getByTestId('feedback-item-reply')).toHaveText('Thank you, fixed in the next update.');

    // Turning sharing off and deleting what was shared leaves nothing stored.
    await s.goto('/privacy');
    await s.getByTestId('measure-delete').click();
    await expect(s.getByTestId('measure-none')).toBeVisible({ timeout: 20_000 });
    expect(findings).toEqual([]);
  });
});
