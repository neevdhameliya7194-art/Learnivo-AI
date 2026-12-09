// Live checks of group discussion and Learnivo moderator tools against the real Supabase project.
// Creates four throwaway confirmed users (*@example.test), makes one of them a moderator with the
// service key, and always deletes them all (which also deletes their groups, posts and the
// moderator row). Uses no AI. Prints no keys or tokens.
// Usage: node scripts/test-moderation-live.mjs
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
  const email = `learnivo-mod-${n}-${tag}@example.test`;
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
const post = (tok, group, body, parent = null, extra = {}) => rest(tok, 'group_posts', { method: 'POST', body: JSON.stringify({ group_id: group, body, parent_id: parent, ...extra }) });
const says = async (r, code) => !r.ok && JSON.stringify(await j(r)).includes(code);

try {
  const A = await mkUser('a'); // group owner
  const B = await mkUser('b'); // member
  const C = await mkUser('c'); // outsider
  const M = await mkUser('m'); // moderator
  check('four test accounts signed in', !!(A.token && B.token && C.token && M.token));

  const g = await j(await rpc(A.token, 'create_study_group', { p_name: 'DBMS revision', p_description: '', p_display_name: 'Asha' }));
  await rpc(B.token, 'join_study_group', { p_code: g.invite_code, p_display_name: 'Bala' });

  // ---------- Discussion ----------
  let r = await post(A.token, g.id, '  Which normal form removes transitive dependencies?  ', null, { created_at: '2099-01-01T00:00:00Z' });
  const p1 = (await j(r))[0];
  check('the owner posts; text is trimmed and the server sets the time', r.status === 201 && p1?.body === 'Which normal form removes transitive dependencies?' && new Date(p1.created_at).getFullYear() < 2099, String(r.status));
  r = await post(B.token, g.id, '3NF', p1.id);
  const reply = (await j(r))[0];
  check('a member replies', r.status === 201 && reply?.parent_id === p1.id, String(r.status));
  check('both members read the conversation', (await rows(A.token, `group_posts?group_id=eq.${g.id}`)).length === 2 && (await rows(B.token, `group_posts?group_id=eq.${g.id}`)).length === 2);
  check('an outsider reads nothing', (await rows(C.token, `group_posts?group_id=eq.${g.id}`)).length === 0);
  r = await post(C.token, g.id, 'spam from outside');
  check('an outsider cannot post', r.status === 403 || r.status === 401, String(r.status));
  r = await post(B.token, g.id, 'pretending', null, { author_id: A.id });
  check('a member cannot post as someone else', r.status === 403 || r.status === 401, String(r.status));
  r = await post(B.token, g.id, 'reply to a reply', reply.id);
  check('replies go one level deep only', await says(r, 'bad_parent'), String(r.status));
  const g2 = await j(await rpc(B.token, 'create_study_group', { p_name: 'B only', p_description: '', p_display_name: 'Bala' }));
  const own = (await j(await post(B.token, g2.id, 'a note to self')))[0];
  r = await post(B.token, g2.id, 'cross-group reply', p1.id);
  check('a reply cannot point at a message in another group', await says(r, 'bad_parent'), String(r.status));
  r = await post(B.token, g.id, '3NF', p1.id);
  check('the same message twice in ten minutes is refused', await says(r, 'duplicate_post'), String(r.status));
  r = await post(B.token, g.id, '   ');
  check('an empty message is refused', !r.ok, String(r.status));
  r = await post(B.token, g.id, 'x'.repeat(2001));
  check('a message over 2,000 characters is refused', !r.ok, String(r.status));
  r = await rest(B.token, `group_posts?id=eq.${reply.id}`, { method: 'PATCH', body: JSON.stringify({ body: 'edited' }) });
  check('messages cannot be edited after sending', (await j(r)).length === 0 && (await rows(A.token, `group_posts?id=eq.${reply.id}`))[0]?.body === '3NF');
  r = await rest(B.token, `group_posts?id=eq.${p1.id}`, { method: 'DELETE' });
  check("a member cannot remove someone else's message", (await j(r)).length === 0);
  let fast = false;
  for (let i = 0; i < 8 && !fast; i++) fast = await says(await post(B.token, g.id, `burst ${i}`), 'posting_too_fast');
  check('more than six messages a minute is refused', fast);

  // ---------- Reports ----------
  r = await rest(B.token, 'group_reports', { method: 'POST', body: JSON.stringify({ group_id: g.id, post_id: p1.id, reason: 'testing the report flow', excerpt: 'forged text', reported_user: C.id, status: 'resolved' }) });
  const rep = (await j(r))[0];
  check('a member reports a message; the server records the real text and author', r.status === 201 && rep?.excerpt === 'Which normal form removes transitive dependencies?' && rep?.reported_user === A.id && rep?.status === 'open', String(r.status));
  r = await rest(C.token, 'group_reports', { method: 'POST', body: JSON.stringify({ group_id: g.id, post_id: p1.id, reason: 'outsider' }) });
  check('an outsider cannot report into the group', r.status === 403 || r.status === 401, String(r.status));
  r = await rest(B.token, 'group_reports', { method: 'POST', body: JSON.stringify({ group_id: g.id, post_id: own.id, reason: 'wrong group' }) });
  check('a report cannot point at a message from another group', r.status === 403 || r.status === 401, String(r.status));

  // ---------- Moderator role ----------
  check('nobody is a moderator by default', (await j(await rpc(M.token, 'is_platform_admin'))) === false);
  r = await rpc(M.token, 'admin_reports', { p_status: 'open' });
  check('without the role, the report queue is refused', await says(r, 'not_moderator'), String(r.status));
  r = await rpc(B.token, 'admin_suspend_user', { p_user: A.id, p_days: 7, p_reason: 'abuse of tools' });
  check('without the role, nobody can be suspended', await says(r, 'not_moderator'), String(r.status));
  r = await rest(M.token, 'platform_admins', { method: 'POST', body: JSON.stringify({ user_id: M.id }) });
  check('nobody can make themselves a moderator through the API', r.status === 403 || r.status === 401, String(r.status));
  check('the moderator list cannot be read through the API', (await rows(M.token, 'platform_admins')).length === 0 && (await rows(A.token, 'moderation_actions')).length === 0);
  r = await fetch(`${URL_}/rest/v1/platform_admins`, { method: 'POST', headers: admin, body: JSON.stringify({ user_id: M.id, note: 'automated test' }) });
  check('the service key adds a moderator', r.ok, String(r.status));
  check('the moderator role is now recognised', (await j(await rpc(M.token, 'is_platform_admin'))) === true);

  // ---------- Moderator tools ----------
  const queue = await j(await rpc(M.token, 'admin_reports', { p_status: 'open' }));
  const mine = Array.isArray(queue) ? queue.find((x) => x.id === rep.id) : null;
  check('the moderator sees the report with names, never emails', !!mine && mine.kind === 'post' && mine.reported_name === 'Asha' && mine.reporter_name === 'Bala' && mine.group_name === 'DBMS revision' && !JSON.stringify(queue).includes('@example.test'));
  check('the moderator still cannot read the group itself', (await rows(M.token, `group_posts?group_id=eq.${g.id}`)).length === 0 && (await rows(M.token, `study_groups?id=eq.${g.id}`)).length === 0);
  const ov = await j(await rpc(M.token, 'admin_overview'));
  check('the overview counts open reports', typeof ov?.open_reports === 'number' && ov.open_reports >= 1 && typeof ov.groups === 'number');
  r = await rpc(M.token, 'admin_remove_content', { p_report: rep.id, p_reason: 'x' });
  check('an action without a real reason is refused', !r.ok, String(r.status));
  r = await rpc(M.token, 'admin_remove_content', { p_report: rep.id, p_reason: 'automated test: removing reported message' });
  const after = (await rows(A.token, `group_reports?id=eq.${rep.id}`))[0];
  check('the moderator removes the reported message (with its reply) and the report closes', r.ok && (await rows(A.token, `group_posts?id=in.(${p1.id},${reply.id})`)).length === 0 && after?.status === 'resolved' && after?.resolved_by === 'moderator' && after?.excerpt.startsWith('Which normal form'), String(r.status));

  r = await rpc(M.token, 'admin_suspend_user', { p_user: M.id, p_days: 7, p_reason: 'testing self-suspension' });
  check('a moderator account cannot be suspended', await says(r, 'cannot_suspend_moderator'), String(r.status));
  r = await rpc(M.token, 'admin_suspend_user', { p_user: B.id, p_days: 7, p_reason: 'automated test: suspension' });
  check('the moderator suspends B for 7 days', r.ok, String(r.status));
  const sus = await rows(B.token, 'user_suspensions');
  check('B can see their own suspension and its reason; others cannot', sus.length === 1 && sus[0].reason === 'automated test: suspension' && (await rows(A.token, 'user_suspensions')).length === 0);
  await new Promise((res) => setTimeout(res, 61_000)); // let the per-minute posting limit clear, so the refusals below are about the suspension
  check('a suspended account cannot post', await says(await post(B.token, g.id, 'while suspended'), 'account_suspended'));
  r = await rest(B.token, 'group_items', { method: 'POST', body: JSON.stringify({ group_id: g.id, kind: 'note', title: 'while suspended', payload: { body: 'x' } }) });
  check('a suspended account cannot share', await says(r, 'account_suspended'), String(r.status));
  r = await rpc(B.token, 'create_study_group', { p_name: 'New group', p_description: '', p_display_name: 'Bala' });
  check('a suspended account cannot create a group', await says(r, 'account_suspended'), String(r.status));
  check('a suspended account can still read its groups', (await rows(B.token, `study_groups?id=eq.${g.id}`)).length === 1);
  const listed = await j(await rpc(M.token, 'admin_suspended'));
  check('the suspension is listed for moderators', Array.isArray(listed) && listed.some((x) => x.user_id === B.id && x.name === 'Bala'));
  // Appeals: one per suspension, read only by their author, decided by a moderator.
  const longEnough = 'I was quoting a line from the textbook, not insulting anyone in the group.';
  check('an account that is not suspended cannot appeal', await says(await rpc(A.token, 'submit_appeal', { p_message: longEnough }), 'not_suspended'));
  check('a very short appeal is refused', await says(await rpc(B.token, 'submit_appeal', { p_message: 'unfair' }), 'appeal_bad_message'));
  check('an appeal cannot be inserted directly', !(await rest(B.token, 'suspension_appeals', { method: 'POST', body: JSON.stringify({ user_id: B.id, suspension_created_at: new Date().toISOString(), suspension_reason: 'x', message: longEnough, status: 'accepted' }) })).ok);
  let alerts = await j(await rpc(M.token, 'moderator_alerts'));
  const appealsBefore = alerts?.open_appeals ?? -1;
  r = await rpc(B.token, 'submit_appeal', { p_message: longEnough });
  check('a suspended student sends an appeal', r.ok, String(r.status));
  check('a second appeal about the same suspension is refused', await says(await rpc(B.token, 'submit_appeal', { p_message: longEnough + ' Again.' }), 'appeal_exists'));
  const myAppeals = await rows(B.token, 'suspension_appeals?select=id,status,message,reply');
  check('the student can read their own appeal', myAppeals.length === 1 && myAppeals[0].status === 'open' && myAppeals[0].message === longEnough);
  check('nobody else can read it', (await rows(A.token, 'suspension_appeals?select=id')).length === 0 && (await rows(M.token, 'suspension_appeals?select=id')).length === 0);
  check('the student cannot change their appeal or mark it accepted', (await j(await rest(B.token, `suspension_appeals?id=eq.${myAppeals[0]?.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'accepted' }) }))).length === 0 && (await rows(B.token, 'suspension_appeals?select=status'))[0]?.status === 'open');
  alerts = await j(await rpc(M.token, 'moderator_alerts'));
  check('the moderator is told an appeal is waiting', alerts && alerts.open_appeals === appealsBefore + 1 && typeof alerts.open_reports === 'number' && !!alerts.oldest_waiting, JSON.stringify(alerts));
  check('students are told nothing by the alert function', (await j(await rpc(A.token, 'moderator_alerts'))) === null);
  check('the alert function needs a signed-in account', !(await rpc(null, 'moderator_alerts')).ok);
  check('students cannot list or decide appeals', (await says(await rpc(B.token, 'admin_appeals'), 'not_moderator')) && (await says(await rpc(B.token, 'admin_decide_appeal', { p_appeal: myAppeals[0]?.id, p_accept: true, p_reply: 'let me back in' }), 'not_moderator')));
  const waitingAppeals = await j(await rpc(M.token, 'admin_appeals', { p_status: 'open' }));
  const ap = Array.isArray(waitingAppeals) ? waitingAppeals.find((x) => x.user_id === B.id) : null;
  check('the moderator sees the appeal with the reason for the suspension and no email', !!ap && ap.message === longEnough && ap.name === 'Bala' && ap.still_suspended === true && ap.suspended_by_me === true && ap.suspension_reason.length >= 3 && !JSON.stringify(ap).includes('@'));
  check('a decision needs a written reply', await says(await rpc(M.token, 'admin_decide_appeal', { p_appeal: ap?.id, p_accept: false, p_reply: ' ' }), 'appeal_bad_reply'));
  r = await rpc(M.token, 'admin_decide_appeal', { p_appeal: ap?.id, p_accept: false, p_reply: 'automated test: the message was reported by two members' });
  const declined = (await rows(B.token, 'suspension_appeals?select=status,reply'))[0];
  check('declining keeps the suspension and shows the student the reply', r.ok && declined?.status === 'declined' && declined.reply.includes('two members') && (await says(await post(B.token, g.id, 'still suspended?'), 'account_suspended')), String(r.status));
  check('a decided appeal cannot be decided again', await says(await rpc(M.token, 'admin_decide_appeal', { p_appeal: ap?.id, p_accept: true, p_reply: 'automated test: changed my mind' }), 'appeal_decided'));
  // A fresh suspension allows a fresh appeal; accepting it lifts that suspension.
  await rpc(M.token, 'admin_suspend_user', { p_user: B.id, p_days: 3, p_reason: 'automated test: second suspension' });
  r = await rpc(B.token, 'submit_appeal', { p_message: longEnough + ' Second time.' });
  const second = (await j(await rpc(M.token, 'admin_appeals', { p_status: 'open' }))).find((x) => x.user_id === B.id);
  check('a new suspension can be appealed once more', r.ok && !!second, String(r.status));
  r = await rpc(M.token, 'admin_decide_appeal', { p_appeal: second?.id, p_accept: true, p_reply: 'automated test: accepted on review' });
  check('accepting lifts the suspension', r.ok && (await rows(B.token, 'user_suspensions?select=user_id')).length === 0 && (await post(B.token, g.id, 'after the appeal')).status === 201, String(r.status));
  const decidedList = await j(await rpc(M.token, 'admin_appeals', { p_status: 'decided' }));
  check('decided appeals are listed with their outcome', Array.isArray(decidedList) && decidedList.filter((x) => x.user_id === B.id).map((x) => x.status).sort().join() === 'accepted,declined');
  await rpc(M.token, 'admin_suspend_user', { p_user: B.id, p_days: 7, p_reason: 'automated test: third, for the lift check' });
  r = await rpc(M.token, 'admin_lift_suspension', { p_user: B.id, p_reason: 'automated test: lifting' });
  check('lifting the suspension lets B post again', r.ok && (await post(B.token, g.id, 'back again')).status === 201, String(r.status));

  r = await rpc(M.token, 'admin_freeze_group', { p_group: g.id, p_freeze: true, p_reason: 'automated test: freeze' });
  const frozen = (await rows(A.token, `study_groups?id=eq.${g.id}`))[0];
  check('the moderator freezes the group; members can see why', r.ok && !!frozen?.suspended_at && frozen.suspended_reason === 'automated test: freeze', String(r.status));
  check('nothing can be posted in a frozen group', await says(await post(A.token, g.id, 'while frozen'), 'group_frozen'));
  r = await rpc(C.token, 'join_study_group', { p_code: g.invite_code, p_display_name: 'Chitra' });
  check('nobody can join a frozen group', await says(r, 'group_frozen'), String(r.status));
  check('a frozen group can still be read', (await rows(B.token, `group_posts?group_id=eq.${g.id}`)).length >= 1);
  r = await rpc(M.token, 'admin_freeze_group', { p_group: g.id, p_freeze: false, p_reason: 'automated test: unfreeze' });
  check('unfreezing lets the owner post again', r.ok && (await post(A.token, g.id, 'after the freeze')).status === 201, String(r.status));

  const log = await j(await rpc(M.token, 'admin_actions'));
  const kinds = Array.isArray(log) ? log.filter((x) => x.by_me).map((x) => x.action) : [];
  check('every moderator action is in the record with its reason', ['remove_content', 'suspend_user', 'lift_suspension', 'freeze_group', 'unfreeze_group', 'accept_appeal', 'decline_appeal'].every((k) => kinds.includes(k)) && log.every((x) => x.reason.length >= 3));
  r = await rpc(A.token, 'admin_actions');
  check('the record cannot be read without the role', await says(r, 'not_moderator'), String(r.status));
} catch (e) {
  check(`unexpected error: ${e.message}`, false);
} finally {
  // Test entries must not stay in the real moderation record.
  await fetch(`${URL_}/rest/v1/moderation_actions?reason=like.automated%20test*`, { method: 'DELETE', headers: admin });
  let deleted = 0;
  for (const id of users) {
    const d = await fetch(`${URL_}/auth/v1/admin/users/${id}`, { method: 'DELETE', headers: admin });
    if (d.ok) deleted++;
  }
  console.log(`test users deleted: ${deleted}/${users.length}`);
  const gone = await fetch(`${URL_}/rest/v1/platform_admins?user_id=in.(${users.join(',')})&select=user_id`, { headers: admin });
  const still = await j(gone);
  check('the test moderator row is gone with its account', Array.isArray(still) && still.length === 0);
}
const failed = results.filter((x) => !x).length;
console.log(failed ? `FAILED ${failed}/${results.length}` : `ALL PASSED ${results.length}/${results.length}`);
process.exit(failed ? 1 : 0);
