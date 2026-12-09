// Live check of four tutor modes against a running Learnivo API with a real sign-in: Exam Prep,
// Viva, Feynman and Revision. Each mode gets one question and its reply is checked for the
// behaviour its instructions ask for (backend/src/prompts/index.ts). The checks are simple text
// rules, so they catch a mode being ignored, not every weak answer: read the excerpts too.
// Creates one throwaway confirmed user (*@example.test) and always deletes it.
// Uses 4 AI requests from the daily quota. Prints no keys, tokens or passwords.
// Usage: node scripts/test-tutor-modes-live.mjs https://learnivo-api.<subdomain>.workers.dev
import crypto from 'node:crypto';
import fs from 'node:fs';

const read = (f, k) => (fs.readFileSync(f, 'utf8').match(new RegExp(`^${k}=(.*)$`, 'm')) || [])[1]?.trim();
const URL_ = read('backend/.dev.vars', 'SUPABASE_URL');
const SEC = read('backend/.dev.vars', 'SUPABASE_SERVICE_ROLE_KEY');
const PUB = read('mobile/.env', 'EXPO_PUBLIC_SUPABASE_ANON_KEY');
const API = (process.argv[2] || '').replace(/\/+$/, '');
if (!API || !URL_ || !SEC || !PUB) {
  console.log('Usage: node scripts/test-tutor-modes-live.mjs <API base URL>  (needs backend/.dev.vars and mobile/.env)');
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

/** Sends one chat request and returns the streamed text and which AI service answered. */
async function ask(auth, mode, messages) {
  const started = Date.now();
  const res = await fetch(`${API}/api/ai/chat`, { method: 'POST', headers: auth, body: JSON.stringify({ requestId: crypto.randomUUID(), mode, messages }) });
  const body = await res.text();
  let text = '';
  let provider = '?';
  let error = null;
  for (const line of body.split('\n')) {
    if (!line.startsWith('data:')) continue;
    try {
      const d = JSON.parse(line.slice(5).trim());
      if (d.type === 'delta') text += d.text ?? '';
      if (d.type === 'meta') provider = `${d.provider} ${d.model}`;
      if (d.type === 'error') error = d.code;
    } catch {
      // not an event line
    }
  }
  return { ok: res.ok && !error, status: res.status, error, text, provider, ms: Date.now() - started };
}

const excerpt = (t, n = 160) => `"${t.slice(0, n).replace(/\s+/g, ' ').trim()}${t.length > n ? '…' : ''}"`;
const count = (t, re) => (t.match(re) ?? []).length;

let userId = null;
try {
  const email = `learnivo-modes-${Date.now()}@example.test`;
  const pw = crypto.randomBytes(18).toString('base64url');
  const cu = await fetch(`${URL_}/auth/v1/admin/users`, { method: 'POST', headers: admin, body: JSON.stringify({ email, password: pw, email_confirm: true }) });
  userId = (await j(cu)).id;
  const si = await fetch(`${URL_}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: PUB, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: pw }) });
  const token = (await j(si)).access_token;
  check('throwaway user signed in', !!token);
  const auth = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

  // Exam Prep: structured, exam-ready, with likely follow-up questions.
  let r = await ask(auth, 'exam', [{ role: 'user', content: 'Explain deadlock in operating systems for my semester exam.' }]);
  const examParts = ['definition', 'key point', 'example', 'follow-up', 'follow up', 'marks'].filter((w) => r.text.toLowerCase().includes(w));
  check('Exam Prep gives a structured exam answer with follow-up questions', r.ok && examParts.length >= 3 && /follow.?up|likely questions|possible questions/i.test(r.text) && count(r.text, /^#{1,4} |^\*\*[^*]+\*\*|^\s*[-*] |^\s*\d+\. /gm) >= 4, `${r.provider}, ${r.ms} ms; found ${examParts.join(', ')}: ${excerpt(r.text)}`);

  // Viva: one oral question at a time, not a lecture.
  r = await ask(auth, 'viva', [{ role: 'user', content: 'Take my viva on DBMS normalization.' }]);
  const questions = count(r.text, /\?/g);
  check('Viva asks a question and waits, instead of lecturing', r.ok && questions >= 1 && questions <= 3 && r.text.length < 1200, `${r.provider}, ${r.ms} ms; ${questions} question mark(s), ${r.text.length} chars: ${excerpt(r.text)}`);

  // Feynman: judges the student's own explanation, names what is wrong, gives a simpler wording.
  r = await ask(auth, 'feynman', [{ role: 'user', content: 'My explanation: a stack is like a queue, the first item you put in is the first one you take out. Push adds an item and pop removes one.' }]);
  const feynman = {
    'names the right rule (LIFO)': /(lifo|last[-\u2010\u2011 ]in,? first[-\u2010\u2011 ]out)/i,
    'contrasts it with a queue': /(fifo|queue)/i,
    'says what was right': /(correct|right|good|well)/i,
    'says what was wrong': /(incorrect|inaccurate|not quite|mistake|wrong|mix|confus|actually|however|not a stack|describes a queue|missing)/i,
  };
  const missed = Object.entries(feynman).filter(([, re]) => !re.test(r.text)).map(([name]) => name);
  check('Feynman checks the student’s explanation and catches the mistake', r.ok && missed.length === 0, `${r.provider}, ${r.ms} ms${missed.length ? `; missed: ${missed.join(', ')}` : ''}${r.ok ? '' : `; status ${r.status} ${r.error ?? ''}`}: ${excerpt(r.text, 220)}`);

  // Revision: compact recap, then three recall questions with answers kept for the end.
  r = await ask(auth, 'revision', [{ role: 'user', content: 'Revise TCP vs UDP for me.' }]);
  // The answers come last, under a heading or a fold that says "Answers"; the questions just before it.
  const lower = r.text.toLowerCase();
  const answersAt = lower.lastIndexOf('answer');
  const questionsAt = answersAt > 0 ? lower.lastIndexOf('question', answersAt) : -1;
  const recall = questionsAt >= 0 ? r.text.slice(questionsAt, answersAt) : '';
  const recallItems = count(recall, /^\s*(?:\d+[.)]|q\d+[.:)])/gim);
  check(
    'Revision gives a recap and three recall questions with the answers at the end',
    r.ok && /tcp/i.test(r.text) && /udp/i.test(r.text) && questionsAt > 200 && recallItems >= 3 && r.text.length - answersAt > 40,
    `${r.provider}, ${r.ms} ms; recap of ${questionsAt} chars, ${recallItems} recall questions, answers last: ${excerpt(r.text.slice(questionsAt), 200)}`,
  );
} catch (e) {
  check(`unexpected error: ${e.message}`, false);
} finally {
  if (userId) {
    const d = await fetch(`${URL_}/auth/v1/admin/users/${userId}`, { method: 'DELETE', headers: admin });
    console.log(`throwaway user deleted: ${d.ok}`);
  }
}
const failed = results.filter((x) => !x).length;
console.log(failed ? `FAILED ${failed}/${results.length}` : `ALL PASSED ${results.length}/${results.length}`);
process.exit(failed ? 1 : 0);
