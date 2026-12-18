// Live checks of students' solutions (ADR-277) against the real Supabase project, after migration
// 20261218100000_community_solutions.sql is applied. Creates five throwaway confirmed users
// (*@example.test), makes one a moderator with the service key, and always deletes them all (which
// deletes their names, solutions, votes, reports and the moderator row). Uses no AI. Prints no keys.
// Usage: node scripts/test-community-live.mjs
import crypto from 'node:crypto';
import fs from 'node:fs';

const read = (f, k) => (fs.readFileSync(f, 'utf8').match(new RegExp(`^${k}=(.*)$`, 'm')) || [])[1]?.trim();
const URL_ = read('backend/.dev.vars', 'SUPABASE_URL');
const SEC = read('backend/.dev.vars', 'SUPABASE_SERVICE_ROLE_KEY');
const PUB = read('mobile/.env', 'EXPO_PUBLIC_SUPABASE_ANON_KEY');
if (!URL_ || !SEC || !PUB) {
  console.log('Supabase is not configured in backend/.dev.vars and mobile/.env');
  process.exit(1);
}

const results = [];
const check = (name, ok, extra = '') => {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  (' + extra + ')' : ''}`);
};
const j = async (r) => {
  const t = await r.text();
  try {
    return JSON.parse(t);
  } catch {
    return t;
  }
};
const admin = { apikey: SEC, Authorization: `Bearer ${SEC}`, 'Content-Type': 'application/json' };
const pw = crypto.randomBytes(18).toString('base64url');
const tag = Date.now();
const users = [];
async function mkUser(n) {
  const email = `learnivo-sol-${n}-${tag}@example.test`;
  const r = await fetch(`${URL_}/auth/v1/admin/users`, { method: 'POST', headers: admin, body: JSON.stringify({ email, password: pw, email_confirm: true }) });
  const u = await j(r);
  if (!r.ok) throw new Error(`create user ${r.status}`);
  users.push(u.id);
  const s = await fetch(`${URL_}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: PUB, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: pw }) });
  const sj = await j(s);
  if (!s.ok) throw new Error(`sign in ${s.status}`);
  return { id: u.id, token: sj.access_token };
}
const rest = (tok, path, init = {}) =>
  fetch(`${URL_}/rest/v1/${path}`, { ...init, headers: { apikey: PUB, ...(tok ? { Authorization: `Bearer ${tok}` } : {}), 'Content-Type': 'application/json', Prefer: 'return=representation', ...(init.headers || {}) } });
const rpc = (tok, fn, args = {}) => rest(tok, `rpc/${fn}`, { method: 'POST', body: JSON.stringify(args) });
const val = async (tok, fn, args) => j(await rpc(tok, fn, args));
const says = async (r, code) => !r.ok && JSON.stringify(await j(r)).includes(code);
const KEY = 'nta:603421902';
const BODY = 'Roots α and α + 2: compare the sum and product of roots. n = 7, α = −5, so n + α = 2.';

try {
  const A = await mkUser('a');
  const B = await mkUser('b');
  const C = await mkUser('c');
  const D = await mkUser('d');
  const M = await mkUser('m');
  check('five test accounts signed in', !!(A.token && B.token && C.token && D.token && M.token));

  let r = await rpc(null, 'question_solutions_for', { p_key: KEY });
  check('signed-out visitors cannot read solutions', !r.ok, String(r.status));
  r = await rpc(A.token, 'post_solution', { p_key: KEY, p_body: BODY, p_answer: 'C' });
  check('posting needs a community name first', await says(r, 'no_community_name'), String(r.status));
  r = await rpc(A.token, 'set_community_name', { p_name: 'NTA Official' });
  check('an official-looking name is refused', await says(r, 'name_reserved'), String(r.status));
  r = await rpc(A.token, 'set_community_name', { p_name: `Asha ${tag % 1000}` });
  check('a normal name is accepted', r.ok, String(r.status));
  r = await rpc(B.token, 'set_community_name', { p_name: `asha ${tag % 1000}` });
  check('names are unique, ignoring capitals', await says(r, 'name_taken'), String(r.status));
  r = await rest(A.token, 'community_profiles', { method: 'POST', body: JSON.stringify({ user_id: A.id, display_name: 'Learnivo Admin', name_key: 'learnivo admin' }) });
  check('the name table cannot be written directly', !r.ok, String(r.status));

  r = await rpc(A.token, 'post_solution', { p_key: KEY, p_body: 'Full working at www.example.com/answers ok', p_answer: null });
  check('links are refused by the server', await says(r, 'no_links'), String(r.status));
  r = await rpc(A.token, 'post_solution', { p_key: KEY, p_body: 'Call me on 98765 43210 for the full working', p_answer: null });
  check('phone numbers are refused by the server', await says(r, 'no_contact'), String(r.status));
  r = await rpc(A.token, 'post_solution', { p_key: KEY, p_body: BODY, p_answer: 'c' });
  const solId = await j(r);
  check('a solution is posted', r.ok && typeof solId === 'string', String(r.status));
  r = await rpc(A.token, 'post_solution', { p_key: KEY, p_body: `${BODY} Again.`, p_answer: null });
  check('one solution per student per question', await says(r, 'solution_exists'), String(r.status));
  r = await rest(A.token, `question_solutions?id=eq.${solId}`, { method: 'PATCH', body: JSON.stringify({ body: 'edited after a report came in' }) });
  const after = await j(await rest(A.token, `question_solutions?id=eq.${solId}&select=body`));
  check('a solution cannot be edited', Array.isArray(after) && after[0]?.body === BODY, String(r.status));
  check('another student cannot read the table directly', (await j(await rest(B.token, `question_solutions?question_key=eq.${KEY}`))).length === 0);

  const listB = await val(B.token, 'question_solutions_for', { p_key: KEY });
  const mineB = Array.isArray(listB) ? listB.find((x) => x.id === solId) : null;
  check('another student reads it through the function, with the name and final answer', mineB?.name?.startsWith('Asha') && mineB.final_answer === 'C' && mineB.mine === false);
  check('no email appears anywhere in what is returned', !JSON.stringify(listB).includes('@example.test'));
  const counts = await val(B.token, 'question_solution_counts', { p_keys: [KEY, 'nta:603421903'] });
  check('counts per question', counts?.[KEY] >= 1 && counts['nta:603421903'] === undefined);

  check('marking helpful counts once', (await val(B.token, 'vote_solution', { p_solution: solId, p_helpful: true })) === 1 && (await val(B.token, 'vote_solution', { p_solution: solId, p_helpful: true })) === 1);
  r = await rpc(A.token, 'vote_solution', { p_solution: solId, p_helpful: true });
  check('authors cannot mark their own solution', await says(r, 'own_solution'), String(r.status));
  r = await rest(B.token, 'solution_votes', { method: 'POST', body: JSON.stringify({ solution_id: solId, user_id: C.id }) });
  check('votes cannot be written directly', !r.ok, String(r.status));

  // Reports: three different students hide it; the author still sees it.
  check('student B reports it', (await rpc(B.token, 'report_solution', { p_solution: solId, p_reason: 'automated test: wrong' })).ok);
  check('reporting twice changes nothing', (await rpc(B.token, 'report_solution', { p_solution: solId, p_reason: 'automated test: again' })).ok);
  for (const S of [C, D]) await rpc(S.token, 'set_community_name', { p_name: `Tester ${S.id.slice(0, 6)}` });
  await rpc(C.token, 'report_solution', { p_solution: solId, p_reason: 'automated test: spam' });
  check('still visible after two reports', (await val(D.token, 'question_solutions_for', { p_key: KEY })).some((x) => x.id === solId));
  await rpc(D.token, 'report_solution', { p_solution: solId, p_reason: 'automated test: rude' });
  check('three reports hide it from other students', !(await val(D.token, 'question_solutions_for', { p_key: KEY })).some((x) => x.id === solId));
  const own = (await val(A.token, 'question_solutions_for', { p_key: KEY })).find((x) => x.id === solId);
  check('the author still sees it, marked hidden with the reason', own?.hidden === true && /3 students/.test(own.hidden_reason ?? ''));

  // Blocking
  await rest(B.token, 'user_blocks', { method: 'POST', body: JSON.stringify({ blocker_id: B.id, blocked_id: C.id }) });
  r = await rpc(C.token, 'post_solution', { p_key: 'nta:603421903', p_body: 'Use dimensional analysis: each side must be M L⁻¹ T⁻².', p_answer: 'B' });
  check('student C posts on another question', r.ok, String(r.status));
  check('B, who blocked C, does not see it', (await val(B.token, 'question_solutions_for', { p_key: 'nta:603421903' })).length === 0);
  check('D sees it', (await val(D.token, 'question_solutions_for', { p_key: 'nta:603421903' })).length === 1);
  const blocked = await val(B.token, 'my_blocked_students');
  check('B can list whom they blocked, by community name', Array.isArray(blocked) && blocked[0]?.user_id === C.id && blocked[0].name.startsWith('Tester'));

  // Moderator
  r = await rpc(B.token, 'admin_solution_reports', { p_status: 'open' });
  check('students cannot open the moderator list', await says(r, 'not_moderator'), String(r.status));
  r = await fetch(`${URL_}/rest/v1/platform_admins`, { method: 'POST', headers: admin, body: JSON.stringify({ user_id: M.id, note: 'automated test' }) });
  const reports = await val(M.token, 'admin_solution_reports', { p_status: 'open' });
  const ours = Array.isArray(reports) ? reports.filter((x) => x.solution_id === solId) : [];
  check('the moderator sees the three reports with the excerpt, never an email', ours.length === 3 && ours[0].excerpt.startsWith('Roots') && !JSON.stringify(ours).includes('@example.test'));
  const alerts = await val(M.token, 'moderator_alerts');
  check('reported solutions count in the moderator alert', alerts?.open_solution_reports >= 3);
  r = await rpc(M.token, 'admin_keep_solution', { p_report: ours[0].id, p_reason: 'automated test: method is right' });
  check('keeping it closes all three reports and shows it again', r.ok && (await val(D.token, 'question_solutions_for', { p_key: KEY })).some((x) => x.id === solId));
  await rpc(D.token, 'report_solution', { p_solution: (await val(D.token, 'question_solutions_for', { p_key: 'nta:603421903' }))[0].id, p_reason: 'automated test: remove' });
  const r2 = (await val(M.token, 'admin_solution_reports', { p_status: 'open' })).find((x) => x.reported_user === C.id);
  r = await rpc(M.token, 'admin_remove_solution', { p_report: r2.id, p_reason: 'automated test: removal' });
  check('removing it deletes the solution for everyone', r.ok && (await val(D.token, 'question_solutions_for', { p_key: 'nta:603421903' })).length === 0);

  // Suspension
  await rpc(M.token, 'admin_suspend_user', { p_user: D.id, p_days: 1, p_reason: 'automated test: suspension' });
  r = await rpc(D.token, 'post_solution', { p_key: 'nta:603421904', p_body: 'A long enough solution body from a suspended account.', p_answer: null });
  check('a suspended account cannot post', await says(r, 'account_suspended'), String(r.status));

  r = await rpc(A.token, 'delete_my_solution', { p_solution: solId });
  check('authors can delete their own', r.ok && (await val(B.token, 'question_solutions_for', { p_key: KEY })).every((x) => x.id !== solId));
} catch (e) {
  check(`unexpected error: ${e.message}`, false);
} finally {
  await fetch(`${URL_}/rest/v1/moderation_actions?reason=like.automated%20test*`, { method: 'DELETE', headers: admin });
  let deleted = 0;
  for (const id of users) {
    const d = await fetch(`${URL_}/auth/v1/admin/users/${id}`, { method: 'DELETE', headers: admin });
    if (d.ok) deleted++;
  }
  console.log(`test users deleted: ${deleted}/${users.length}`);
  const left = await j(await fetch(`${URL_}/rest/v1/question_solutions?author_id=in.(${users.join(',')})&select=id`, { headers: admin }));
  check('the test solutions are gone with their accounts', Array.isArray(left) && left.length === 0);
}
const failed = results.filter((x) => !x).length;
console.log(failed ? `FAILED ${failed}/${results.length}` : `ALL PASSED ${results.length}/${results.length}`);
process.exit(failed ? 1 : 0);
