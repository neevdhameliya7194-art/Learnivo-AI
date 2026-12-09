import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { recordAiOutcome } from '../src/aiLog';
import { app } from '../src/app';
import type { Env } from '../src/env';

const GUEST = '7d4a3a52-2f8f-4f6e-9a7b-0e4c5d6e7f81';
const SUPA = 'https://example.supabase.co';
const KEY = 'sb_secret_test';

let counter = 0;
const rid = () => `log-${Date.now()}-${counter++}`;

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
const json = (obj: unknown, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json' } });

let fetchMock: ReturnType<typeof vi.fn>;
/** What the provider answers; the database calls are answered by the mock itself. */
let provider: () => Response;
const logged = () => fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/rest/v1/rpc/log_ai_request')).map(([, init]) => JSON.parse((init as RequestInit).body as string) as Record<string, unknown>);

beforeEach(() => {
  provider = () => sse(['A deadlock ', 'is a cycle of waiting.']);
  fetchMock = vi.fn(async (url: string | URL) => {
    const u = String(url);
    if (u.includes('/rest/v1/rpc/consume_ai_quota')) return json({ allowed: true, used: 1 });
    if (u.includes('/rest/v1/rpc/')) return new Response(null, { status: 204 });
    return provider();
  });
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

const env = (extra: Partial<Env> = {}): Env => ({ ALLOW_GUEST: 'true', DAILY_GUEST_LIMIT: '1000', DAILY_USER_LIMIT: '1000', DAILY_GLOBAL_LIMIT: '100000', PROVIDER_TIMEOUT_MS: '2000', GROQ_API_KEY: 'k', SUPABASE_URL: SUPA, SUPABASE_SERVICE_ROLE_KEY: KEY, ...extra });
const post = (path: string, body: unknown, e: Env) => app.request(path, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Guest-Id': GUEST }, body: JSON.stringify(body) }, e);
const chat = () => ({ requestId: rid(), mode: 'quick', messages: [{ role: 'user', content: 'What is a deadlock? My roll number is 21CS042.' }] });

describe('recordAiOutcome', () => {
  it('does nothing when no database is configured', () => {
    recordAiOutcome({}, { requestId: 'r-12345678', route: '/api/ai/chat', status: 'ok', latencyMs: 10 });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('sends counts and names only, with the secret key in the header', () => {
    const deferred: Promise<unknown>[] = [];
    recordAiOutcome(env(), { requestId: 'r-12345678', route: '/api/ai/chat', provider: 'groq', model: 'llama-x', status: 'ok', latencyMs: 812.6, inputTokens: 40, outputTokens: 120 }, (w) => deferred.push(w));
    expect(deferred).toHaveLength(1);
    const [url, init] = fetchMock.mock.calls[0]! as [string, RequestInit];
    expect(url).toBe(`${SUPA}/rest/v1/rpc/log_ai_request`);
    expect((init.headers as Record<string, string>).apikey).toBe(KEY);
    expect(JSON.parse(init.body as string)).toEqual({ p_request_id: 'r-12345678', p_route: '/api/ai/chat', p_provider: 'groq', p_model: 'llama-x', p_status: 'ok', p_latency_ms: 813, p_input_tokens: 40, p_output_tokens: 120 });
  });

  it('never throws, whatever the database or the runtime does', async () => {
    fetchMock.mockRejectedValueOnce(new Error('network down'));
    const deferred: Promise<unknown>[] = [];
    expect(() => recordAiOutcome(env(), { requestId: 'r-12345678', route: 'x', status: 'failed', latencyMs: Number.NaN }, (w) => deferred.push(w))).not.toThrow();
    await expect(deferred[0]).resolves.toBeUndefined();
    expect(() =>
      recordAiOutcome(env(), { requestId: 'r-12345678', route: 'x', status: 'ok', latencyMs: 5 }, () => {
        throw new Error('This context has no ExecutionContext');
      }),
    ).not.toThrow();
  });
});

describe('AI requests are recorded by outcome', () => {
  it('records a streamed answer as ok, without the question, the answer or the student', async () => {
    const res = await post('/api/ai/chat', chat(), env());
    expect(await res.text()).toContain('deadlock');
    const rows = logged();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ p_route: '/api/ai/chat', p_provider: 'groq', p_status: 'ok' });
    expect(Object.keys(rows[0]!).sort()).toEqual(['p_input_tokens', 'p_latency_ms', 'p_model', 'p_output_tokens', 'p_provider', 'p_request_id', 'p_route', 'p_status']);
    const sent = JSON.stringify(rows);
    expect(sent).not.toMatch(/deadlock|21CS042|cycle of waiting/i);
    expect(sent).not.toContain(GUEST);
  });

  it('records busy when every free provider is rate-limited', async () => {
    provider = () => json({ error: { message: 'rate limit' } }, 429);
    const res = await post('/api/ai/chat', chat(), env());
    expect(await res.text()).toContain('providers_busy');
    expect(logged().map((r) => [r.p_status, r.p_provider])).toEqual([['busy', null]]);
  });

  it('records failed when providers are down', async () => {
    provider = () => json({ error: { message: 'upstream' } }, 503);
    const res = await post('/api/ai/generate', { requestId: rid(), kind: 'notes', topic: 'Paging' }, env());
    expect(res.status).toBe(503);
    expect(logged().map((r) => [r.p_route, r.p_status])).toEqual([['generate:notes', 'failed']]);
  });

  it('records invalid when the output fails the quality checks, and ok with token counts when it passes', async () => {
    provider = () => json({ choices: [{ message: { content: 'not json at all' } }], usage: { prompt_tokens: 10, completion_tokens: 5 } });
    const bad = await post('/api/ai/generate', { requestId: rid(), kind: 'flashcards', topic: 'Paging' }, env());
    expect(bad.status).toBe(502);
    expect(logged().map((r) => r.p_status)).toEqual(['invalid']);

    const cards = { cards: [{ front: 'What is paging?', back: 'Fixed-size frames.' }, { front: 'What is a page fault?', back: 'A page is not in memory.' }, { front: 'What is thrashing?', back: 'Too much paging.' }] };
    provider = () => json({ choices: [{ message: { content: JSON.stringify(cards) } }], usage: { prompt_tokens: 30, completion_tokens: 60 } });
    const good = await post('/api/ai/generate', { requestId: rid(), kind: 'flashcards', topic: 'Paging' }, env());
    expect(good.status).toBe(200);
    expect(logged().at(-1)).toMatchObject({ p_route: 'generate:flashcards', p_status: 'ok', p_input_tokens: 30, p_output_tokens: 60 });
  });

  it('records nothing for a request refused before it reaches a provider', async () => {
    const res = await post('/api/ai/chat', { requestId: rid(), mode: 'quick', messages: [] }, env());
    expect(res.status).toBe(400);
    expect(logged()).toEqual([]);
  });
});
