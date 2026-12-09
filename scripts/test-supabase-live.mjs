// Live test of the configured Supabase project: row-level security (student A vs B),
// quota-function lockdown, XP de-duplication, API token checks and account deletion.
// Creates two throwaway confirmed users (*@example.test) and always deletes them.
// Needs mobile/.env and backend/.dev.vars filled in and the API running (npm run dev).
// Usage: npm run test:supabase   (or: node scripts/test-supabase-live.mjs http://127.0.0.1:8788)
// Prints no keys, tokens or passwords.
import fs from 'node:fs';
import crypto from 'node:crypto';
const read = (f, k) => (fs.readFileSync(f, 'utf8').match(new RegExp(`^${k}=(.*)$`, 'm')) || [])[1]?.trim();
const URL_ = read('backend/.dev.vars', 'SUPABASE_URL');
const SEC = read('backend/.dev.vars', 'SUPABASE_SERVICE_ROLE_KEY');
const PUB = read('mobile/.env', 'EXPO_PUBLIC_SUPABASE_ANON_KEY');
async function findApi() {
  if (process.argv[2]) return process.argv[2];
  for (let p = 8787; p <= 8797; p++) {
    const base = `http://127.0.0.1:${p}`;
    try {
      const r = await fetch(`${base}/api/health`, { signal: AbortSignal.timeout(1500) });
      const h = await r.json();
      if (h && h.ok && h.version) return base;
    } catch {
      // nothing on this port (or not the Learnivo API); try the next one
    }
  }
  throw new Error('Learnivo API not found on ports 8787-8797. Start it with: npm run dev');
}
if (!URL_ || !SEC || !PUB) { console.log('Supabase is not configured in backend/.dev.vars and mobile/.env'); process.exit(1); }
const API = await findApi();
console.log('API:', API);
const results = [];
const check = (name, ok, extra = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  (' + extra + ')' : ''}`); };
const j = async (r) => { const t = await r.text(); try { return JSON.parse(t); } catch { return t; } };
const admin = { apikey: SEC, 'Content-Type': 'application/json' };
const pw = crypto.randomBytes(18).toString('base64url');
const tag = Date.now();
async function mkUser(n) {
  const email = `learnivo-test-${n}-${tag}@example.test`;
  const r = await fetch(`${URL_}/auth/v1/admin/users`, { method: 'POST', headers: admin, body: JSON.stringify({ email, password: pw, email_confirm: true }) });
  const u = await j(r); if (!r.ok) throw new Error('create user ' + r.status + ' ' + JSON.stringify(u).slice(0, 200));
  const s = await fetch(`${URL_}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: PUB, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: pw }) });
  const sj = await j(s); if (!s.ok) throw new Error('sign in ' + s.status);
  return { id: u.id, token: sj.access_token };
}
const rest = (tok, path, init = {}) => fetch(`${URL_}/rest/v1/${path}`, { ...init, headers: { apikey: PUB, Authorization: `Bearer ${tok}`, 'Content-Type': 'application/json', Prefer: 'return=representation', ...(init.headers || {}) } });
let A, B;
try {
  A = await mkUser('a'); B = await mkUser('b');
  check('two test users created and signed in with the publishable key', !!A.token && !!B.token);
  // profiles row auto-created
  const pa = await j(await rest(A.token, 'profiles?select=id'));
  check('A sees exactly their own profile', Array.isArray(pa) && pa.length === 1 && pa[0].id === A.id);
  // A writes a note
  let r = await rest(A.token, 'sync_records', { method: 'POST', body: JSON.stringify({ collection: 'notes', id: 'n-test', payload: { title: 'A secret note' } }) });
  check('A can save a note', r.status === 201, String(r.status));
  // B reads
  const rb = await j(await rest(B.token, 'sync_records?select=*'));
  check('B cannot read A\'s notes', Array.isArray(rb) && rb.length === 0, JSON.stringify(rb).slice(0, 80));
  const pb = await j(await rest(B.token, `profiles?select=id&id=eq.${A.id}`));
  check('B cannot read A\'s profile', Array.isArray(pb) && pb.length === 0);
  // B updates A's row
  r = await rest(B.token, `sync_records?user_id=eq.${A.id}&id=eq.n-test`, { method: 'PATCH', body: JSON.stringify({ payload: { title: 'hacked' } }) });
  const upd = await j(r);
  check('B cannot change A\'s note', Array.isArray(upd) && upd.length === 0, String(r.status));
  // B inserts as A
  r = await rest(B.token, 'sync_records', { method: 'POST', body: JSON.stringify({ user_id: A.id, collection: 'notes', id: 'forged', payload: {} }) });
  check('B cannot write a record into A\'s account', r.status === 403 || r.status === 401, String(r.status));
  // B deletes
  r = await rest(B.token, `sync_records?user_id=eq.${A.id}`, { method: 'DELETE' });
  const ra = await j(await rest(A.token, 'sync_records?select=payload'));
  check('A\'s note is untouched', ra.length === 1 && ra[0].payload.title === 'A secret note');
  // anonymous (no user)
  const anon = await j(await fetch(`${URL_}/rest/v1/sync_records?select=*`, { headers: { apikey: PUB } }));
  check('no-login request sees nothing', Array.isArray(anon) && anon.length === 0);
  // quota RPC not callable by users
  r = await rest(A.token, 'rpc/ai_usage_today', { method: 'POST', body: JSON.stringify({ p_user_key: `u:${A.id}`, p_day: new Date().toISOString().slice(0, 10) }) });
  const rpcErr = await j(r);
  check('students cannot call the quota functions', (r.status === 401 || r.status === 403) && rpcErr?.code === '42501', String(r.status));
  r = await rest(A.token, 'ai_usage?select=*');
  const au = await j(r); check('students cannot read quota tables', !Array.isArray(au) || au.length === 0, String(r.status));
  // XP: de-duplicated, and checked by the server (amount, kind, day and daily cap)
  const today = new Date().toISOString().slice(0, 10);
  const xp = (tok, id, payload, headers = {}) => rest(tok, 'sync_records', { method: 'POST', headers, body: JSON.stringify({ collection: 'xp', id, payload }) });
  const says = async (res, code) => !res.ok && JSON.stringify(await j(res)).includes(code);
  r = await xp(A.token, 'x1', { eventKey: 'quiz:q1', kind: 'quiz', day: today, amount: 9999 });
  const stored = (await j(r))[0];
  check('the server writes the XP amount itself (a forged 9,999 becomes 25)', r.status === 201 && stored?.payload?.amount === 25, String(r.status));
  r = await xp(A.token, 'x2', { eventKey: 'quiz:q1', kind: 'quiz', day: today, amount: 25 });
  check('same XP event from a second device is rejected', r.status === 409, String(r.status));
  r = await rest(A.token, 'sync_records?on_conflict=user_id,collection,id', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=representation' }, body: JSON.stringify({ collection: 'xp', id: 'x1', payload: { eventKey: 'quiz:q1', kind: 'quiz', day: today, amount: 25 } }) });
  check('uploading the same XP event again is harmless', r.ok, String(r.status));
  check('an unknown kind of XP is refused', await says(await xp(A.token, 'x3', { eventKey: 'bonus:1', kind: 'jackpot', day: today, amount: 100000 }), 'xp_bad_kind'));
  const future = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
  check('XP dated in the future is refused', await says(await xp(A.token, 'x4', { eventKey: 'quiz:q4', kind: 'quiz', day: future, amount: 25 }), 'xp_bad_day'));
  check('XP with a malformed day is refused', await says(await xp(A.token, 'x5', { eventKey: 'quiz:q5', kind: 'quiz', day: '2026-99-99', amount: 25 }), 'xp_bad_day'));
  r = await xp(A.token, 'm1', { eventKey: `mission:${today}`, kind: 'daily_mission', day: today, amount: 50 });
  check('one daily mission reward is accepted', r.status === 201, String(r.status));
  check('a second daily mission reward on the same day is refused (cap of 1)', await says(await xp(A.token, 'm2', { eventKey: `mission:${today}:again`, kind: 'daily_mission', day: today, amount: 50 }), 'xp_daily_cap'));
  await rest(A.token, 'sync_records?collection=eq.xp&id=eq.x1', { method: 'PATCH', body: JSON.stringify({ payload: { eventKey: 'quiz:q1', kind: 'quiz', day: today, amount: 5000 }, version: 2 }) });
  const kept = (await j(await rest(A.token, 'sync_records?collection=eq.xp&id=eq.x1&select=payload')))[0];
  check('a stored XP event cannot be rewritten', kept?.payload?.amount === 25);
  const mine = await j(await rest(A.token, 'rpc/my_xp', { method: 'POST', body: '{}' }));
  const theirs = await j(await rest(B.token, 'rpc/my_xp', { method: 'POST', body: '{}' }));
  check('the server totals XP per student (A: 75 from 2 events, B: none)', mine?.total === 75 && mine?.events === 2 && theirs?.total === 0);
  // Timed mock exams (migration 20261206120000_mock_exams.sql)
  r = await rest(A.token, 'sync_records', { method: 'POST', body: JSON.stringify({ collection: 'mocks', id: 'm-test', payload: { title: 'OS mock exam', status: 'submitted' } }) });
  check('A can save a mock exam', r.status === 201, String(r.status));
  const mb = await j(await rest(B.token, 'sync_records?select=id&collection=eq.mocks'));
  check('B cannot read A\'s mock exam', Array.isArray(mb) && mb.length === 0, JSON.stringify(mb).slice(0, 80));
  // Mind maps (migration 20261206170000_mind_maps.sql)
  r = await rest(A.token, 'sync_records', { method: 'POST', body: JSON.stringify({ collection: 'mindmaps', id: 'mm-test', payload: { title: 'Deadlocks', nodes: [{ id: 'n0', label: 'Deadlocks', parentId: null }] } }) });
  check('A can save a mind map', r.status === 201, String(r.status));
  const mmb = await j(await rest(B.token, 'sync_records?select=id&collection=eq.mindmaps'));
  check('B cannot read A\'s mind map', Array.isArray(mmb) && mmb.length === 0, JSON.stringify(mmb).slice(0, 80));
  // Assignments and written answers (migration 20261207090000_assignments.sql)
  for (const [col, label] of [['assignments', 'assignment draft'], ['written', 'written answer'], ['research', 'research question'], ['presentations', 'presentation'], ['doubts', 'scanned question'], ['lectures', 'lecture transcript'], ['dsa', 'DSA practice progress'], ['interviews', 'mock interview'], ['resumes', 'resume'], ['papers', 'past-paper analysis'], ['attendance', 'attendance count'], ['semesters', 'semester of grades']]) {
    r = await rest(A.token, 'sync_records', { method: 'POST', body: JSON.stringify({ collection: col, id: `${col}-test`, payload: { title: 'Paging vs segmentation', draft: 'private draft' } }) });
    check(`A can save ${label === 'assignment draft' ? 'an' : 'a'} ${label}`, r.status === 201, String(r.status));
    const other = await j(await rest(B.token, `sync_records?select=id&collection=eq.${col}`));
    check(`B cannot read A's ${label}`, Array.isArray(other) && other.length === 0, JSON.stringify(other).slice(0, 80));
  }
  // Optional document sync (migration 20261208060000_document_sync.sql)
  {
    const upsert = (tok, rows) => rest(tok, 'sync_records?on_conflict=user_id,collection,id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=representation' }, body: JSON.stringify(rows) });
    r = await upsert(A.token, [
      { collection: 'documents', id: 'doc-test', version: 1, deleted: false, payload: { id: 'doc-test', title: 'OS notes', cloud: true } },
      { collection: 'chunks', id: 'chunk-test', version: 1, deleted: false, payload: { id: 'chunk-test', documentId: 'doc-test', page: 1, index: 0, text: 'A private paragraph about deadlocks.' } },
    ]);
    check('A can sync a document and its text', r.status === 201 || r.status === 200, String(r.status));
    const other = await j(await rest(B.token, 'sync_records?select=id&collection=in.(documents,chunks)'));
    check("B cannot read A's synced document text", Array.isArray(other) && other.length === 0, JSON.stringify(other).slice(0, 80));
    r = await upsert(A.token, [{ collection: 'chunks', id: 'chunk-test', version: 2, deleted: true, payload: { id: 'chunk-test', documentId: 'doc-test', text: 'A private paragraph about deadlocks.', version: 2, deletedAt: '2026-12-07T00:00:00Z' } }]);
    const tomb = await j(await rest(A.token, 'sync_records?select=payload,deleted&collection=eq.chunks&id=eq.chunk-test'));
    check('a deleted chunk keeps no text in the cloud, whatever the app sent', r.ok && tomb[0]?.deleted === true && !('text' in (tomb[0]?.payload ?? {})) && !('documentId' in (tomb[0]?.payload ?? {})), JSON.stringify(tomb).slice(0, 120));
    const usage = await j(await rest(A.token, 'sync_doc_usage?select=*'));
    check('students cannot read the document-space counter', !Array.isArray(usage) || usage.length === 0, JSON.stringify(usage).slice(0, 80));
    // 22 chunks of 240 kB = 5.3 MB: the database refuses the one that crosses 5 MB.
    const big = 'x'.repeat(240 * 1024);
    let refusedAt = 0;
    let refusal = '';
    for (let i = 0; i < 22 && !refusedAt; i++) {
      const rr = await upsert(A.token, [{ collection: 'chunks', id: `big-${i}`, version: 1, deleted: false, payload: { id: `big-${i}`, documentId: 'doc-test', page: i + 1, index: 0, text: big } }]);
      if (!rr.ok) {
        refusedAt = i + 1;
        refusal = JSON.stringify(await j(rr));
      }
    }
    check('synced document text is capped at 5 MB per student', refusedAt >= 20 && refusedAt <= 22 && /document_storage_full/.test(refusal), `refused at chunk ${refusedAt}: ${refusal.slice(0, 100)}`);
    // Deleting synced text frees the space again.
    r = await upsert(A.token, Array.from({ length: 3 }, (_, i) => ({ collection: 'chunks', id: `big-${i}`, version: 2, deleted: true, payload: { id: `big-${i}`, version: 2, deletedAt: '2026-12-07T00:00:00Z' } })));
    const again = await upsert(A.token, [{ collection: 'chunks', id: 'big-after', version: 1, deleted: false, payload: { id: 'big-after', documentId: 'doc-test', page: 99, index: 0, text: big } }]);
    check('deleting synced text frees the space', r.ok && again.ok, `${r.status} ${again.status}`);
  }
  r = await rest(A.token, 'sync_records', { method: 'POST', body: JSON.stringify({ collection: 'not-a-type', id: 'bad', payload: {} }) });
  check('unknown record types are still refused', r.status === 400, String(r.status));
  // Backend API
  r = await fetch(`${API}/api/usage`, { headers: { Authorization: `Bearer ${A.token}` } });
  const us = await j(r); check('API accepts a real sign-in token (JWKS)', r.ok, `${r.status} ${JSON.stringify(us).slice(0, 120)}`);
  r = await fetch(`${API}/api/usage`, { headers: { Authorization: `Bearer ${A.token.slice(0, -4)}abcd` } });
  check('API rejects a tampered token', r.status === 401, String(r.status));
  r = await fetch(`${API}/api/account/delete`, { method: 'POST', headers: { Authorization: `Bearer ${B.token}`, 'Content-Type': 'application/json' }, body: '{}' });
  check('account deletion via API succeeds', r.ok, `${r.status} ${JSON.stringify(await j(r)).slice(0, 120)}`);
  r = await fetch(`${URL_}/auth/v1/admin/users/${B.id}`, { headers: admin });
  check('deleted user is gone from Supabase', r.status === 404, String(r.status));
  if (r.status === 404) B = null;
} catch (e) { console.log('ERROR', e.message); results.push(false); }
finally {
  for (const u of [A, B]) if (u) await fetch(`${URL_}/auth/v1/admin/users/${u.id}`, { method: 'DELETE', headers: admin });
  const left = await j(await fetch(`${URL_}/auth/v1/admin/users?per_page=50`, { headers: admin }));
  console.log('test users left:', (left.users || []).filter((u) => u.email?.includes('learnivo-test-')).length);
  console.log(results.every(Boolean) ? 'ALL PASSED' : 'SOME FAILED', `${results.filter(Boolean).length}/${results.length}`);
  process.exitCode = results.every(Boolean) ? 0 : 1;
}
