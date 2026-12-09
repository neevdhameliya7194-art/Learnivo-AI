// Live checks of feedback, opt-in usage numbers and the two new sync collections against the real
// Supabase project. Creates throwaway confirmed users (*@example.test), makes one a moderator with
// the service key, and always deletes them all (their feedback and usage rows go with them).
// Uses no AI. Prints no keys or tokens.
// Usage: node scripts/test-feedback-live.mjs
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
  results.push(!!ok);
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
  const email = `learnivo-fb-${n}-${tag}@example.test`;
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
const rows = async (tok, path) => {
  const r = await j(await rest(tok, path));
  return Array.isArray(r) ? r : [];
};
const says = async (r, code) => !r.ok && JSON.stringify(await j(r)).includes(code);
const send = (tok, body) => rest(tok, 'feedback_reports', { method: 'POST', body: JSON.stringify(body) });
const today = new Date().toISOString().slice(0, 10);
const usage = (tok, body, upsert = true) =>
  rest(tok, `usage_days${upsert ? '?on_conflict=user_id,day' : ''}`, { method: 'POST', headers: upsert ? { Prefer: 'return=representation,resolution=merge-duplicates' } : {}, body: JSON.stringify(body) });

try {
  const A = await mkUser('a');
  const B = await mkUser('b');
  const M = await mkUser('m');
  const grant = await fetch(`${URL_}/rest/v1/platform_admins`, { method: 'POST', headers: admin, body: JSON.stringify({ user_id: M.id, note: 'automated test' }) });
  if (!grant.ok) throw new Error(`grant moderator ${grant.status}`);

  // ---------- Feedback ----------
  check('feedback needs a signed-in account', !(await send(null, { kind: 'bug', message: 'The planner screen did not open.' })).ok);
  let r = await send(A.token, { kind: 'bug', area: 'planner', message: 'automated test: the planner did not open', status: 'done', reply: 'forged reply', user_id: B.id, closed_at: new Date().toISOString() });
  const first = (await j(r))?.[0];
  check('a student sends a bug report; forged status, reply and owner are ignored', r.status === 201 && first?.status === 'open' && first.reply === null && first.closed_at === null && first.user_id === A.id, String(r.status));
  check('a message that is too short is refused', !(await send(A.token, { kind: 'idea', message: 'more' })).ok);
  check('an unknown kind or a bad area is refused', !(await send(A.token, { kind: 'praise', message: 'automated test: lovely app' })).ok && !(await send(A.token, { kind: 'idea', area: 'Has Spaces', message: 'automated test: bad area name' })).ok);
  check('the same message twice in a row is refused', await says(await send(A.token, { kind: 'bug', area: 'planner', message: 'automated test: the planner did not open' }), 'feedback_duplicate'));
  check('the student can read their own message', (await rows(A.token, 'feedback_reports?select=id,message')).some((x) => x.id === first?.id));
  check('another student cannot read it', (await rows(B.token, 'feedback_reports?select=id')).length === 0);
  r = await rest(A.token, `feedback_reports?id=eq.${first?.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'done', reply: 'self reply', message: 'automated test: edited afterwards' }) });
  const afterPatch = (await rows(A.token, `feedback_reports?id=eq.${first?.id}&select=status,reply,message`))[0];
  check('a sent message cannot be edited or closed by the student', afterPatch?.status === 'open' && afterPatch.reply === null && afterPatch.message === 'automated test: the planner did not open');

  r = await send(A.token, { kind: 'wrong_answer', area: 'tutor', message: 'automated test: the answer mixes up paging and segmentation', context: 'Q: What is paging?\n\nA: Paging splits memory into segments of different sizes.', provider: 'Groq' });
  const wrong = (await j(r))?.[0];
  check('a mistake report keeps the attached answer and the AI service', r.status === 201 && wrong?.context?.includes('Paging splits') && wrong.provider === 'Groq', String(r.status));
  check('an attached answer over 2,000 characters is refused', !(await send(A.token, { kind: 'wrong_answer', message: 'automated test: far too long a context', context: 'x'.repeat(2001) })).ok);

  r = await send(A.token, { kind: 'rating', rating: 4, message: '' });
  check('a rating from 1 to 5 is accepted without a message', r.status === 201 && (await j(r))?.[0]?.rating === 4, String(r.status));
  check('a second rating within a week is refused', await says(await send(A.token, { kind: 'rating', rating: 5 }), 'rating_recent'));
  check('a rating outside 1 to 5, or none, is refused', !(await send(B.token, { kind: 'rating', rating: 6 })).ok && !(await send(B.token, { kind: 'rating' })).ok);
  r = await send(B.token, { kind: 'bug', rating: 1, message: 'automated test: a bug with a rating attached' });
  check('a rating attached to another kind of message is dropped', r.status === 201 && (await j(r))?.[0]?.rating === null, String(r.status));

  check('students cannot list or close feedback', (await says(await rpc(A.token, 'admin_feedback'), 'not_moderator')) && (await says(await rpc(A.token, 'admin_close_feedback', { p_id: first?.id, p_reply: 'done by me' }), 'not_moderator')));
  const inbox = await j(await rpc(M.token, 'admin_feedback', { p_status: 'open' }));
  const mine = Array.isArray(inbox) ? inbox.filter((x) => typeof x.message === 'string' && x.message.startsWith('automated test:')) : [];
  check('the moderator sees the messages with no account id or email', mine.length === 3 && mine.every((x) => !('user_id' in x)) && !JSON.stringify(mine).includes('@') && !JSON.stringify(mine).includes(A.id));
  check('ratings are not listed as messages to answer', Array.isArray(inbox) && inbox.every((x) => x.kind !== 'rating'));
  check('the moderator cannot read the table directly', (await rows(M.token, 'feedback_reports?select=id')).length === 0);
  let alerts = await j(await rpc(M.token, 'moderator_alerts'));
  check('the waiting count includes feedback, for moderators only', typeof alerts?.open_feedback === 'number' && alerts.open_feedback >= 3 && (await j(await rpc(A.token, 'moderator_alerts'))) === null, JSON.stringify(alerts));
  check('a reply over 500 characters is refused', await says(await rpc(M.token, 'admin_close_feedback', { p_id: first?.id, p_reply: 'r'.repeat(501) }), 'feedback_reply_too_long'));
  r = await rpc(M.token, 'admin_close_feedback', { p_id: first?.id, p_reply: 'automated test: fixed in the next version, thank you' });
  const closed = (await rows(A.token, `feedback_reports?id=eq.${first?.id}&select=status,reply,closed_at`))[0];
  check('closing with a reply shows the student the reply', r.ok && closed?.status === 'done' && closed.reply.includes('fixed in the next version') && !!closed.closed_at, String(r.status));
  check('a closed message cannot be closed again', await says(await rpc(M.token, 'admin_close_feedback', { p_id: first?.id }), 'feedback_not_found'));
  r = await rpc(M.token, 'admin_close_feedback', { p_id: wrong?.id });
  check('a message can be closed without a reply', r.ok && (await rows(A.token, `feedback_reports?id=eq.${wrong?.id}&select=status,reply`))[0]?.reply === null, String(r.status));
  const done = await j(await rpc(M.token, 'admin_feedback', { p_status: 'done' }));
  check('closed messages are listed separately', Array.isArray(done) && done.some((x) => x.id === first?.id) && !done.some((x) => x.status === 'open'));
  r = await rest(A.token, `feedback_reports?id=eq.${wrong?.id}`, { method: 'DELETE' });
  check('a student can delete their own message', r.ok && (await rows(A.token, `feedback_reports?id=eq.${wrong?.id}&select=id`)).length === 0, String(r.status));
  check('a student cannot delete someone else\'s message', (await j(await rest(B.token, `feedback_reports?id=eq.${first?.id}`, { method: 'DELETE' }))).length === 0 && (await rows(A.token, `feedback_reports?id=eq.${first?.id}&select=id`)).length === 1);
  let sent = 0;
  let limited = false;
  for (let i = 0; i < 12 && !limited; i++) {
    const x = await send(B.token, { kind: 'idea', message: `automated test: idea number ${i} for the limit check` });
    if (x.ok) sent++;
    else limited = await says(x, 'feedback_daily_limit');
  }
  check('the daily limit of 10 messages holds', limited && sent === 9, `sent ${sent}`);

  // ---------- Opt-in usage numbers ----------
  check('usage numbers need a signed-in account', !(await usage(null, { day: today, activities: 1 })).ok);
  r = await usage(A.token, { day: today, activities: 2, minutes: 15, kinds: ['quiz', 'tutor'], errors: 0, platform: 'web' });
  check('a student writes today\'s row', r.ok && (await j(r))?.[0]?.activities === 2, String(r.status));
  r = await usage(A.token, { day: today, activities: 3, minutes: 25, kinds: ['quiz', 'tutor', 'review'], errors: 1, platform: 'web' });
  const mineUsage = await rows(A.token, 'usage_days?select=day,activities,minutes,kinds,errors');
  check('writing again updates the same row, not a second one', r.ok && mineUsage.length === 1 && mineUsage[0].activities === 3 && mineUsage[0].kinds.length === 3 && mineUsage[0].errors === 1, String(r.status));
  check('another student cannot read it', (await rows(B.token, 'usage_days?select=day')).length === 0);
  check('a row for another student cannot be written', !(await usage(A.token, { user_id: B.id, day: today, activities: 1 })).ok && (await rows(B.token, 'usage_days?select=day')).length === 0);
  check('an old or future day is refused', (await says(await usage(A.token, { day: '2026-01-01', activities: 1 }), 'usage_bad_day')) && (await says(await usage(A.token, { day: '2031-01-01', activities: 1 }), 'usage_bad_day')));
  check('an unknown kind of activity is refused', await says(await usage(A.token, { day: today, activities: 1, kinds: ['quiz', 'browsing-history'] }), 'usage_bad_kind'));
  check('impossible numbers are refused', !(await usage(A.token, { day: today, activities: 9999 })).ok && !(await usage(A.token, { day: today, minutes: 2000 })).ok && !(await usage(A.token, { day: today, activities: -1 })).ok);
  check('the moderator cannot read the table directly', (await rows(M.token, 'usage_days?select=day')).length === 0);
  check('students cannot see the totals', await says(await rpc(A.token, 'admin_metrics'), 'not_moderator'));
  let m = await j(await rpc(M.token, 'admin_metrics'));
  const before = m?.measured_students ?? -1;
  check('the totals count students who share', before >= 1 && m.minimum === 5 && typeof m.accounts === 'number' && m.ratings >= 1 && Number(m.rating_average) >= 1 && Number(m.rating_average) <= 5, JSON.stringify({ measured: before, ratings: m?.ratings }));
  if (before < 5) check('with fewer than five students sharing, only the count is returned', m.too_few === true && !('retention' in m) && !('last_14_days' in m) && !('active_today' in m));
  // Enough throwaway students to pass the minimum, each sharing today.
  const extra = [];
  for (let i = 0; i < 5; i++) extra.push(await mkUser(`x${i}`));
  for (const [i, u] of extra.entries()) await usage(u.token, { day: today, activities: i % 2, minutes: 5 * i, kinds: i % 2 ? ['review'] : [], platform: i % 2 ? 'android' : 'web' });
  m = await j(await rpc(M.token, 'admin_metrics'));
  const series = m?.last_14_days;
  check('with five or more, totals are returned and never rows', m.too_few === false && m.measured_students === before + 5 && m.active_today >= 6 && m.active_7_days >= m.active_today && m.active_30_days >= m.active_7_days && !JSON.stringify(m).includes(A.id), JSON.stringify({ measured: m?.measured_students, today: m?.active_today }));
  check('the last 14 days are listed day by day, ending today', Array.isArray(series) && series.length === 14 && series[13].day === today && series[13].students >= 6 && series[13].activities >= 3 + 2 && series.every((d, i) => i === 0 || d.day > series[i - 1].day));
  check('retention is reported for day 1, day 7 and day 30 with how many students it rests on', ['d1', 'd7', 'd30'].every((k) => m.retention?.[k] && m.retention[k].came_back <= m.retention[k].eligible && m.retention[k].came_back <= m.retention[k].came_back_later));
  check('first-day activity never exceeds the students counted', m.first_day_activity <= m.first_day_students && m.error_days <= m.student_days);
  r = await rest(A.token, `usage_days?user_id=eq.${A.id}`, { method: 'DELETE' });
  check('switching off deletes everything the student shared', r.ok && (await rows(A.token, 'usage_days?select=day')).length === 0, String(r.status));
  m = await j(await rpc(M.token, 'admin_metrics'));
  check('and the totals drop at once', m.measured_students === before + 4);

  // ---------- New sync collections ----------
  const sync = (tok, collection, id) => rest(tok, 'sync_records', { method: 'POST', body: JSON.stringify({ collection, id, payload: { id, version: 1 }, version: 1 }) });
  check('syllabus and timetable records sync', (await sync(A.token, 'syllabi', `t-${tag}`)).status === 201 && (await sync(A.token, 'timetable', `t-${tag}`)).status === 201);
  check('an unknown collection is still refused', !(await sync(A.token, 'feedback', `t-${tag}`)).ok);
  check('another student cannot read them', (await rows(B.token, `sync_records?collection=in.(syllabi,timetable)&select=id`)).length === 0);

  // ---------- AI request outcomes (written by the API server) ----------
  const aiId = `test-ai-${tag}`;
  const logArgs = (status, id = aiId) => ({ p_request_id: id, p_route: '/api/test', p_provider: 'test', p_model: 'test-model', p_status: status, p_latency_ms: 1234, p_input_tokens: 10, p_output_tokens: 20 });
  const svc = (fn, args) => fetch(`${URL_}/rest/v1/rpc/${fn}`, { method: 'POST', headers: admin, body: JSON.stringify(args) });
  check('students cannot write AI request outcomes', !(await rpc(A.token, 'log_ai_request', logArgs('ok'))).ok);
  check('students cannot read them', (await rows(A.token, 'ai_request_logs?select=id')).length === 0);
  const aiBefore = (await j(await rpc(M.token, 'admin_metrics')))?.ai;
  check('the server writes an outcome with the secret key', (await svc('log_ai_request', logArgs('busy'))).ok);
  r = await svc('log_ai_request', logArgs('ok'));
  const aiRows = await j(await fetch(`${URL_}/rest/v1/ai_request_logs?request_id=eq.${aiId}&select=status,latency_ms,input_tokens,output_tokens`, { headers: admin }));
  check('a retried request keeps only its latest outcome', r.ok && Array.isArray(aiRows) && aiRows.length === 1 && aiRows[0].status === 'ok' && aiRows[0].latency_ms === 1234, JSON.stringify(aiRows));
  check('an unknown outcome or a bad request id is refused', !(await svc('log_ai_request', logArgs('great', `${aiId}-2`))).ok && !(await svc('log_ai_request', logArgs('ok', 'short'))).ok);
  const aiAfter = (await j(await rpc(M.token, 'admin_metrics')))?.ai;
  check('the team sees AI outcome counts, with no text and no account', aiAfter && aiAfter.requests === (aiBefore?.requests ?? 0) + 1 && aiAfter.ok === (aiBefore?.ok ?? 0) + 1 && aiAfter.median_ms !== null && !JSON.stringify(aiAfter).includes(A.id), JSON.stringify(aiAfter));
} catch (e) {
  check(`unexpected error: ${e.message}`, false);
} finally {
  await fetch(`${URL_}/rest/v1/ai_request_logs?request_id=like.test-ai-${tag}*`, { method: 'DELETE', headers: admin });
  let deleted = 0;
  for (const id of users) {
    const d = await fetch(`${URL_}/auth/v1/admin/users/${id}`, { method: 'DELETE', headers: admin });
    if (d.ok) deleted++;
  }
  console.log(`test users deleted: ${deleted}/${users.length}`);
  const list = users.join(',');
  const left = await Promise.all([
    j(await fetch(`${URL_}/rest/v1/feedback_reports?user_id=in.(${list})&select=id`, { headers: admin })),
    j(await fetch(`${URL_}/rest/v1/usage_days?user_id=in.(${list})&select=day`, { headers: admin })),
    j(await fetch(`${URL_}/rest/v1/platform_admins?user_id=in.(${list})&select=user_id`, { headers: admin })),
    j(await fetch(`${URL_}/rest/v1/ai_request_logs?request_id=like.test-ai-${tag}*&select=id`, { headers: admin })),
  ]);
  check('feedback, usage rows, the test moderator and the test AI outcomes are gone', left.every((x) => Array.isArray(x) && x.length === 0));
}
const failed = results.filter((x) => !x).length;
console.log(failed ? `FAILED ${failed}/${results.length}` : `ALL PASSED ${results.length}/${results.length}`);
process.exit(failed ? 1 : 0);
