// Live check of search by meaning against a running Learnivo API with the Workers AI binding.
// Usage: node scripts/test-embed-live.mjs [api base]
// Where guests are not allowed (the published API) it signs in as a throwaway *@example.test
// account created with the service key in backend/.dev.vars, and deletes it afterwards.
// Sends only the textbook-style sentences below. Uses 2 requests of the daily allowance.
import crypto from 'node:crypto';
import fs from 'node:fs';

const base = process.argv[2] ?? 'http://127.0.0.1:8787';
const MIN = 0.55; // SEMANTIC.minSimilarity in packages/shared/src/semantic.ts
const EVIDENCE = 0.62; // SEMANTIC.evidenceSimilarity

const passages = [
  'A deadlock is a situation in which two or more processes wait forever, each holding a resource that another one needs.',
  'Paging divides physical memory into fixed-size frames and logical memory into pages of the same size, removing external fragmentation.',
  'Third normal form requires that every non-key attribute depends only on the primary key, with no transitive dependency.',
  'Binary search halves the sorted range on every comparison, so it runs in logarithmic time.',
  'TCP sets up a connection with a three-way handshake: SYN, SYN-ACK, then ACK.',
  'The eigenvalues of a matrix A are the scalars lambda for which A x = lambda x has a non-zero solution x.',
  'Gradient descent updates the weights in the direction opposite to the gradient of the loss, scaled by the learning rate.',
  'A flip-flop stores one bit and changes state only on a clock edge.',
];
// [question, index of the passage that answers it]. None repeats the passage's key term.
const questions = [
  ['Why do programs sometimes get stuck waiting on each other and never finish?', 0],
  ['How does an operating system split RAM into equal blocks?', 1],
  ['Which rule in database design says columns must not depend on other non-key columns?', 2],
  ['How do you look up a value quickly in an ordered list?', 3],
  ['What messages are exchanged when two computers start a reliable connection?', 4],
  ['How does a neural network learn by moving parameters downhill on the error?', 6],
];
const unrelated = ['What is the best recipe for chocolate cake?', 'Who won the football world cup in 1998?', 'How do plants make food from sunlight?'];

const read = (f, k) => {
  if (!fs.existsSync(f)) return undefined;
  const line = fs.readFileSync(f, 'utf8').split(/\r?\n/).find((l) => l.startsWith(k + '='));
  return line ? line.slice(k.length + 1).trim() : undefined;
};
const URL_ = read('backend/.dev.vars', 'SUPABASE_URL');
const SEC = read('backend/.dev.vars', 'SUPABASE_SERVICE_ROLE_KEY');
const PUB = read('mobile/.env', 'EXPO_PUBLIC_SUPABASE_ANON_KEY');
const adminHeaders = () => (SEC.startsWith('sb_') ? { apikey: SEC } : { apikey: SEC, Authorization: 'Bearer ' + SEC });

let auth = { 'X-Guest-Id': crypto.randomUUID() };
let testUser = null;
const health = await (await fetch(base + '/api/health')).json();
if (!health.meaningSearch) {
  console.log('This API has no embedding service. Run against the published API.');
  process.exit(1);
}
if (!health.guestsAllowed) {
  if (!URL_ || !SEC || !PUB) {
    console.log('Guests are not allowed here and Supabase is not configured locally.');
    process.exit(1);
  }
  const email = 'learnivo-embed-live-' + Date.now() + '@example.test';
  const password = crypto.randomBytes(18).toString('base64url');
  const u = await (await fetch(URL_ + '/auth/v1/admin/users', { method: 'POST', headers: { ...adminHeaders(), 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password, email_confirm: true }) })).json();
  testUser = u.id;
  const t = await (await fetch(URL_ + '/auth/v1/token?grant_type=password', { method: 'POST', headers: { apikey: PUB, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) })).json();
  auth = { Authorization: 'Bearer ' + t.access_token };
}
const cleanup = async () => {
  if (testUser) await fetch(URL_ + '/auth/v1/admin/users/' + testUser, { method: 'DELETE', headers: adminHeaders() });
};

const embed = async (kind, texts) => {
  const r = await fetch(base + '/api/documents/embed', { method: 'POST', headers: { 'Content-Type': 'application/json', ...auth }, body: JSON.stringify({ requestId: crypto.randomUUID(), kind, texts }) });
  if (!r.ok) throw new Error(r.status + ' ' + (await r.text()).slice(0, 200));
  const j = await r.json();
  return j.vectors.map((v) => new Int8Array(Buffer.from(v, 'base64')));
};
const sim = (a, b) => {
  let d = 0;
  let x = 0;
  let y = 0;
  for (let i = 0; i < a.length; i++) {
    d += a[i] * b[i];
    x += a[i] * a[i];
    y += b[i] * b[i];
  }
  return d / Math.sqrt(x * y);
};

let pass = 0;
let fail = 0;
const check = (name, ok, detail = '') => {
  if (ok) pass++;
  else fail++;
  console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (detail ? '  (' + detail + ')' : ''));
};

let P;
let Q;
try {
  P = await embed('passage', passages);
  Q = await embed('query', [...questions.map((q) => q[0]), ...unrelated]);
} finally {
  await cleanup();
}
check('384 numbers per passage', P.every((v) => v.length === 384) && Q.every((v) => v.length === 384));

let lowestRight = 1;
let highestWrong = -1;
let highestUnrelated = -1;
let evidence = 0;
questions.forEach(([text, want], i) => {
  const sims = P.map((p) => sim(Q[i], p));
  const best = sims.indexOf(Math.max(...sims));
  const others = Math.max(...sims.filter((_, k) => k !== want));
  lowestRight = Math.min(lowestRight, sims[want]);
  if (sims[want] >= EVIDENCE) evidence++;
  highestWrong = Math.max(highestWrong, others);
  check('finds the right passage with no shared key term: "' + text.slice(0, 48) + '…"', best === want && sims[want] >= MIN, 'right ' + sims[want].toFixed(3) + ', next ' + others.toFixed(3));
});
unrelated.forEach((text, i) => {
  const top = Math.max(...P.map((p) => sim(Q[questions.length + i], p)));
  highestUnrelated = Math.max(highestUnrelated, top);
  check('an unrelated question matches nothing: "' + text.slice(0, 40) + '…"', top < MIN, 'best ' + top.toFixed(3));
});
console.log('\nlowest right answer ' + lowestRight.toFixed(3) + ' · highest wrong passage ' + highestWrong.toFixed(3) + ' · highest for unrelated questions ' + highestUnrelated.toFixed(3));
check('a wrong passage never counts as evidence on its own', highestWrong < EVIDENCE, highestWrong.toFixed(3));
check('most right passages count as evidence without any shared word', evidence >= questions.length - 1, evidence + ' of ' + questions.length);
console.log('thresholds in the app: show from ' + MIN + ', counts as evidence from ' + EVIDENCE);
console.log(fail ? '\n' + fail + ' FAILED, ' + pass + ' passed' : '\nALL PASSED ' + pass + '/' + pass);
process.exit(fail ? 1 : 0);
