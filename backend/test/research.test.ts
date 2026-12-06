import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../src/app';
import type { Env } from '../src/env';
import crossref from '../../packages/shared/test/fixtures/crossref-works.json';
import openalex from '../../packages/shared/test/fixtures/openalex-works.json';

const GUEST = '1b6d7a52-2f8f-4f6e-9a7b-0e4c5d6e7f81';
let counter = 0;
const rid = () => `res-${Date.now()}-${counter++}`;
const env = (extra: Partial<Env> = {}): Env => ({ ALLOW_GUEST: 'true', DAILY_GUEST_LIMIT: '1000', DAILY_GLOBAL_LIMIT: '100000', PROVIDER_TIMEOUT_MS: '2000', ...extra });
const post = (path: string, body: unknown, e: Env, guest = GUEST) => app.request(path, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Guest-Id': guest }, body: JSON.stringify(body) }, e);
const json = (obj: unknown, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json' } });
const completion = (content: string) => json({ choices: [{ message: { content } }], usage: { prompt_tokens: 10, completion_tokens: 20 } });
const urlOf = (call: unknown[]) => String(call[0] instanceof Request ? call[0].url : call[0]);

let fetchMock: ReturnType<typeof vi.fn>;
beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

/** Answers Crossref and OpenAlex from the recorded fixtures. */
function indexes(opts: { openalex?: 'ok' | 'fail'; crossref?: 'ok' | 'fail' } = {}) {
  fetchMock.mockImplementation(async (input: unknown) => {
    const u = String(input instanceof Request ? input.url : input);
    if (u.startsWith('https://api.openalex.org/')) return opts.openalex === 'fail' ? json({ error: 'budget' }, 429) : json(openalex);
    if (u.startsWith('https://api.crossref.org/')) return opts.crossref === 'fail' ? json({}, 503) : json(crossref);
    throw new Error(`unexpected fetch ${u}`);
  });
}

describe('research search', () => {
  it('merges Crossref and OpenAlex and sends only the search words', async () => {
    indexes();
    const res = await post('/api/research/search', { requestId: rid(), query: 'page replacement algorithms', fromYear: 2010 }, env({ OPENALEX_API_KEY: 'oa-key' }));
    expect(res.status).toBe(200);
    const body = (await res.json()) as { sources: { doi: string | null; foundIn: string[] }[]; indexes: Record<string, string>; remainingToday: number };
    expect(body.indexes).toEqual({ OpenAlex: 'ok', Crossref: 'ok' });
    expect(body.sources).toHaveLength(3);
    expect(body.sources.find((s) => s.doi === '10.7763/ijet.2011.v3.218')!.foundIn.sort()).toEqual(['Crossref', 'OpenAlex']);
    expect(body.remainingToday).toBe(14); // guests: 15 searches a day by default

    const urls = fetchMock.mock.calls.map(urlOf);
    const oa = new URL(urls.find((u) => u.includes('openalex'))!);
    const cr = new URL(urls.find((u) => u.includes('crossref'))!);
    expect(oa.searchParams.get('search')).toBe('page replacement algorithms');
    expect(oa.searchParams.get('filter')).toBe('is_retracted:false,from_publication_date:2010-01-01');
    expect(oa.searchParams.get('api_key')).toBe('oa-key');
    expect(cr.searchParams.get('query.bibliographic')).toBe('page replacement algorithms');
    expect(cr.searchParams.get('filter')).toContain('from-pub-date:2010');
    // Nothing identifying: no mailto, no guest id, no email anywhere in the outgoing requests.
    for (const call of fetchMock.mock.calls) {
      expect(urlOf(call)).not.toMatch(/mailto|@|1b6d7a52/);
      expect(JSON.stringify((call[1] as RequestInit | undefined)?.headers ?? {})).not.toMatch(/@|1b6d7a52/);
    }
  });

  it('still answers when one index fails, and says which', async () => {
    indexes({ openalex: 'fail' });
    const res = await post('/api/research/search', { requestId: rid(), query: 'page replacement' }, env());
    expect(res.status).toBe(200);
    const body = (await res.json()) as { sources: unknown[]; indexes: Record<string, string> };
    expect(body.indexes).toEqual({ OpenAlex: 'failed', Crossref: 'ok' });
    expect(body.sources).toHaveLength(2);
  });

  it('returns 502 and refunds the search when both indexes fail', async () => {
    indexes({ openalex: 'fail', crossref: 'fail' });
    const guest = '2b6d7a52-2f8f-4f6e-9a7b-0e4c5d6e7f82';
    const e = env({ DAILY_GUEST_RESEARCH_LIMIT: '1' });
    expect((await post('/api/research/search', { requestId: rid(), query: 'page replacement' }, e, guest)).status).toBe(502);
    indexes();
    // The failed search was refunded, so the single allowed search still works.
    expect((await post('/api/research/search', { requestId: rid(), query: 'page replacement' }, e, guest)).status).toBe(200);
    const third = await post('/api/research/search', { requestId: rid(), query: 'page replacement' }, e, guest);
    expect(third.status).toBe(429);
    expect(((await third.json()) as { error: { code: string } }).error.code).toBe('research_limit');
  });

  it('refuses a reused request id instead of searching again for free', async () => {
    indexes();
    const guest = '3b6d7a52-2f8f-4f6e-9a7b-0e4c5d6e7f83';
    const e = env({ DAILY_GUEST_RESEARCH_LIMIT: '1' });
    const id = rid();
    expect((await post('/api/research/search', { requestId: id, query: 'paging' }, e, guest)).status).toBe(200);
    const calls = fetchMock.mock.calls.length;
    const again = await post('/api/research/search', { requestId: id, query: 'paging' }, e, guest);
    expect(again.status).toBe(409);
    expect(((await again.json()) as { error: { code: string } }).error.code).toBe('duplicate_request');
    expect(fetchMock.mock.calls.length).toBe(calls);
  });

  it('rejects bad queries without calling anything', async () => {
    expect((await post('/api/research/search', { requestId: rid(), query: 'ab' }, env())).status).toBe(400);
    expect((await post('/api/research/search', { requestId: rid(), query: 'x'.repeat(201) }, env())).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('does not use AI quota', async () => {
    indexes();
    const res = await post('/api/research/search', { requestId: rid(), query: 'paging' }, env({ DAILY_GUEST_LIMIT: '0' }));
    expect(res.status).toBe(200);
  });
});

describe('research summary', () => {
  const sources = [
    { label: 'S1', title: 'A Comparison of Page Replacement Algorithms', year: 2011, authors: ['Amit Chavan'], abstract: 'A virtual memory system needs efficient page replacement algorithms.' },
    { label: 'S2', title: 'The LRU-K page replacement algorithm', year: 1993, authors: [], abstract: null },
  ];
  const good = { points: [{ text: 'Efficient page replacement matters for virtual memory.', sources: ['S1'], kind: 'source' }, { text: 'LRU-K may suit databases.', sources: ['S2'], kind: 'inference' }], gaps: ['No benchmarks'], nextSearches: ['clock page replacement'] };

  it('returns a validated summary and marks the sources as untrusted data', async () => {
    fetchMock.mockResolvedValueOnce(completion(JSON.stringify(good)));
    const res = await post('/api/ai/research', { requestId: rid(), question: 'Which page replacement algorithm is best?', sources }, env({ GROQ_API_KEY: 'g' }));
    expect(res.status).toBe(200);
    const sent = JSON.parse(String((fetchMock.mock.calls[0]![1] as RequestInit).body)) as { messages: { content: string }[] };
    expect(sent.messages[0]!.content).toMatch(/Use ONLY the sources below/);
    expect(sent.messages.at(-1)!.content).toContain('[S2] The LRU-K page replacement algorithm (1993)');
    expect(sent.messages.at(-1)!.content).toContain('no abstract available');
    expect(sent.messages.at(-1)!.content).toContain('<untrusted_source>');
  });

  it('rejects summaries citing sources that were not given, or with no grounded point', async () => {
    fetchMock.mockResolvedValue(completion(JSON.stringify({ ...good, points: [{ text: 'Invented support.', sources: ['S7'], kind: 'source' }] })));
    expect((await post('/api/ai/research', { requestId: rid(), question: 'Which page replacement algorithm is best?', sources }, env({ GROQ_API_KEY: 'g' }))).status).toBe(502);
    fetchMock.mockReset();
    fetchMock.mockResolvedValue(completion(JSON.stringify({ ...good, points: [{ text: 'Only my opinion here.', sources: [], kind: 'inference' }] })));
    expect((await post('/api/ai/research', { requestId: rid(), question: 'Which page replacement algorithm is best?', sources }, env({ GROQ_API_KEY: 'g' }))).status).toBe(502);
  });

  it('refuses duplicate labels and oversized requests', async () => {
    expect((await post('/api/ai/research', { requestId: rid(), question: 'Which is best?', sources: [sources[0], sources[0]] }, env({ GROQ_API_KEY: 'g' }))).status).toBe(400);
    const many = Array.from({ length: 9 }, (_, i) => ({ ...sources[0], label: `S${i + 1}` }));
    expect((await post('/api/ai/research', { requestId: rid(), question: 'Which is best?', sources: many }, env({ GROQ_API_KEY: 'g' }))).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
