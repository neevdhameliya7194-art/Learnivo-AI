import fs from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page, type Route } from '@playwright/test';
import { officialQuestionsOf } from '../../packages/shared/src/officialPapers';
import { auditBoth, onboard, type Finding } from './helpers';

/**
 * Students' solutions (ADR-277), against a pretend server: Supabase sign-in and the community database
 * functions are answered here, so no account is created and nothing is posted anywhere. The database
 * rules themselves are tested in supabase/tests/community_test.sql.
 */
const cloud = fs.existsSync('mobile/.env') && /^EXPO_PUBLIC_SUPABASE_URL=\S+/m.test(fs.readFileSync('mobile/.env', 'utf8'));
const PAPER_ID = 'jee-2026-04-02-s1';
const Q1 = officialQuestionsOf(PAPER_ID)[0]!; // NTA's key: C
const KEY = `nta:${Q1.ref.qid}`;
const ME = '00000000-0000-4000-8000-0000000000e7';
const RAVI = '00000000-0000-4000-8000-0000000000e8';
const dir = process.env.LEARNIVO_NTA_DIR ?? '';
const local = dir ? join(dir, `${PAPER_ID}.pdf`) : '';

interface Sol {
  id: string;
  body: string;
  final_answer: string | null;
  helpful: number;
  created_at: string;
  name: string;
  author_id: string;
  hidden: boolean;
}

/** A small stand-in for the community database functions, with the same error codes. */
function fakeCommunity() {
  const s = {
    name: null as string | null,
    sols: [
      { id: 'sol-ravi', body: 'Let the roots be α and α + 2. Expanding the sum gives a quadratic; comparing the **sum** and **product** of roots gives n = 7 and α = −5, so n + α = 2.', final_answer: 'C', helpful: 2, created_at: new Date(Date.now() - 3_600_000).toISOString(), name: 'Ravi S', author_id: RAVI, hidden: false },
    ] as Sol[],
    votes: new Set<string>(),
    reported: new Set<string>(),
    blocked: new Set<string>(),
    calls: [] as string[],
  };
  const view = (x: Sol) => ({ ...x, mine: x.author_id === ME, voted: s.votes.has(x.id), reported: s.reported.has(x.id), hidden_reason: null });
  const visible = () => s.sols.filter((x) => x.author_id === ME || !s.blocked.has(x.author_id));
  const ok = (r: Route, body: unknown) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  const fail = (r: Route, code: string) => r.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ code: 'P0001', message: code, details: null, hint: null }) });
  const rpc = async (route: Route) => {
    const fn = new URL(route.request().url()).pathname.split('/').pop()!;
    const a = JSON.parse(route.request().postData() || '{}') as Record<string, never>;
    s.calls.push(fn);
    switch (fn) {
      case 'question_solution_counts':
        return ok(route, (a.p_keys as string[]).includes(KEY) ? { [KEY]: visible().length } : {});
      case 'question_solutions_for': {
        const list = visible().sort((x, y) => (x.author_id === ME ? -1 : y.author_id === ME ? 1 : a.p_sort === 'newest' ? y.created_at.localeCompare(x.created_at) : y.helpful - x.helpful));
        return ok(route, list.map(view));
      }
      case 'set_community_name':
        if (String(a.p_name).toLowerCase() === 'ravi s') return fail(route, 'name_taken');
        s.name = a.p_name;
        return ok(route, { display_name: s.name });
      case 'post_solution':
        if (!s.name) return fail(route, 'no_community_name');
        s.sols.push({ id: 'sol-mine', body: a.p_body, final_answer: a.p_answer, helpful: 0, created_at: new Date().toISOString(), name: s.name, author_id: ME, hidden: false });
        return ok(route, 'sol-mine');
      case 'vote_solution': {
        const x = s.sols.find((y) => y.id === a.p_solution)!;
        if (a.p_helpful && !s.votes.has(x.id)) (s.votes.add(x.id), x.helpful++);
        if (!a.p_helpful && s.votes.has(x.id)) (s.votes.delete(x.id), x.helpful--);
        return ok(route, x.helpful);
      }
      case 'report_solution':
        s.reported.add(a.p_solution);
        return ok(route, null);
      case 'delete_my_solution':
        s.sols = s.sols.filter((x) => x.id !== a.p_solution);
        return ok(route, null);
      case 'my_blocked_students':
        return ok(route, [...s.blocked].map((id) => ({ user_id: id, name: 'Ravi S', blocked_at: new Date().toISOString() })));
      default:
        return ok(route, null);
    }
  };
  return { s, rpc };
}

async function signIn(page: Page) {
  const now = Math.floor(Date.now() / 1000);
  const user = { id: ME, aud: 'authenticated', role: 'authenticated', email: 'asha@example.test', app_metadata: { provider: 'email' }, user_metadata: {}, created_at: new Date().toISOString() };
  await page.route('**/auth/v1/otp*', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
  await page.route('**/auth/v1/verify*', (r) =>
    r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ access_token: 'e2e-token', token_type: 'bearer', expires_in: 3600, expires_at: now + 3600, refresh_token: 'e2e-refresh', user }) }),
  );
  await page.route('**/auth/v1/user*', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(user) }));
  await page.goto('/account');
  await page.getByTestId('email').fill('asha@example.test');
  await page.getByTestId('email-send-code').click();
  await page.getByTestId('email-code').fill('123456');
  await expect(page.getByText('Signed in', { exact: true }).first()).toBeVisible();
}

test('students’ solutions: read, mark helpful, share, report, block and delete', async ({ page }) => {
  test.skip(!cloud, 'needs a build with Supabase configured');
  const findings: Finding[] = [];
  const { s, rpc } = fakeCommunity();
  await page.route('**/api/**', (r) => r.abort());
  // The question's pictures come from NTA's paper: a local copy when there is one, otherwise refused
  // (the page then shows "Try again" in place of the pictures, which is fine for this test).
  const pdf = local && fs.existsSync(local) ? fs.readFileSync(local) : null;
  await page.route('https://cdnbbsr.s3waas.gov.in/**', (r) => (pdf ? r.fulfill({ status: 200, contentType: 'application/pdf', body: pdf, headers: { 'access-control-allow-origin': '*' } }) : r.abort()));
  await page.route('**/rest/v1/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await page.route('**/rest/v1/community_profiles*', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(s.name ? [{ display_name: s.name }] : []) }));
  await page.route('**/rest/v1/rpc/**', rpc);
  await page.route('**/rest/v1/user_blocks*', async (r) => {
    const req = r.request();
    if (req.method() === 'POST') s.blocked.add((JSON.parse(req.postData() || '{}') as { blocked_id: string }).blocked_id);
    if (req.method() === 'DELETE') s.blocked.delete(new URL(req.url()).searchParams.get('blocked_id')!.replace(/^eq\./, ''));
    return r.fulfill({ status: 201, contentType: 'application/json', body: '[]' });
  });
  page.on('dialog', (d) => void d.accept());

  await onboard(page);
  const url = `/solutions/${Q1.ref.qid}?paper=${PAPER_ID}`;

  // Signed out: a clear way in, nothing fetched.
  await page.goto(url);
  await expect(page.getByText('Sign in to see students’ solutions')).toBeVisible();
  await expect(page.getByTestId('solutions-key')).toContainText("NTA's final answer key: C.");
  expect(s.calls).toEqual([]);

  await signIn(page);
  await page.goto(url);
  await expect(page.getByText('1 solution', { exact: true })).toBeVisible();
  const ravi = page.getByTestId('solution-sol-ravi');
  await expect(ravi.getByText('Ravi S')).toBeVisible();
  await expect(ravi.getByText('Answer C · matches NTA’s key')).toBeVisible();
  await auditBoth(page, '/solutions (reading)', findings);

  // Helpful: on, and the count from the server.
  await page.getByTestId('solution-helpful-sol-ravi').click();
  await expect(page.getByTestId('solution-helpful-sol-ravi')).toHaveAttribute('aria-label', /You marked it helpful/);
  await expect(ravi.getByText('Helpful · 3')).toBeVisible();

  // Community name: checked here first, then by the server.
  await expect(page.getByTestId('community-name-setup')).toBeVisible();
  await expect(page.getByTestId('community-rules')).toBeVisible();
  await page.getByTestId('community-name').fill('ab');
  await page.getByTestId('community-name-save').click();
  await expect(page.getByText('Choose a name of at least 3 characters')).toBeVisible();
  await page.getByTestId('community-name').fill('Ravi S');
  await page.getByTestId('community-name-save').click();
  await expect(page.getByText('Another student already uses that name')).toBeVisible();
  await page.getByTestId('community-name').fill('Asha K');
  await page.getByTestId('community-name-save').click();
  await expect(page.getByText('Posting as Asha K')).toBeVisible();

  // Sharing: contact details are refused before sending.
  await page.getByTestId('solution-body').fill('Message me on 98765 43210 and I will explain it.');
  await page.getByTestId('solution-post').click();
  await expect(page.getByTestId('solution-error')).toContainText('phone number or email address');
  expect(s.calls).not.toContain('post_solution');
  await page.getByTestId('solution-body').fill('Sum of roots: 2α + 2 = −(coefficient). Product of roots gives n = 7, and then α = −5. So n + α = 2.');
  await page.getByTestId('solution-answer').fill('c');
  await page.getByTestId('solution-post').click();
  await expect(page.getByText('2 solutions', { exact: true })).toBeVisible();
  const mine = page.getByTestId('solution-sol-mine');
  await expect(mine.getByText('You', { exact: true })).toBeVisible();
  await expect(mine.getByText('Answer C · matches NTA’s key')).toBeVisible();
  await expect(page.getByTestId('solution-composer')).toHaveCount(0);
  await auditBoth(page, '/solutions (after sharing)', findings);

  // Report, then block: Ravi's solution disappears; unblock brings it back.
  await page.getByTestId('solution-report-sol-ravi').click();
  await page.getByTestId('report-reason').fill('Copied from somewhere');
  await page.getByTestId('report-send').click();
  await expect(ravi.getByText('Reported', { exact: true })).toBeVisible();
  await page.getByTestId('solution-block-sol-ravi').click();
  await expect(page.getByText('1 solution', { exact: true })).toBeVisible();
  await expect(page.getByTestId('solution-sol-ravi')).toHaveCount(0);
  await page.getByTestId('blocked-toggle').click();
  await page.getByTestId(`unblock-${RAVI}`).click();
  await expect(page.getByTestId('solution-sol-ravi')).toBeVisible();

  // Delete my own: the box to share one comes back.
  await page.getByTestId('solution-delete-sol-mine').click();
  await expect(page.getByTestId('solution-sol-mine')).toHaveCount(0);
  await expect(page.getByTestId('solution-composer')).toBeVisible();
  expect(findings).toEqual([]);
});
