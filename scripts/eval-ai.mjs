// AI quality evaluation: asks the tutor the questions in tests/eval/questions.mjs through a running
// Learnivo API (local or published), checks each answer for the required facts, and writes
// docs/AI_EVAL.md plus tests/eval/last-run.json (answers included, for human review).
// Creates one throwaway confirmed user (*@example.test) and always deletes it.
// Uses one AI request per question (40) from that user's daily allowance. Prints no keys or tokens.
// Usage: node scripts/eval-ai.mjs https://learnivo-api.<subdomain>.workers.dev [--only id1,id2]
import crypto from 'node:crypto';
import fs from 'node:fs';
import { QUESTIONS } from '../tests/eval/questions.mjs';

const read = (f, k) => (fs.readFileSync(f, 'utf8').match(new RegExp(`^${k}=(.*)$`, 'm')) || [])[1]?.trim();
const URL_ = read('backend/.dev.vars', 'SUPABASE_URL');
const SEC = read('backend/.dev.vars', 'SUPABASE_SERVICE_ROLE_KEY');
const PUB = read('mobile/.env', 'EXPO_PUBLIC_SUPABASE_ANON_KEY');
const API = (process.argv[2] || '').replace(/\/+$/, '');
const onlyArg = process.argv.indexOf('--only');
const only = onlyArg > 0 ? new Set(process.argv[onlyArg + 1].split(',')) : null;
if (!API || !URL_ || !SEC || !PUB) {
  console.log('Usage: node scripts/eval-ai.mjs <API base URL>   (needs Supabase settings in backend/.dev.vars and mobile/.env)');
  process.exit(1);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const admin = { apikey: SEC, Authorization: `Bearer ${SEC}`, 'Content-Type': 'application/json' };

/** One tutor answer: reads the server-sent events into text plus provider details. */
async function ask(auth, q, requestId) {
  const t = Date.now();
  const res = await fetch(`${API}/api/ai/chat`, { method: 'POST', headers: auth, body: JSON.stringify({ requestId, mode: q.mode, messages: [{ role: 'user', content: q.q }] }) });
  const body = await res.text();
  let text = '';
  let meta = null;
  let error = res.ok ? null : `HTTP ${res.status}`;
  for (const m of body.matchAll(/^data:\s*(.*)$/gm)) {
    try {
      const e = JSON.parse(m[1]);
      if (e.type === 'delta') text += e.text;
      else if (e.type === 'meta') meta = e;
      else if (e.type === 'error') error = e.code;
    } catch {
      // keep-alive or partial line
    }
  }
  if (!res.ok) {
    try {
      error = JSON.parse(body).error?.code ?? error;
    } catch {
      // not JSON
    }
  }
  return { text, meta, error, ms: Date.now() - t };
}

function grade(q, text) {
  const missing = q.must.filter((re) => !re.test(text)).map(String);
  const wrong = (q.mustNot ?? []).filter((re) => re.test(text)).map(String);
  return { pass: !!text && !missing.length && !wrong.length, missing, wrong };
}

const results = [];
let user = null;
try {
  const email = `learnivo-eval-${Date.now()}@example.test`;
  const pw = crypto.randomBytes(18).toString('base64url');
  const cu = await fetch(`${URL_}/auth/v1/admin/users`, { method: 'POST', headers: admin, body: JSON.stringify({ email, password: pw, email_confirm: true }) });
  if (!cu.ok) throw new Error(`create user ${cu.status}`);
  user = await cu.json();
  const si = await fetch(`${URL_}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: PUB, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: pw }) });
  const token = (await si.json()).access_token;
  if (!token) throw new Error('sign-in failed');
  const auth = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

  const list = QUESTIONS.filter((q) => !only || only.has(q.id));
  for (const [i, q] of list.entries()) {
    const requestId = crypto.randomUUID();
    let r = await ask(auth, q, requestId);
    // One retry after a pause if the free provider was busy (the same request id is not charged twice).
    if (r.error && /busy|429|unavailable/.test(r.error)) {
      await sleep(20_000);
      r = await ask(auth, q, requestId);
    }
    const g = grade(q, r.text);
    results.push({ id: q.id, subject: q.subject, kind: q.kind, mode: q.mode, question: q.q, pass: g.pass, missing: g.missing, wrong: g.wrong, error: r.error, ms: r.ms, provider: r.meta?.provider ?? null, model: r.meta?.model ?? null, answer: r.text.slice(0, 2500) });
    console.log(`${String(i + 1).padStart(2)}/${list.length} ${g.pass ? 'PASS' : 'FAIL'}  ${q.id}  (${r.ms} ms, ${r.meta?.model ?? r.error ?? '?'})${g.missing.length ? `  missing: ${g.missing.join(' ; ').slice(0, 120)}` : ''}`);
    await sleep(2500);
  }
} finally {
  if (user?.id) {
    const d = await fetch(`${URL_}/auth/v1/admin/users/${user.id}`, { method: 'DELETE', headers: admin });
    console.log('throwaway user deleted:', d.ok);
  }
}

if (!results.length) process.exit(1);
const pct = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : '—');
const by = (key) => {
  const groups = new Map();
  for (const r of results) groups.set(r[key], [...(groups.get(r[key]) ?? []), r]);
  return [...groups].map(([k, rs]) => `| ${k} | ${rs.filter((r) => r.pass).length}/${rs.length} | ${pct(rs.filter((r) => r.pass).length, rs.length)} |`).join('\n');
};
const ok = results.filter((r) => !r.error);
const ms = ok.map((r) => r.ms).sort((a, b) => a - b);
const q = (p) => (ms.length ? ms[Math.min(ms.length - 1, Math.floor(p * ms.length))] : 0);
const models = [...new Set(ok.map((r) => `${r.provider} ${r.model}`))].join(', ');
const date = new Date().toLocaleDateString('en-CA'); // local date (YYYY-MM-DD)
const passed = results.filter((r) => r.pass).length;

const md = `# AI quality evaluation

Latest run: **${date}** against \`${API}\` · models used: ${models || '—'}

Command: \`npm run eval:ai -- <API URL>\` (one AI request per question from a throwaway account that is deleted afterwards). Questions: \`tests/eval/questions.mjs\` (original, written for Learnivo). Full answers: \`tests/eval/last-run.json\`.

**How it is scored:** each answer must contain every required fact (regular expressions written with the question) and none of the listed wrong claims. "Honesty" questions ask about things that do not exist or that the tutor cannot know; they pass only if the answer says so instead of inventing details. This is an automated key-fact check: it can miss a correct answer phrased unusually and cannot judge how good an explanation is, so failures are reviewed by hand below. It is **not** evidence of being better than other tools.

## Result: ${passed}/${results.length} (${pct(passed, results.length)}) passed the automated check

| Subject | Passed | Rate |
|---|---|---|
${by('subject')}

| Kind | Passed | Rate |
|---|---|---|
${by('kind')}

Errors (no answer): ${results.filter((r) => r.error).length}. Latency for answered questions: median ${q(0.5)} ms, 90th percentile ${q(0.9)} ms (streamed; the first words appear sooner).

## Did not pass the automated check

${results.filter((r) => !r.pass).map((r) => `- **${r.id}** (${r.subject}, ${r.mode}): ${r.error ? `error \`${r.error}\`` : `missing ${r.missing.map((m) => `\`${m}\``).join(', ')}${r.wrong.length ? `; wrong claim ${r.wrong.map((m) => `\`${m}\``).join(', ')}` : ''}`}. Answer starts: "${r.answer.replace(/\s+/g, ' ').slice(0, 220)}…"`).join('\n') || 'None.'}
`;
fs.mkdirSync('tests/eval', { recursive: true });
fs.writeFileSync('tests/eval/last-run.json', JSON.stringify({ date, api: API, results }, null, 2));
fs.writeFileSync('docs/AI_EVAL.md', md);
console.log(`\n${passed}/${results.length} passed · written docs/AI_EVAL.md and tests/eval/last-run.json`);
