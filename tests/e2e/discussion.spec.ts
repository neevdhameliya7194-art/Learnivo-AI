import crypto from 'node:crypto';
import fs from 'node:fs';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { audit, onboard, type Finding } from './helpers';

/**
 * Group discussion and the moderator console, against the real Supabase project in a groups build.
 * Creates three throwaway confirmed accounts (*@example.test): two students and one moderator
 * (made a moderator with the service key, as the owner would with `npm run moderator`). Sessions
 * are placed in the browser (nobody types a password). Everything is deleted afterwards, including
 * the test entries in the moderation record.
 */
const read = (f: string, k: string) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8').match(new RegExp(`^${k}=(.*)$`, 'm'))?.[1]?.trim() : undefined);
const FLAGGED = process.env.E2E_GROUPS === '1' || (process.env.E2E_GROUPS !== '0' && (process.env.EXPO_PUBLIC_GROUPS ?? read('mobile/.env', 'EXPO_PUBLIC_GROUPS')) === '1');
const URL_ = read('backend/.dev.vars', 'SUPABASE_URL');
const SEC = read('backend/.dev.vars', 'SUPABASE_SERVICE_ROLE_KEY');
const PUB = read('mobile/.env', 'EXPO_PUBLIC_SUPABASE_ANON_KEY');

const settle = (page: Page) => page.waitForTimeout(900);

test.describe('group discussion and moderation', () => {
  test.skip(!FLAGGED || !URL_ || !SEC || !PUB, 'needs a groups build (E2E_GROUPS=1) and Supabase configured');
  const admin = () => ({ apikey: SEC!, Authorization: `Bearer ${SEC}`, 'Content-Type': 'application/json' });
  const created: string[] = [];
  const tag = Date.now();
  const pw = crypto.randomBytes(18).toString('base64url');

  async function account(browser: Browser, n: string) {
    const email = `learnivo-discussion-e2e-${n}-${tag}@example.test`;
    const r = await fetch(`${URL_}/auth/v1/admin/users`, { method: 'POST', headers: admin(), body: JSON.stringify({ email, password: pw, email_confirm: true }) });
    expect(r.ok).toBe(true);
    const id = ((await r.json()) as { id: string }).id;
    created.push(id);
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
    return { page, id };
  }

  test.afterAll(async () => {
    await fetch(`${URL_}/rest/v1/moderation_actions?reason=like.e2e%20test*`, { method: 'DELETE', headers: admin() });
    for (const id of created) await fetch(`${URL_}/auth/v1/admin/users/${id}`, { method: 'DELETE', headers: admin() });
  });

  const both = async (page: Page, screen: string, findings: Finding[]) => {
    await audit(page, screen, 'light', findings);
    await page.emulateMedia({ colorScheme: 'dark' });
    await audit(page, screen, 'dark', findings);
    await page.emulateMedia({ colorScheme: 'light' });
  };

  test('post, reply, report, moderator removes and suspends, the record, and who can see what', async ({ browser }) => {
    test.setTimeout(300_000);
    const { page: a } = await account(browser, 'a');
    const { page: b } = await account(browser, 'b');
    const { page: m, id: modId } = await account(browser, 'm');
    const findings: Finding[] = [];
    for (const p of [a, m]) p.on('dialog', (d) => void d.accept());

    // A starts a group; B joins.
    await a.goto('/groups');
    await expect(a.getByTestId('groups-moderation')).toHaveCount(0);
    await a.getByTestId('groups-display-name').fill('Asha');
    await a.getByTestId('groups-name').fill('DBMS doubts');
    await a.getByTestId('groups-create').click();
    const code = (await a.getByTestId('group-code').last().innerText()).trim();
    await b.goto('/groups');
    await b.getByTestId('groups-display-name').fill('Ravi');
    await b.getByTestId('groups-code').fill(code);
    await b.getByTestId('groups-join').click();
    await expect(b.getByText('DBMS doubts').last()).toBeVisible();

    // The rules are one tap away; contact details are refused before anything is sent.
    await expect(a.getByText('No messages yet')).toBeVisible();
    await a.getByTestId('post-rules-open').last().click();
    await expect(a.getByTestId('post-rules').last()).toContainText('Keep it about studying, and be kind');
    await a.getByTestId('post-text').last().fill('call me on 98765 43210');
    await a.getByTestId('post-send').last().click();
    await expect(a.getByTestId('post-problem').last()).toContainText('looks like a phone number');
    await both(a, '/groups/[id] (discussion, rules and refusal)', findings);

    // A posts; B replies; both see the conversation.
    await a.getByTestId('post-text').last().fill('Which normal form removes transitive dependencies?');
    await a.getByTestId('post-send').last().click();
    await expect(a.getByTestId('post-thread')).toHaveCount(1);
    await expect(a.getByTestId('post-body').last()).toHaveText('Which normal form removes transitive dependencies?');
    await expect(a.getByTestId('post-text').last()).toHaveValue('');
    await b.reload();
    await expect(b.getByTestId('post-thread')).toHaveCount(1);
    await expect(b.getByTestId('post').last()).toContainText('Asha · owner');
    await b.getByTestId('post-reply-open').last().click();
    await b.getByTestId('post-reply-text').last().fill('3NF. Every non-key attribute must depend only on the key.');
    await b.getByTestId('post-reply-send').last().click();
    await expect(b.getByTestId('post-reply')).toHaveCount(1);
    await both(b, '/groups/[id] (discussion with a reply)', findings);
    await a.reload();
    await expect(a.getByTestId('post-reply').last()).toContainText('Ravi');

    // A link is shown as text, never as a link.
    await b.getByTestId('post-text').last().fill('Good notes at https://example.org/dbms <b>bold</b> [x](https://example.org)');
    await b.getByTestId('post-send').last().click();
    await expect(b.getByTestId('post-thread')).toHaveCount(2);
    expect(await b.getByTestId('post-thread').first().locator('a').count()).toBe(0);
    await expect(b.getByTestId('post-body').first()).toHaveText('Good notes at https://example.org/dbms <b>bold</b> [x](https://example.org)');

    // A reports B's message. The owner sees it with what was said.
    await a.reload();
    await a.getByTestId('post-report-open').first().click();
    await a.getByTestId('post-report-reason').last().fill('advertising a website');
    await a.getByTestId('post-report-send').last().click();
    await expect(a.getByText('Report sent to the group owner and Learnivo moderators')).toBeVisible();
    await a.reload();
    await expect(a.getByTestId('group-report')).toContainText('Message by Ravi');
    await expect(a.getByTestId('group-report-excerpt')).toContainText('Good notes at https://example.org/dbms');

    // A student who is not a moderator cannot use the console.
    await b.goto('/moderation');
    await expect(b.getByText('Moderators only')).toBeVisible();

    // The owner of Learnivo makes M a moderator (service key, as `npm run moderator -- add` does).
    await m.goto('/groups');
    await expect(m.getByTestId('groups-moderation')).toHaveCount(0);
    const grant = await fetch(`${URL_}/rest/v1/platform_admins`, { method: 'POST', headers: admin(), body: JSON.stringify({ user_id: modId, note: 'e2e test' }) });
    expect(grant.ok).toBe(true);
    await m.reload();
    await m.getByTestId('groups-moderation').click();
    await expect(m).toHaveURL(/\/moderation$/);
    const report = m.getByTestId('mod-report').filter({ hasText: 'Good notes at https://example.org/dbms' });
    await expect(report).toHaveCount(1);
    await expect(report).toContainText('Reason given: advertising a website');
    await expect(report).toContainText('By Ravi in "DBMS doubts" · reported by Asha');
    expect(await m.content()).not.toContain('@example.test');
    await both(m, '/moderation (open reports)', findings);

    // Every action needs a written reason.
    await report.getByTestId('mod-suspend-7').click();
    await expect(m.getByText('Write a short reason first')).toBeVisible();
    await m.getByTestId('mod-reason').fill('e2e test: advertising, rule 4');
    await report.getByTestId('mod-suspend-7').click();
    await expect(m.getByText('Account suspended from groups for 7 days')).toBeVisible();
    await expect(report).toContainText('Author suspended');
    await m.getByTestId('mod-reason').fill('e2e test: removing the advert');
    await report.getByTestId('mod-remove').click();
    await expect(m.getByText('Removed and report closed')).toBeVisible();
    await expect(report).toHaveCount(0);

    // B is told why, can still read, and cannot post.
    await b.goto('/groups');
    await expect(b.getByTestId('groups-suspended')).toContainText('Your account is suspended from study groups until');
    await expect(b.getByTestId('groups-suspended')).toContainText('e2e test: advertising, rule 4');
    await both(b, '/groups (suspended)', findings);

    // B appeals from inside the app: too short is refused, then one appeal is sent.
    await b.getByTestId('appeal-text').fill('Not fair');
    await b.getByTestId('appeal-send').click();
    await expect(b.getByTestId('appeal-error')).toContainText('at least 20 characters');
    const appealText = 'It was a link to free lecture notes for our own course, not an advert.';
    await b.getByTestId('appeal-text').fill(appealText);
    await b.getByTestId('appeal-send').click();
    await expect(b.getByTestId('appeal-state')).toContainText('Your appeal has been sent');
    await expect(b.getByTestId('appeal-text')).toHaveCount(0);
    await b.reload();
    await expect(b.getByTestId('appeal-status')).toContainText(appealText);
    await both(b, '/groups (appeal sent)', findings);
    // A student never sees the moderator alert.
    await b.goto('/');
    await expect(b.getByTestId('home-ask')).toBeVisible();
    await expect(b.getByTestId('home-moderation')).toHaveCount(0);

    // The moderator is told on Home and on Study groups that an appeal is waiting.
    await m.goto('/');
    await expect(m.getByTestId('home-moderation')).toContainText(/appeals? waiting/);
    await m.goto('/groups');
    await expect(m.getByTestId('groups-moderation')).toContainText(/appeals? waiting/);
    await m.getByTestId('groups-moderation').click();
    await m.getByText(/^Suspended \(\d+\)$/).click();
    const appealCard = m.getByTestId('mod-appeal').filter({ hasText: appealText });
    await expect(appealCard).toContainText('Suspended for: e2e test: advertising, rule 4');
    await expect(appealCard).toContainText('From Ravi');
    await expect(appealCard).toContainText('You suspended this account');
    expect(await m.content()).not.toContain('@example.test');
    await both(m, '/moderation (appeal waiting)', findings);
    await appealCard.getByTestId('mod-appeal-decline').click();
    await expect(m.getByText('Write a short reason first')).toBeVisible();
    await m.getByTestId('mod-reason').fill('e2e test: declined, links to outside sites need the owner to agree first');
    await appealCard.getByTestId('mod-appeal-decline').click();
    await expect(m.getByText('Appeal declined')).toBeVisible();
    await expect(appealCard).toHaveCount(0);
    await expect(m.getByTestId('mod-appeal-decided').filter({ hasText: appealText })).toContainText('Declined');
    // B reads the reply and cannot appeal the same suspension twice.
    await b.goto('/groups');
    await expect(b.getByTestId('appeal-state')).toContainText('read and declined');
    await expect(b.getByTestId('appeal-reply')).toContainText('links to outside sites need the owner to agree first');
    await expect(b.getByTestId('appeal-text')).toHaveCount(0);
    await b.getByTestId('group-item').first().click();
    await expect(b.getByTestId('post-thread')).toHaveCount(1);
    await b.getByTestId('post-text').last().fill('Can I still post?');
    await b.getByTestId('post-send').last().click();
    await expect(b.getByText('Your account is suspended from study groups by Learnivo moderators')).toBeVisible();
    await expect(b.getByTestId('post-thread')).toHaveCount(1);

    // The owner's copy of the report is closed too, and the advert is gone for everyone.
    await a.reload();
    await expect(a.getByTestId('group-report')).toHaveCount(0);
    await expect(a.getByTestId('post-thread')).toHaveCount(1);

    // The moderator lifts the suspension; the record shows every action.
    await m.getByText(/^Suspended( \(\d+\))?$/).click();
    await expect(m.getByTestId('mod-suspended').filter({ hasText: 'e2e test: advertising, rule 4' })).toContainText('Ravi');
    await m.getByTestId('mod-reason').fill('e2e test: lifting after the check');
    await m.getByTestId('mod-suspended').filter({ hasText: 'e2e test: advertising, rule 4' }).getByTestId('mod-lift').click();
    await expect(m.getByText('Suspension lifted')).toBeVisible();
    // A frozen group can be unfrozen from the list, with no open report needed.
    const gid = a.url().split('/groups/')[1]!.split(/[?#]/)[0]!;
    const fr = await fetch(`${URL_}/rest/v1/study_groups?id=eq.${gid}`, { method: 'PATCH', headers: admin(), body: JSON.stringify({ suspended_at: new Date().toISOString(), suspended_reason: 'e2e test freeze' }) });
    expect(fr.ok).toBe(true);
    await m.getByTestId('mod-refresh').click();
    const frozenCard = m.getByTestId('mod-frozen').filter({ hasText: 'e2e test freeze' });
    await expect(frozenCard).toContainText('DBMS doubts');
    await a.reload();
    await expect(a.getByTestId('group-frozen')).toBeVisible();
    await m.getByTestId('mod-reason').fill('e2e test: unfreezing');
    await frozenCard.getByTestId('mod-unfreeze').click();
    await expect(m.getByText('Group unfrozen')).toBeVisible();
    await expect(frozenCard).toHaveCount(0);
    await m.getByText('Record', { exact: true }).click();
    const mine = m.getByTestId('mod-action').filter({ hasText: 'e2e test' });
    await expect(mine).toHaveCount(5);
    await expect(mine.first()).toContainText('Unfroze a group');
    await expect(mine.first()).toContainText('By you');
    await both(m, '/moderation (record)', findings);
    await m.getByText('Closed', { exact: true }).click();
    await expect(m.getByTestId('mod-report').filter({ hasText: 'Good notes at https://example.org/dbms' })).toContainText('Closed by a moderator');

    // B can post again; the owner can remove any message.
    await b.reload();
    await b.getByTestId('post-text').last().fill('Thanks, understood now.');
    await b.getByTestId('post-send').last().click();
    await expect(b.getByTestId('post-thread')).toHaveCount(2);
    await a.reload();
    await a.getByTestId('post-remove').first().click();
    const confirmBtn = a.getByRole('button', { name: 'Remove', exact: true });
    if (await confirmBtn.isVisible().catch(() => false)) await confirmBtn.click();
    await expect(a.getByText('Message removed')).toBeVisible();
    await expect(a.getByTestId('post-thread')).toHaveCount(1);

    expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
  });
});
