// Live checks of private study groups against the real Supabase project: who can see, share,
// report, moderate and join. Creates three throwaway confirmed users (*@example.test) and always
// deletes them (which also deletes their groups). Uses no AI. Prints no keys or tokens.
// Usage: node scripts/test-groups-live.mjs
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
  const email = `learnivo-groups-${n}-${tag}@example.test`;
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
const rpc = (tok, fn, args) => rest(tok, `rpc/${fn}`, { method: 'POST', body: JSON.stringify(args) });
const rows = async (tok, path) => {
  const r = await j(await rest(tok, path));
  return Array.isArray(r) ? r : [];
};

try {
  const A = await mkUser('a');
  const B = await mkUser('b');
  const C = await mkUser('c');
  check('three test students signed in', !!(A.token && B.token && C.token));

  // Create
  let r = await rpc(A.token, 'create_study_group', { p_name: 'OS revision', p_description: 'Sem 5', p_display_name: 'Asha' });
  const g = await j(r);
  check('A creates a private group with an 8-character invite code', r.ok && /^[A-HJ-NP-Z2-9]{8}$/.test(g.invite_code ?? ''), String(r.status));
  r = await rest(null, 'rpc/create_study_group', { method: 'POST', body: JSON.stringify({ p_name: 'x', p_description: '', p_display_name: 'x' }) });
  check('without signing in, no group can be created', r.status === 401 || r.status === 403, String(r.status));

  // Outsiders
  check('B (not a member) cannot see the group', (await rows(B.token, `study_groups?id=eq.${g.id}`)).length === 0);
  r = await rest(B.token, 'group_items', { method: 'POST', body: JSON.stringify({ group_id: g.id, kind: 'note', title: 'spam', payload: { body: 'x' } }) });
  check('B cannot post into a group they have not joined', r.status === 403 || r.status === 401, String(r.status));
  r = await rest(B.token, 'group_members', { method: 'POST', body: JSON.stringify({ group_id: g.id, user_id: B.id, display_name: 'B', role: 'owner' }) });
  check('B cannot add themselves as a member (or owner) directly', r.status === 403 || r.status === 401, String(r.status));

  // Join
  r = await rpc(B.token, 'join_study_group', { p_code: 'ZZZZZZZZ', p_display_name: 'Bala' });
  check('a wrong invite code joins nothing', r.ok && (await j(r)) === null, String(r.status));
  r = await rpc(B.token, 'join_study_group', { p_code: ` ${g.invite_code.toLowerCase()} `, p_display_name: 'Bala' });
  check('B joins with the code (spaces and lower case are fine)', r.ok && (await j(r)) === g.id, String(r.status));
  const members = await rows(B.token, `group_members?group_id=eq.${g.id}&select=*`);
  check('members see each other by display name only, with roles', members.length === 2 && members.some((m) => m.display_name === 'Asha' && m.role === 'owner') && !JSON.stringify(members).includes('@'));

  // Sharing
  r = await rest(B.token, 'group_items', { method: 'POST', body: JSON.stringify({ group_id: g.id, kind: 'note', title: 'Deadlock summary', payload: { body: 'Four conditions…' } }) });
  const itemB = (await j(r))[0];
  check('B shares a note with the group', r.status === 201 && itemB?.author_id === B.id, String(r.status));
  check('A (owner) sees it', (await rows(A.token, `group_items?group_id=eq.${g.id}`)).some((i) => i.id === itemB.id));
  check('C (outsider) does not', (await rows(C.token, `group_items?id=eq.${itemB.id}`)).length === 0);
  r = await rest(B.token, 'group_items', { method: 'POST', body: JSON.stringify({ group_id: g.id, kind: 'note', title: 'Pinned?', payload: { body: 'x' }, created_at: '2099-01-01T00:00:00Z' }) });
  const pinned = (await j(r))[0];
  check('a shared item cannot be pinned to the top with a future date', r.status === 201 && new Date(pinned?.created_at).getFullYear() < 2099, pinned?.created_at);
  await rest(B.token, `group_items?id=eq.${pinned?.id}`, { method: 'DELETE' });
  r = await rest(B.token, 'group_items', { method: 'POST', body: JSON.stringify({ group_id: g.id, author_id: A.id, kind: 'note', title: 'fake', payload: {} }) });
  check('B cannot post pretending to be A', r.status === 403 || r.status === 401, String(r.status));
  r = await rest(A.token, `group_items?id=eq.${itemB.id}`, { method: 'PATCH', body: JSON.stringify({ title: 'changed by A' }) });
  check("the owner cannot rewrite B's note", (await j(r)).length === 0, String(r.status));
  r = await rest(A.token, 'group_items', { method: 'POST', body: JSON.stringify({ group_id: g.id, kind: 'quiz', title: 'Paging quiz', payload: { questions: [] } }) });
  const itemA = (await j(r))[0];
  r = await rest(B.token, `group_items?id=eq.${itemA.id}`, { method: 'DELETE' });
  check("B cannot delete A's item", (await j(r)).length === 0 && (await rows(A.token, `group_items?id=eq.${itemA.id}`)).length === 1);

  // Reports
  r = await rest(B.token, 'group_reports', { method: 'POST', body: JSON.stringify({ group_id: g.id, item_id: itemA.id, reason: 'Wrong answers in Q3' }) });
  const rep = (await j(r))[0];
  check('B reports an item', r.status === 201, String(r.status));
  r = await rest(C.token, 'group_reports', { method: 'POST', body: JSON.stringify({ group_id: g.id, item_id: itemA.id, reason: 'outsider report' }) });
  check('C (outsider) cannot report into the group', r.status === 403 || r.status === 401, String(r.status));
  const ownerView = await j(await rpc(A.token, 'owner_group_reports', { p_group: g.id }));
  check('the owner sees the report, but not who filed it', Array.isArray(ownerView) && ownerView.length === 1 && ownerView[0].reason === 'Wrong answers in Q3' && !('reporter_id' in ownerView[0]) && ownerView[0].about_me === true);
  check('the owner cannot read report rows directly', (await rows(A.token, `group_reports?group_id=eq.${g.id}`)).length === 0);
  check('the reporter sees their own report; outsiders see nothing', (await rows(B.token, 'group_reports')).length === 1 && (await rows(C.token, 'group_reports')).length === 0);
  r = await rpc(B.token, 'resolve_group_report', { p_report: rep.id });
  check('a member cannot resolve reports', !r.ok, String(r.status));
  r = await rpc(A.token, 'resolve_group_report', { p_report: rep.id });
  check('the owner cannot close a report about their own item', !r.ok && JSON.stringify(await j(r)).includes('cannot_resolve_own_report'), String(r.status));
  r = await rest(A.token, `study_groups?id=eq.${g.id}`, { method: 'DELETE' });
  check('the owner cannot delete the group while a report is open', (await j(r)).length === 0);
  r = await rest(A.token, 'group_reports', { method: 'POST', body: JSON.stringify({ group_id: g.id, item_id: itemB.id, reason: 'Missing the fourth condition' }) });
  const repB = (await j(r))[0];
  r = await rpc(A.token, 'resolve_group_report', { p_report: repB?.id });
  check("the owner closes a report about a member's item", r.ok && (await rows(A.token, `group_reports?id=eq.${repB?.id}`))[0]?.status === 'resolved', String(r.status));
  r = await rest(A.token, `group_items?id=eq.${itemA.id}`, { method: 'DELETE' });
  const keptReport = (await rows(B.token, `group_reports?id=eq.${rep.id}`))[0];
  check('removing a reported item keeps the report as a record', (await j(r)).length === 1 && keptReport?.item_id === null && keptReport?.reason === 'Wrong answers in Q3');

  // Moderators close reports about the owner (the service key stands in for a moderator here).
  r = await fetch(`${URL_}/rest/v1/group_reports?id=eq.${rep.id}`, { method: 'PATCH', headers: { ...admin, Prefer: 'return=representation' }, body: JSON.stringify({ status: 'resolved', resolved_by: 'moderator', resolved_at: new Date().toISOString() }) });
  check('a moderator closes the report about the owner', r.ok && (await j(r)).length === 1, String(r.status));

  // Moderation
  r = await rest(A.token, `group_items?id=eq.${itemB.id}`, { method: 'DELETE' });
  check("the owner can remove B's shared note", (await j(r)).length === 1);
  r = await rest(B.token, `group_members?group_id=eq.${g.id}&user_id=eq.${A.id}`, { method: 'DELETE' });
  check('B cannot remove the owner', (await j(r)).length === 0);

  // Invite codes
  r = await rpc(B.token, 'regenerate_group_invite', { p_group: g.id });
  check('a member cannot change the invite code', !r.ok, String(r.status));
  r = await rpc(A.token, 'regenerate_group_invite', { p_group: g.id });
  const code2 = await j(r);
  check('the owner gets a new code', r.ok && /^[A-HJ-NP-Z2-9]{8}$/.test(code2) && code2 !== g.invite_code);
  check('the old code stops working', (await j(await rpc(C.token, 'join_study_group', { p_code: g.invite_code, p_display_name: 'Chitra' }))) === null);
  check('the new code works for C', (await j(await rpc(C.token, 'join_study_group', { p_code: code2, p_display_name: 'Chitra' }))) === g.id);
  r = await rest(A.token, `group_members?group_id=eq.${g.id}&user_id=eq.${C.id}`, { method: 'DELETE' });
  check('the owner removes C, and C loses access', (await j(r)).length === 1 && (await rows(C.token, `study_groups?id=eq.${g.id}`)).length === 0);
  r = await rpc(C.token, 'join_study_group', { p_code: code2, p_display_name: 'Chitra' });
  check('C cannot rejoin with the code after being removed', !r.ok && JSON.stringify(await j(r)).includes('removed_from_group'), String(r.status));
  const bans = await rows(A.token, `group_bans?group_id=eq.${g.id}`);
  check('the owner sees the removal under the name C used', bans.length === 1 && bans[0].user_id === C.id && bans[0].display_name === 'Chitra');
  r = await rest(C.token, `group_bans?group_id=eq.${g.id}`, { method: 'DELETE' });
  check('C can neither see nor lift their own removal', (await rows(C.token, 'group_bans')).length === 0 && (await j(r)).length === 0);
  r = await rest(B.token, 'group_bans', { method: 'POST', body: JSON.stringify({ group_id: g.id, user_id: A.id }) });
  check('members cannot record removals themselves', r.status === 403 || r.status === 401, String(r.status));
  r = await rest(A.token, `group_bans?group_id=eq.${g.id}&user_id=eq.${C.id}`, { method: 'DELETE' });
  check('the owner allows C back, and C can rejoin', (await j(r)).length === 1 && (await j(await rpc(C.token, 'join_study_group', { p_code: code2, p_display_name: 'Chitra' }))) === g.id);

  // Items cannot be moved into another group by editing
  const g2 = await j(await rpc(B.token, 'create_study_group', { p_name: 'B group', p_description: '', p_display_name: 'Bala' }));
  r = await rest(B.token, 'group_items', { method: 'POST', body: JSON.stringify({ group_id: g.id, kind: 'deck', title: 'Cards', payload: { cards: [] } }) });
  const itemB2 = (await j(r))[0];
  await rest(B.token, `group_items?id=eq.${itemB2.id}`, { method: 'PATCH', body: JSON.stringify({ group_id: g2.id, title: 'Cards v2' }) });
  const moved = (await rows(A.token, `group_items?id=eq.${itemB2.id}`))[0];
  check('editing cannot move an item to another group', moved?.group_id === g.id && moved?.title === 'Cards v2');

  // Blocking is private
  r = await rest(B.token, 'user_blocks', { method: 'POST', body: JSON.stringify({ blocked_id: A.id }) });
  check('B can block A', r.status === 201, String(r.status));
  check('A cannot see who blocked them', (await rows(A.token, 'user_blocks')).length === 0 && (await rows(B.token, 'user_blocks')).length === 1);

  // Leaving
  r = await rest(B.token, `group_members?group_id=eq.${g.id}&user_id=eq.${B.id}`, { method: 'DELETE' });
  check('B leaves and no longer sees the group', (await j(r)).length === 1 && (await rows(B.token, `study_groups?id=eq.${g.id}`)).length === 0);
  const bLeft = await fetch(`${URL_}/rest/v1/group_bans?user_id=eq.${B.id}&select=group_id`, { headers: admin });
  check('leaving by yourself is not recorded as a removal', (await j(bLeft)).length === 0);

  // Guessing codes is limited
  let locked = false;
  for (let i = 0; i < 21 && !locked; i++) {
    const rr = await rpc(C.token, 'join_study_group', { p_code: `QQQQQQ${String.fromCharCode(65 + (i % 20))}${i % 10 === 0 ? 'A' : 'B'}`, p_display_name: 'Chitra' });
    if (!rr.ok && JSON.stringify(await j(rr)).includes('too_many_attempts')) locked = true;
  }
  check('after 20 wrong codes in an hour, joining is paused', locked);

  // Deleting the group removes everything in it
  r = await rest(A.token, `study_groups?id=eq.${g.id}`, { method: 'DELETE' });
  check('the owner deletes the group', (await j(r)).length === 1);
  const left = await fetch(`${URL_}/rest/v1/group_items?group_id=eq.${g.id}&select=id`, { headers: admin });
  check('its shared items are gone too', (await j(left)).length === 0);
  const leftMembers = await fetch(`${URL_}/rest/v1/group_members?group_id=eq.${g.id}&select=user_id`, { headers: admin });
  const leftBans = await fetch(`${URL_}/rest/v1/group_bans?group_id=eq.${g.id}&select=user_id`, { headers: admin });
  check('deleting a group that still has members works and records no removals', (await j(leftMembers)).length === 0 && (await j(leftBans)).length === 0);
} catch (e) {
  check(`unexpected error: ${e.message}`, false);
} finally {
  let deleted = 0;
  for (const id of users) {
    const d = await fetch(`${URL_}/auth/v1/admin/users/${id}`, { method: 'DELETE', headers: admin });
    if (d.ok) deleted++;
  }
  console.log(`test users deleted: ${deleted}/${users.length}`);
}
const failed = results.filter((x) => !x).length;
console.log(failed ? `FAILED ${failed}/${results.length}` : `ALL PASSED ${results.length}/${results.length}`);
process.exit(failed ? 1 : 0);
