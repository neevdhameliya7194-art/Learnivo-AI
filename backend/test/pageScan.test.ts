import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../src/app';
import type { Env } from '../src/env';

const GUEST = '5a1e2c74-4b0b-4b8c-9c9d-2a6e7f8a9b07';
let counter = 0;
const rid = () => `scan-${Date.now()}-${counter++}`;
const env = (extra: Partial<Env> = {}): Env => ({ ALLOW_GUEST: 'true', DAILY_GUEST_LIMIT: '1000', DAILY_GLOBAL_LIMIT: '100000', PROVIDER_TIMEOUT_MS: '2000', ...extra });
const post = (body: unknown, e: Env) =>
  app.request('/api/ai/page-scan', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Guest-Id': GUEST }, body: JSON.stringify(body) }, e);
const json = (obj: unknown, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json' } });
const completion = (content: string) => json({ choices: [{ message: { content } }], usage: { prompt_tokens: 1100, completion_tokens: 600 } });

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...Array(200).fill(7)]).toString('base64');
const image = `data:image/png;base64,${PNG}`;
const page = { legible: true, text: "# Ohm's law\n\nThe current is $I = V/R$.", unclear: [], handwritten: false };

let fetchMock: ReturnType<typeof vi.fn>;
beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

const sentBody = () => JSON.parse(String((fetchMock.mock.calls[0]![1] as RequestInit).body)) as { model: string; max_tokens: number; messages: { role: string; content: unknown }[] };

describe('POST /api/ai/page-scan', () => {
  it('sends one page photo to the vision model and returns its text', async () => {
    fetchMock.mockResolvedValue(completion(JSON.stringify(page)));
    const res = await post({ requestId: rid(), image, page: 3 }, env({ GROQ_API_KEY: 'g', OPENROUTER_API_KEY: 'o' }));
    expect(res.status).toBe(200);
    expect(((await res.json()) as { data: typeof page }).data.text).toContain('$I = V/R$');
    expect(String(fetchMock.mock.calls[0]![0])).toContain('api.groq.com');
    const sent = sentBody();
    expect(sent.max_tokens).toBe(2000);
    const user = sent.messages.at(-1)!.content as { type: string; text?: string; image_url?: { url: string } }[];
    expect(user.find((p) => p.type === 'image_url')!.image_url!.url).toBe(image);
    expect(user.find((p) => p.type === 'text')!.text).toContain('page 3');
    expect(sent.messages[0]!.content).toMatch(/Do not summarise, correct/);
    expect(sent.messages[0]!.content).toMatch(/Never guess words or numbers/);
  });

  it('never sends a page to providers not approved for private material', async () => {
    const res = await post({ requestId: rid(), image, page: 1 }, env({ OPENROUTER_API_KEY: 'o' }));
    expect(res.status).toBe(503);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('accepts an honest "cannot read" but retries a "readable" page with no text', async () => {
    fetchMock.mockResolvedValue(completion(JSON.stringify({ legible: false, text: '', unclear: ['Too dark'] })));
    expect((await post({ requestId: rid(), image, page: 1 }, env({ GROQ_API_KEY: 'g' }))).status).toBe(200);
    fetchMock.mockReset();
    fetchMock.mockResolvedValueOnce(completion(JSON.stringify({ legible: true, text: '  ' }))).mockResolvedValueOnce(completion(JSON.stringify(page)));
    const res = await post({ requestId: rid(), image, page: 1 }, env({ GROQ_API_KEY: 'g' }));
    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('refuses non-images, bad page numbers and oversized uploads before any AI call', async () => {
    const pdf = Buffer.from('%PDF-1.7 ' + 'x'.repeat(100)).toString('base64');
    expect((await post({ requestId: rid(), image: `data:image/png;base64,${pdf}`, page: 1 }, env({ GROQ_API_KEY: 'g' }))).status).toBe(415);
    expect((await post({ requestId: rid(), image, page: 0 }, env({ GROQ_API_KEY: 'g' }))).status).toBe(400);
    expect((await post({ requestId: rid(), image, page: 21 }, env({ GROQ_API_KEY: 'g' }))).status).toBe(400);
    expect((await post({ requestId: rid(), image: `data:image/png;base64,${'A'.repeat(6 * 1024 * 1024)}`, page: 1 }, env({ GROQ_API_KEY: 'g' }))).status).toBe(413);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
