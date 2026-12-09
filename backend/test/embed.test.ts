import { describe, expect, it, vi } from 'vitest';
import { EMBED_LIMITS, decodeVector, similarity } from '@learnivo/shared';
import { app } from '../src/app';
import type { Env } from '../src/env';

let counter = 0;
const rid = () => `emb-${Date.now()}-${counter++}`;
const guest = () => crypto.randomUUID();
const env = (extra: Partial<Env> = {}): Env => ({ ALLOW_GUEST: 'true', ...extra });
const post = (body: unknown, e: Env, g: string) => app.request('/api/documents/embed', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Guest-Id': g }, body: JSON.stringify(body) }, e);
/** A fake model: a vector that depends only on the text's first letter. */
const vec = (t: string) => Array.from({ length: EMBED_LIMITS.dims }, (_, i) => Math.sin(i * (t.charCodeAt(0) % 7 + 1)));
const ai = (impl?: (model: string, input: { text: string[]; pooling?: string }) => unknown) => ({ run: vi.fn(async (model: string, input: Record<string, unknown>) => (impl ? impl(model, input as never) : { data: (input.text as string[]).map(vec) })) });

describe('document embeddings', () => {
  it('returns one compact vector per passage and stores nothing', async () => {
    const AI = ai();
    const res = await post({ requestId: rid(), kind: 'passage', texts: ['alpha passage', 'beta passage', 'alpha again'] }, env({ AI }), guest());
    expect(res.status).toBe(200);
    const body = (await res.json()) as { model: string; dims: number; vectors: string[]; remainingToday: number };
    expect(body.model).toBe('bge-small-en-v1.5');
    expect(body.dims).toBe(384);
    expect(body.remainingToday).toBe(29);
    const v = body.vectors.map((x) => decodeVector(x)!);
    expect(v.every((x) => x && x.length === 384)).toBe(true);
    expect(similarity(v[0]!, v[2]!)).toBeGreaterThan(0.99);
    expect(similarity(v[0]!, v[1]!)).toBeLessThan(0.9);
    expect(AI.run).toHaveBeenCalledWith('@cf/baai/bge-small-en-v1.5', { text: ['alpha passage', 'beta passage', 'alpha again'], pooling: 'cls' });
  });

  it('adds the retrieval instruction to questions only', async () => {
    const AI = ai();
    await post({ requestId: rid(), kind: 'query', texts: ['what is a deadlock?'] }, env({ AI }), guest());
    expect((AI.run.mock.calls[0]![1] as { text: string[] }).text).toEqual(['Represent this sentence for searching relevant passages: what is a deadlock?']);
  });

  it('says so when the server has no embedding service', async () => {
    const res = await post({ requestId: rid(), kind: 'passage', texts: ['x'] }, env(), guest());
    expect(res.status).toBe(503);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe('embed_unavailable');
  });

  it('refuses too many or too long passages before calling the model', async () => {
    const AI = ai();
    const g = guest();
    expect((await post({ requestId: rid(), kind: 'passage', texts: Array.from({ length: 33 }, () => 'x') }, env({ AI }), g)).status).toBe(400);
    expect((await post({ requestId: rid(), kind: 'passage', texts: ['y'.repeat(1501)] }, env({ AI }), g)).status).toBe(400);
    expect((await post({ requestId: rid(), kind: 'other', texts: ['x'] }, env({ AI }), g)).status).toBe(400);
    expect(AI.run).not.toHaveBeenCalled();
  });

  it('needs a signed-in student or an allowed guest', async () => {
    const res = await app.request('/api/documents/embed', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ requestId: rid(), kind: 'passage', texts: ['x'] }) }, env({ AI: ai(), ALLOW_GUEST: 'false' }));
    expect(res.status).toBe(401);
  });

  it('enforces the daily allowance per student and refuses a repeated request id', async () => {
    const AI = ai();
    const g = guest();
    const e = env({ AI, DAILY_GUEST_EMBED_LIMIT: '2' });
    const id = rid();
    expect((await post({ requestId: id, kind: 'passage', texts: ['a'] }, e, g)).status).toBe(200);
    expect((await post({ requestId: id, kind: 'passage', texts: ['a'] }, e, g)).status).toBe(409);
    expect((await post({ requestId: rid(), kind: 'passage', texts: ['a'] }, e, g)).status).toBe(200);
    const over = await post({ requestId: rid(), kind: 'passage', texts: ['a'] }, e, g);
    expect(over.status).toBe(429);
    expect(((await over.json()) as { error: { code: string } }).error.code).toBe('embed_limit');
    expect(over.headers.get('Retry-After')).toBeTruthy();
    expect(AI.run).toHaveBeenCalledTimes(2);
  });

  it('gives the allowance back when the model fails or answers with the wrong shape', async () => {
    const g = guest();
    const bad = env({ AI: ai(() => ({ data: [[1, 2, 3]] })), DAILY_GUEST_EMBED_LIMIT: '1' });
    const r1 = await post({ requestId: rid(), kind: 'passage', texts: ['a'] }, bad, g);
    expect(r1.status).toBe(502);
    const thrown = env({ AI: ai(() => { throw new Error('daily free allocation used'); }), DAILY_GUEST_EMBED_LIMIT: '1' });
    expect((await post({ requestId: rid(), kind: 'passage', texts: ['a'] }, thrown, g)).status).toBe(502);
    expect((await post({ requestId: rid(), kind: 'passage', texts: ['a'] }, env({ AI: ai(), DAILY_GUEST_EMBED_LIMIT: '1' }), g)).status).toBe(200);
  });

  it('health says whether search by meaning is available', async () => {
    expect(((await (await app.request('/api/health', {}, env({ AI: ai() }))).json()) as { meaningSearch: boolean }).meaningSearch).toBe(true);
    expect(((await (await app.request('/api/health', {}, env())).json()) as { meaningSearch: boolean }).meaningSearch).toBe(false);
  });
});
