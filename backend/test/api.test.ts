import { SignJWT } from 'jose';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { app, originAllowed } from '../src/app';
import type { Env } from '../src/env';
import { eligibleCandidates, loadProviders } from '../src/ai/providers';
import { MemoryQuotaStore } from '../src/quota';
import { extractPdfPages } from '../src/documents';

const GUEST = '7d4a3a52-2f8f-4f6e-9a7b-0e4c5d6e7f80';
const SECRET = 'test-secret-test-secret-test-secret-123';
const SUPA = 'https://example.supabase.co';

let counter = 0;
const rid = () => `req-${Date.now()}-${counter++}`;

function env(extra: Partial<Env> = {}): Env {
  return { ALLOW_GUEST: 'true', DAILY_GUEST_LIMIT: '1000', DAILY_USER_LIMIT: '1000', DAILY_GLOBAL_LIMIT: '100000', PROVIDER_TIMEOUT_MS: '2000', ...extra };
}

function post(path: string, body: unknown, e: Env, headers: Record<string, string> = { 'X-Guest-Id': GUEST }) {
  return app.request(path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) }, e);
}

function sse(chunks: string[]): Response {
  const enc = new TextEncoder();
  const stream = new ReadableStream({
    start(ctrl) {
      for (const c of chunks) ctrl.enqueue(enc.encode(`data: ${JSON.stringify({ choices: [{ delta: { content: c } }] })}\n\n`));
      ctrl.enqueue(enc.encode('data: [DONE]\n\n'));
      ctrl.close();
    },
  });
  return new Response(stream, { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
}

function json(obj: unknown, status = 200) {
  return new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json' } });
}

async function events(res: Response): Promise<Record<string, unknown>[]> {
  const text = await res.text();
  return text
    .split('\n')
    .filter((l) => l.startsWith('data:'))
    .map((l) => JSON.parse(l.slice(5).trim()));
}

const chatBody = (extra: Record<string, unknown> = {}) => ({ requestId: rid(), mode: 'quick', messages: [{ role: 'user', content: 'What is a deadlock?' }], ...extra });

let fetchMock: ReturnType<typeof vi.fn>;
beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

describe('health and configuration', () => {
  it('reports health without credentials', async () => {
    const res = await app.request('/api/health', {}, env());
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ok: true, aiConfigured: false });
    expect(res.headers.get('X-Request-Id')).toBeTruthy();
  });

  it('degrades gracefully with no AI keys', async () => {
    const res = await post('/api/ai/chat', chatBody(), env());
    expect(res.status).toBe(503);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe('ai_not_configured');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('never enables paid OpenRouter models', () => {
    const p = loadProviders(env({ OPENROUTER_API_KEY: 'k', OPENROUTER_MODELS: 'general=openai/gpt-5' }));
    const or = p.find((x) => x.id === 'openrouter')!;
    expect(or.enabled).toBe(false);
    expect(or.disabledReason).toMatch(/non-free/);
  });

  it('keeps Gemini off until the terms are acknowledged', () => {
    expect(loadProviders(env({ GEMINI_API_KEY: 'k' })).find((x) => x.id === 'gemini')!.enabled).toBe(false);
    expect(loadProviders(env({ GEMINI_API_KEY: 'k', GEMINI_TERMS_ACK: 'true' })).find((x) => x.id === 'gemini')!.enabled).toBe(true);
  });

  it('routes private documents only to privacy-eligible providers', () => {
    const providers = loadProviders(env({ GROQ_API_KEY: 'g', OPENROUTER_API_KEY: 'o', GEMINI_API_KEY: 'm', GEMINI_TERMS_ACK: 'true' }));
    const ids = (opts: Parameters<typeof eligibleCandidates>[1]) => [...new Set(eligibleCandidates(providers, opts).map((c) => c.provider.id))];
    expect(ids({ task: 'chat', privateSource: true })).toEqual(['groq']);
    expect(ids({ task: 'json', privateSource: true, allowGemini: true })).toEqual(['groq', 'gemini']);
    expect(ids({ task: 'json', privateSource: true, allowGemini: true, longContext: true })).toEqual(['gemini']);
    expect(ids({ task: 'json', privateSource: true, longContext: true })).toEqual([]);
    expect(eligibleCandidates(providers, { task: 'json', mode: 'deep', privateSource: true, allowGemini: true, longContext: true }).map((c) => c.model)).toEqual(['gemini-3.5-flash', 'gemini-3-flash-preview', 'gemini-3.6-flash', 'gemini-3.5-flash-lite']);
    expect(ids({ task: 'chat' })).toEqual(['groq', 'openrouter']);
    expect(ids({ task: 'chat', allowGemini: true })).toEqual(['groq', 'openrouter', 'gemini']);
  });

  it('lists the preferred model first, then the same provider’s other models as backups', () => {
    const providers = loadProviders(env({ GROQ_API_KEY: 'g', GROQ_MODELS: 'fast=small,general=big,reasoning=big' }));
    expect(eligibleCandidates(providers, { task: 'chat', mode: 'quick' }).map((c) => c.model)).toEqual(['small', 'big']);
    expect(eligibleCandidates(providers, { task: 'chat' }).map((c) => c.model)).toEqual(['big', 'small']);
  });
});

describe('auth', () => {
  it('rejects anonymous requests when guests are disabled', async () => {
    const res = await post('/api/ai/chat', chatBody(), env({ ALLOW_GUEST: 'false' }));
    expect(res.status).toBe(401);
  });

  it('rejects malformed guest ids', async () => {
    const res = await post('/api/ai/chat', chatBody(), env(), { 'X-Guest-Id': 'not-a-uuid' });
    expect(res.status).toBe(401);
  });

  async function token(opts: { exp?: string; aud?: string; secret?: string; sub?: string } = {}) {
    return new SignJWT({ role: 'authenticated' })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(opts.sub ?? '11111111-2222-4333-8444-555555555555')
      .setIssuer(`${SUPA}/auth/v1`)
      .setAudience(opts.aud ?? 'authenticated')
      .setIssuedAt()
      .setExpirationTime(opts.exp ?? '1h')
      .sign(new TextEncoder().encode(opts.secret ?? SECRET));
  }
  const authEnv = () => env({ ALLOW_GUEST: 'false', SUPABASE_URL: SUPA, SUPABASE_JWT_SECRET: SECRET });

  it('accepts a valid signed token', async () => {
    const res = await app.request('/api/usage', { headers: { Authorization: `Bearer ${await token()}` } }, authEnv());
    // Supabase quota store would be used only with a service key; memory store here.
    expect(res.status).toBe(200);
  });

  it('rejects expired, wrong-audience, and wrongly-signed tokens', async () => {
    for (const t of [await token({ exp: '-1m' }), await token({ aud: 'anon' }), await token({ secret: 'x'.repeat(40) })]) {
      const res = await app.request('/api/usage', { headers: { Authorization: `Bearer ${t}` } }, authEnv());
      expect(res.status).toBe(401);
    }
  });

  it('deletes only the caller’s own account via the admin API', async () => {
    const calls: string[] = [];
    const spy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      calls.push(String(input instanceof Request ? input.url : input));
      return new Response('{}', { status: 200 });
    });
    try {
      const sub = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
      const res = await app.request('/api/account/delete', { method: 'POST', headers: { Authorization: `Bearer ${await token({ sub })}` } }, { ...authEnv(), SUPABASE_SERVICE_ROLE_KEY: 'service' });
      expect(res.status).toBe(200);
      expect(calls).toEqual([`${SUPA}/auth/v1/admin/users/${sub}`]);
    } finally {
      spy.mockRestore();
    }
  });

  it('sends new sb_secret keys only in the apikey header (legacy JWT keys also as Bearer)', async () => {
    const seen: Headers[] = [];
    const spy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Response('{}', { status: 200 });
    });
    try {
      const sub = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
      for (const key of ['sb_secret_abc123', 'eyJlegacy.jwt.key']) {
        await app.request('/api/account/delete', { method: 'POST', headers: { Authorization: `Bearer ${await token({ sub })}` } }, { ...authEnv(), SUPABASE_SERVICE_ROLE_KEY: key });
      }
      expect(seen[0]!.get('apikey')).toBe('sb_secret_abc123');
      expect(seen[0]!.has('authorization')).toBe(false);
      expect(seen[1]!.get('authorization')).toBe('Bearer eyJlegacy.jwt.key');
    } finally {
      spy.mockRestore();
    }
  });

  it('refuses account deletion for guests and unauthenticated callers', async () => {
    const guest = await post('/api/account/delete', {}, env());
    expect(guest.status).toBe(403);
    const anon = await app.request('/api/account/delete', { method: 'POST' }, authEnv());
    expect(anon.status).toBe(401);
  });
});

describe('validation and limits', () => {
  it('rejects invalid payloads with 400', async () => {
    const res = await post('/api/ai/chat', { requestId: 'x', messages: [] }, env({ GROQ_API_KEY: 'k' }));
    expect(res.status).toBe(400);
  });

  it('rejects oversized bodies with 413', async () => {
    const big = chatBody({ messages: [{ role: 'user', content: 'a'.repeat(200_000) }] });
    const res = await post('/api/ai/chat', big, env({ GROQ_API_KEY: 'k' }));
    expect(res.status).toBe(413);
  });

  it('enforces the daily cap and refuses a reused requestId without calling a provider', async () => {
    fetchMock.mockImplementation(async () => sse(['ok']));
    const e = env({ GROQ_API_KEY: 'k', DAILY_GUEST_LIMIT: '2' });
    const guest = { 'X-Guest-Id': '0d4a3a52-2f8f-4f6e-9a7b-0e4c5d6e7f81' };
    const same = chatBody();
    expect((await post('/api/ai/chat', same, e, guest)).status).toBe(200);
    const calls = fetchMock.mock.calls.length;
    const again = await post('/api/ai/chat', same, e, guest); // same requestId: refused, not free
    expect(again.status).toBe(409);
    expect(((await again.json()) as { error: { code: string } }).error.code).toBe('duplicate_request');
    expect(fetchMock.mock.calls.length).toBe(calls);
    expect((await post('/api/ai/chat', chatBody(), e, guest)).status).toBe(200);
    const blocked = await post('/api/ai/chat', chatBody(), e, guest);
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get('Retry-After')).toBeTruthy();
  });

  it('memory quota store refunds and enforces global caps', async () => {
    const q = new MemoryQuotaStore();
    expect((await q.consume('a', 'r1', 'd', 5, 1)).allowed).toBe(true);
    expect((await q.consume('b', 'r2', 'd', 5, 1)).reason).toBe('global_limit');
    await q.refund('a', 'r1', 'd');
    expect((await q.consume('b', 'r2', 'd', 5, 1)).allowed).toBe(true);
    expect(await q.consume('b', 'r2', 'd', 5, 1)).toMatchObject({ allowed: false, reason: 'duplicate' });
  });
});

describe('routing and fallback', () => {
  const both = () => env({ GROQ_API_KEY: 'g', OPENROUTER_API_KEY: 'o' });

  it('streams tokens with provider metadata', async () => {
    fetchMock.mockResolvedValueOnce(sse(['A dead', 'lock is…']));
    const res = await post('/api/ai/chat', chatBody(), both());
    expect(res.status).toBe(200);
    const ev = await events(res);
    expect(ev[0]).toMatchObject({ type: 'meta', provider: 'Groq' });
    expect(ev.filter((e) => e.type === 'delta').map((e) => e.text).join('')).toBe('A deadlock is…');
    expect(ev.at(-1)).toMatchObject({ type: 'done' });
  });

  it('falls back on 429 to the next eligible provider', async () => {
    // Groq's models are all rate limited, so OpenRouter answers.
    fetchMock.mockResolvedValueOnce(json({ error: 'rate' }, 429)).mockResolvedValueOnce(json({ error: 'rate' }, 429)).mockResolvedValueOnce(sse(['fallback answer']));
    const ev = await events(await post('/api/ai/chat', chatBody(), both()));
    expect(ev[0]).toMatchObject({ type: 'meta', provider: 'OpenRouter (free models)' });
    expect(fetchMock.mock.calls[0]![0]).toContain('api.groq.com');
    expect(fetchMock.mock.calls[1]![0]).toContain('api.groq.com');
    expect(fetchMock.mock.calls[2]![0]).toContain('openrouter.ai');
  });

  it('moves on to another model when a model has been retired (404 / decommissioned)', async () => {
    fetchMock
      .mockResolvedValueOnce(json({ error: { message: 'The model `old` does not exist', code: 'model_not_found' } }, 404))
      .mockResolvedValueOnce(sse(['answer from backup model']));
    const ev = await events(await post('/api/ai/chat', chatBody(), both()));
    expect(ev.some((e) => e.type === 'delta')).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(JSON.parse(String((fetchMock.mock.calls[0]![1] as RequestInit).body)).model).not.toBe(JSON.parse(String((fetchMock.mock.calls[1]![1] as RequestInit).body)).model);
  });

  it("moves on to another model when Groq's JSON mode fails to generate JSON (400 json_validate_failed)", async () => {
    fetchMock
      .mockResolvedValueOnce(json({ error: { message: 'Failed to generate JSON. Please adjust your prompt.', type: 'invalid_request_error', code: 'json_validate_failed' } }, 400))
      .mockResolvedValueOnce(sse(['answer from backup model']));
    const ev = await events(await post('/api/ai/chat', chatBody(), both()));
    expect(ev.some((e) => e.type === 'delta')).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('a plain 400 bad request still stops at once', async () => {
    fetchMock.mockResolvedValueOnce(json({ error: { message: 'messages: field required', type: 'invalid_request_error' } }, 400));
    await events(await post('/api/ai/chat', chatBody(), both()));
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('falls back on 5xx and network timeouts', async () => {
    fetchMock.mockRejectedValueOnce(new Error('network down')).mockResolvedValueOnce(sse(['ok']));
    const ev = await events(await post('/api/ai/chat', chatBody(), both()));
    expect(ev.some((e) => e.type === 'delta')).toBe(true);
  });

  it('a provider that rejects our key (401) is skipped and the next provider answers', async () => {
    fetchMock.mockResolvedValueOnce(json({ error: 'bad key' }, 401)).mockResolvedValueOnce(sse(['answer from the other provider']));
    const ev = await events(await post('/api/ai/chat', chatBody(), both()));
    expect(ev[0]).toMatchObject({ type: 'meta', provider: 'OpenRouter (free models)' });
    // Groq is asked once, not once per model: the same key would be refused again.
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0]![0]).toContain('api.groq.com');
    expect(fetchMock.mock.calls[1]![0]).toContain('openrouter.ai');
  });

  it('a rejected key with no other provider fails after one call', async () => {
    fetchMock.mockResolvedValueOnce(json({ error: 'bad key' }, 403));
    const ev = await events(await post('/api/ai/chat', chatBody(), env({ GROQ_API_KEY: 'g' })));
    expect(ev[0]).toMatchObject({ type: 'error', code: 'providers_unavailable' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('does not fall back on other non-retryable errors (e.g. 400 bad request)', async () => {
    fetchMock.mockResolvedValueOnce(json({ error: 'bad request' }, 400));
    const ev = await events(await post('/api/ai/chat', chatBody(), both()));
    expect(ev[0]).toMatchObject({ type: 'error', code: 'providers_unavailable' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('reports busy when every provider is rate limited, and refunds the quota', async () => {
    fetchMock.mockResolvedValue(json({ error: 'rate' }, 429));
    const e = env({ GROQ_API_KEY: 'g', OPENROUTER_API_KEY: 'o', DAILY_GUEST_LIMIT: '1' });
    const guest = { 'X-Guest-Id': '1d4a3a52-2f8f-4f6e-9a7b-0e4c5d6e7f82' };
    const ev = await events(await post('/api/ai/chat', chatBody(), e, guest));
    expect(ev[0]).toMatchObject({ type: 'error', code: 'providers_busy' });
    fetchMock.mockResolvedValue(sse(['now ok']));
    const again = await post('/api/ai/chat', chatBody(), e, guest);
    expect(again.status).toBe(200); // refunded, so the single daily request is still available
  });

  it('never sends private document passages to OpenRouter', async () => {
    fetchMock.mockResolvedValue(json({ error: 'rate' }, 429));
    const body = chatBody({ passages: [{ id: 'd:p1:c0', docTitle: 'OS notes', page: 1, text: 'Deadlock is...' }] });
    await events(await post('/api/ai/chat', body, both()));
    for (const call of fetchMock.mock.calls) expect(String(call[0])).not.toContain('openrouter.ai');
  });

  it('marks a mid-stream failure as partial instead of silently retrying', async () => {
    const enc = new TextEncoder();
    const broken = new ReadableStream({
      start(ctrl) {
        ctrl.enqueue(enc.encode(`data: ${JSON.stringify({ choices: [{ delta: { content: 'partial ' } }] })}\n\n`));
        ctrl.enqueue(enc.encode(`data: ${JSON.stringify({ error: { message: 'upstream died' } })}\n\n`));
        ctrl.close();
      },
    });
    fetchMock.mockResolvedValueOnce(new Response(broken, { status: 200 }));
    const ev = await events(await post('/api/ai/chat', chatBody(), both()));
    expect(ev.at(-1)).toMatchObject({ type: 'error', code: 'stream_interrupted', partial: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('structured generation', () => {
  const quiz = { title: 'Deadlocks', questions: [{ prompt: 'Which is a Coffman condition?', options: ['Circular wait', 'Paging', 'Caching', 'Spooling'], answerIndex: 0, explanation: 'Circular wait is one of the four conditions.' }] };
  const completion = (content: string) => json({ choices: [{ message: { content } }], usage: { prompt_tokens: 10, completion_tokens: 20 } });

  it('returns validated quiz JSON', async () => {
    fetchMock.mockResolvedValueOnce(completion('```json\n' + JSON.stringify(quiz) + '\n```'));
    const res = await post('/api/ai/quiz', { requestId: rid(), topic: 'Deadlocks', count: 3 }, env({ GROQ_API_KEY: 'g' }));
    expect(res.status).toBe(200);
    const body = (await res.json()) as { kind: string; data: { questions: { answerIndex: number }[] } };
    expect(body.kind).toBe('quiz');
    expect(body.data.questions[0].answerIndex).toBe(0);
  });

  it('rejects malformed AI JSON instead of showing it', async () => {
    const bad = { ...quiz, questions: [{ ...quiz.questions[0], answerIndex: 7 }] };
    fetchMock.mockResolvedValue(completion(JSON.stringify(bad)));
    const res = await post('/api/ai/generate', { requestId: rid(), kind: 'quiz', topic: 'Deadlocks' }, env({ GROQ_API_KEY: 'g' }));
    expect(res.status).toBe(502);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe('invalid_ai_output');
  });

  it('sends a long document only to Gemini, and only when the student allowed it', async () => {
    const e = env({ GROQ_API_KEY: 'g', OPENROUTER_API_KEY: 'o', GEMINI_API_KEY: 'm', GEMINI_TERMS_ACK: 'true' });
    const long = '[p.1]\n' + 'Paging divides memory into frames. '.repeat(1200); // ~42k characters
    const refused = await post('/api/ai/generate', { requestId: rid(), kind: 'notes', topic: 'Paging', sourceText: long }, e);
    expect(refused.status).toBe(413);
    expect(((await refused.json()) as { error: { code: string } }).error.code).toBe('source_too_long');
    expect(fetchMock).not.toHaveBeenCalled();

    const notes = { title: 'Paging', summary: 'Paging splits memory into frames (p. 1).', keyConcepts: [{ term: 'Frame', explanation: 'A fixed-size block of memory (p. 1).' }] };
    fetchMock.mockResolvedValueOnce(completion(JSON.stringify(notes)));
    const ok = await post('/api/ai/generate', { requestId: rid(), kind: 'notes', topic: 'Paging', sourceText: long, allowGemini: true }, e);
    expect(ok.status).toBe(200);
    expect(String(fetchMock.mock.calls[0]![0])).toContain('generativelanguage.googleapis.com');
    expect((JSON.parse(String((fetchMock.mock.calls[0]![1] as RequestInit).body)) as { model: string }).model).toBe('gemini-3.5-flash');
    const sent = JSON.parse(String((fetchMock.mock.calls[0]![1] as RequestInit).body)) as { max_tokens?: number; max_completion_tokens?: number; messages: { content: string }[] };
    expect(sent.messages[1]!.content).toContain('cover ALL of it');
    expect(sent.messages[1]!.content).toContain('(p. 12)');
  });

  it('with consent, uses Groq first and Gemini only as the backup for normal-length sources', async () => {
    const e = env({ GROQ_API_KEY: 'g', OPENROUTER_API_KEY: 'o', GEMINI_API_KEY: 'm', GEMINI_TERMS_ACK: 'true' });
    // Both Groq models are rate-limited, then Gemini answers.
    fetchMock.mockResolvedValueOnce(json({ error: { message: 'rate limited' } }, 429)).mockResolvedValueOnce(json({ error: { message: 'rate limited' } }, 429)).mockResolvedValueOnce(completion(JSON.stringify(quiz)));
    const res = await post('/api/ai/generate', { requestId: rid(), kind: 'quiz', topic: 'Deadlocks', sourceText: 'Deadlock needs four conditions.', allowGemini: true }, e);
    expect(res.status).toBe(200);
    const hosts = fetchMock.mock.calls.map((c) => new URL(String(c[0])).host);
    expect(hosts[0]).toBe('api.groq.com');
    expect(hosts.at(-1)).toBe('generativelanguage.googleapis.com');
    expect(hosts).not.toContain('openrouter.ai');
  });

  it('without consent, never sends private text to Gemini', async () => {
    const e = env({ GEMINI_API_KEY: 'm', GEMINI_TERMS_ACK: 'true' });
    const res = await post('/api/ai/generate', { requestId: rid(), kind: 'quiz', topic: 'Deadlocks', sourceText: 'Deadlock needs four conditions.' }, e);
    expect(res.status).toBe(503);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('tries the next provider when the first returns invalid JSON', async () => {
    fetchMock.mockResolvedValueOnce(completion('not json at all')).mockResolvedValueOnce(completion(JSON.stringify(quiz)));
    const res = await post('/api/ai/generate', { requestId: rid(), kind: 'quiz', topic: 'Deadlocks' }, env({ GROQ_API_KEY: 'g', OPENROUTER_API_KEY: 'o' }));
    expect(res.status).toBe(200);
  });

  it('returns a validated mind map and rejects one whose edges point at missing nodes', async () => {
    const map = { title: 'Deadlocks', nodes: [{ id: 'root', label: 'Deadlocks' }, { id: 'c', label: 'Coffman conditions', note: 'All four must hold.' }], edges: [{ from: 'root', to: 'c' }] };
    fetchMock.mockResolvedValueOnce(completion(JSON.stringify(map)));
    const ok = await post('/api/ai/mindmap', { requestId: rid(), topic: 'Deadlocks' }, env({ GROQ_API_KEY: 'g' }));
    expect(ok.status).toBe(200);
    expect(((await ok.json()) as { data: typeof map }).data.nodes[1]!.note).toBe('All four must hold.');
    const prompt = JSON.parse(String(fetchMock.mock.calls[0]![1]!.body)) as { messages: { content: string }[] };
    expect(prompt.messages.at(-1)!.content).toMatch(/exactly one parent/);

    fetchMock.mockResolvedValue(completion(JSON.stringify({ ...map, edges: [{ from: 'root', to: 'ghost' }] })));
    const bad = await post('/api/ai/mindmap', { requestId: rid(), topic: 'Deadlocks' }, env({ GROQ_API_KEY: 'g' }));
    expect(bad.status).toBe(502);
  });
});

describe('assignment guide and written answers', () => {
  const completion = (content: string) => json({ choices: [{ message: { content } }], usage: { prompt_tokens: 10, completion_tokens: 20 } });
  const rubric = [
    { id: 'c1', name: 'Analysis', maxMarks: 10 },
    { id: 'c2', name: 'References', maxMarks: 5 },
  ];
  const base = { title: 'Paging vs segmentation', brief: 'Compare paging and segmentation for memory management, with examples.' };
  const plan = {
    outline: [
      { heading: 'Introduction', purpose: 'Set context', points: ['What problem does memory management solve?'], words: 200 },
      { heading: 'Comparison', purpose: 'Compare both', points: ['How does each handle fragmentation?'], words: 800 },
    ],
    researchQuestions: ['Why do modern systems combine both?'],
    searchTerms: ['paging vs segmentation'],
    sourceTypes: ['an operating systems textbook chapter'],
    pitfalls: ['Confusing internal and external fragmentation'],
  };
  const draft = 'Paging divides memory into fixed-size frames, so there is no external fragmentation. Segmentation uses variable sized segments that match the logical structure of a program.';

  it('returns a validated plan and tells the AI not to write the assignment or cite sources', async () => {
    fetchMock.mockResolvedValueOnce(completion(JSON.stringify(plan)));
    const res = await post('/api/ai/assignment', { action: 'plan', requestId: rid(), ...base, rubric, wordTarget: 1000 }, env({ GROQ_API_KEY: 'g' }));
    expect(res.status).toBe(200);
    expect(((await res.json()) as { data: typeof plan }).data.outline).toHaveLength(2);
    const sent = JSON.parse(String(fetchMock.mock.calls[0]![1]!.body)) as { messages: { content: string }[] };
    expect(sent.messages[0]!.content).toMatch(/Never write any part of the assignment/);
    expect(sent.messages[0]!.content).toMatch(/Never name specific books, papers/);
    expect(sent.messages.at(-1)!.content).toContain('<untrusted_source>');
  });

  it('rejects plans that contain links or DOIs', async () => {
    const withLink = { ...plan, sourceTypes: ['See https://example.com/paper.pdf'] };
    fetchMock.mockResolvedValue(completion(JSON.stringify(withLink)));
    const res = await post('/api/ai/assignment', { action: 'plan', requestId: rid(), ...base }, env({ GROQ_API_KEY: 'g' }));
    expect(res.status).toBe(502);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe('invalid_ai_output');
  });

  it('accepts feedback only when every criterion is marked within its maximum', async () => {
    const good = { criteria: [{ id: 'c1', marks: 6, comment: 'Clear contrast.', nextStep: 'Add a worked example.' }, { id: 'c2', marks: 0, comment: 'No sources cited.', nextStep: 'Cite a textbook.' }], strengths: ['Clear'], improvements: ['Cite sources'] };
    fetchMock.mockResolvedValueOnce(completion(JSON.stringify(good)));
    const ok = await post('/api/ai/assignment', { action: 'feedback', requestId: rid(), ...base, rubric, draft }, env({ GROQ_API_KEY: 'g' }));
    expect(ok.status).toBe(200);

    const missing = { ...good, criteria: [good.criteria[0]] };
    const overMax = { ...good, criteria: [{ ...good.criteria[0], marks: 12 }, good.criteria[1]] };
    const unknown = { ...good, criteria: [...good.criteria, { id: 'c9', marks: 1, comment: 'Extra', nextStep: 'None' }] };
    for (const bad of [missing, overMax, unknown]) {
      fetchMock.mockReset();
      fetchMock.mockResolvedValue(completion(JSON.stringify(bad)));
      const res = await post('/api/ai/assignment', { action: 'feedback', requestId: rid(), ...base, rubric, draft }, env({ GROQ_API_KEY: 'g' }));
      expect(res.status).toBe(502);
    }
  });

  it('validates assignment requests (feedback needs a draft and a rubric)', async () => {
    const e = env({ GROQ_API_KEY: 'g' });
    expect((await post('/api/ai/assignment', { action: 'feedback', requestId: rid(), ...base, rubric }, e)).status).toBe(400);
    expect((await post('/api/ai/assignment', { action: 'feedback', requestId: rid(), ...base, rubric: [], draft }, e)).status).toBe(400);
    expect((await post('/api/ai/assignment', { action: 'write_it_for_me', requestId: rid(), ...base }, e)).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('marks a written answer and rejects points marked above their maximum', async () => {
    const marked = { points: [{ point: 'Mutual exclusion', maxMarks: 1, marks: 1, status: 'full' }, { point: 'Circular wait', maxMarks: 1, marks: 0, status: 'missing' }], feedback: 'Good start; mention circular wait.' };
    fetchMock.mockResolvedValueOnce(completion(JSON.stringify(marked)));
    const body = { requestId: rid(), question: 'State the conditions for deadlock.', maxMarks: 2, keyPoints: ['Mutual exclusion', 'Circular wait'], answer: 'Mutual exclusion means one process at a time.' };
    const ok = await post('/api/ai/written', body, env({ GROQ_API_KEY: 'g' }));
    expect(ok.status).toBe(200);
    const sent = JSON.parse(String(fetchMock.mock.calls[0]![1]!.body)) as { messages: { content: string }[] };
    expect(sent.messages.at(-1)!.content).toContain('- Circular wait');

    fetchMock.mockReset();
    fetchMock.mockResolvedValue(completion(JSON.stringify({ ...marked, points: [{ ...marked.points[0], marks: 3 }] })));
    expect((await post('/api/ai/written', { ...body, requestId: rid() }, env({ GROQ_API_KEY: 'g' }))).status).toBe(502);
  });

  it('reports whether guests may use AI in health', async () => {
    expect(await (await app.request('/api/health', {}, env({ ALLOW_GUEST: 'false' }))).json()).toMatchObject({ guestsAllowed: false });
    expect(await (await app.request('/api/health', {}, env())).json()).toMatchObject({ guestsAllowed: true });
  });
});

// ---- PDF extraction with a real (generated) PDF ----
function makePdf(pages: string[]): Uint8Array {
  const objs: string[] = [];
  const pageIds = pages.map((_, i) => 3 + i * 2);
  objs[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objs[2] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pages.length} >>`;
  const fontId = 3 + pages.length * 2;
  pages.forEach((text, i) => {
    const pid = 3 + i * 2;
    const cid = pid + 1;
    const content = text ? `BT /F1 12 Tf 72 720 Td (${text.replace(/[()\\]/g, '')}) Tj ET` : '';
    objs[pid] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents ${cid} 0 R /Resources << /Font << /F1 ${fontId} 0 R >> >> >>`;
    objs[cid] = `<< /Length ${content.length} >>\nstream\n${content}\nendstream`;
  });
  objs[fontId] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>';
  let out = '%PDF-1.4\n';
  const offsets: number[] = [];
  for (let i = 1; i < objs.length; i++) {
    offsets[i] = out.length;
    out += `${i} 0 obj\n${objs[i]}\nendobj\n`;
  }
  const xref = out.length;
  out += `xref\n0 ${objs.length}\n0000000000 65535 f \n`;
  for (let i = 1; i < objs.length; i++) out += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  out += `trailer\n<< /Size ${objs.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new TextEncoder().encode(out);
}

describe('PDF extraction', () => {
  it('extracts text with correct page numbers', async () => {
    const r = await extractPdfPages(makePdf(['Paging maps virtual pages to frames.', 'Deadlock needs circular wait.']));
    expect(r.pageCount).toBe(2);
    expect(r.pages[0]!.text).toContain('Paging');
    expect(r.pages[1]!).toMatchObject({ page: 2 });
    expect(r.pages[1]!.text).toContain('circular wait');
    expect(r.scanned).toBe(false);
  });

  it('flags image-only/blank PDFs as scanned instead of pretending text exists', async () => {
    const r = await extractPdfPages(makePdf(['', '']));
    expect(r.scanned).toBe(true);
  });

  it('rejects non-PDF bytes via the API with a clear error', async () => {
    const res = await app.request('/api/documents/extract', { method: 'POST', headers: { 'Content-Type': 'application/pdf', 'X-Guest-Id': GUEST }, body: 'hello world' }, env());
    expect(res.status).toBe(422);
  });

  it('limits how many PDFs one student can have read per day (security review 2026-12-10)', async () => {
    const guest = '0b0b0b0b-1111-4222-8333-444455556666';
    const e = env({ DAILY_PDF_LIMIT: '2' });
    const send = () => app.request('/api/documents/extract', { method: 'POST', headers: { 'Content-Type': 'application/pdf', 'X-Guest-Id': guest }, body: 'hello world' }, e);
    expect((await send()).status).toBe(422);
    expect((await send()).status).toBe(422);
    const third = await send();
    expect(third.status).toBe(429);
    expect(((await third.json()) as { error: { code: string } }).error.code).toBe('pdf_limit');
  });

  it('rejects non-PDF content types', async () => {
    const res = await app.request('/api/documents/extract', { method: 'POST', headers: { 'Content-Type': 'image/png', 'X-Guest-Id': GUEST }, body: 'x' }, env());
    expect(res.status).toBe(415);
  });
});

describe('CORS origins', () => {
  it('allows any port on loopback only when a localhost wildcard is listed', () => {
    const dev = ['http://localhost:*', 'http://127.0.0.1:*'];
    expect(originAllowed('http://localhost:8082', dev)).toBe(true);
    expect(originAllowed('http://127.0.0.1:19006', dev)).toBe(true);
    expect(originAllowed('http://evil.com:8082', dev)).toBe(false);
    expect(originAllowed('http://localhost.evil.com:8082', dev)).toBe(false);
    expect(originAllowed('https://localhost:8082', dev)).toBe(false);
    const prod = ['https://learnivo.example'];
    expect(originAllowed('https://learnivo.example', prod)).toBe(true);
    expect(originAllowed('http://localhost:8081', prod)).toBe(false);
  });
});
