import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../src/app';
import type { Env } from '../src/env';

let counter = 0;
const rid = () => `aud-${Date.now()}-${counter++}`;
const guest = () => `4e9a0d85-5c1c-4c9d-8d0e-${String(100000000000 + counter++).slice(-12)}`;
const env = (extra: Partial<Env> = {}): Env => ({ ALLOW_GUEST: 'true', DAILY_GUEST_LIMIT: '1000', DAILY_GLOBAL_LIMIT: '100000', PROVIDER_TIMEOUT_MS: '2000', GROQ_API_KEY: 'g', ...extra });
const wav = (bytes = 4096) => {
  const b = new Uint8Array(bytes);
  b.set([...'RIFF'].map((c) => c.charCodeAt(0)), 0);
  b.set([...'WAVE'].map((c) => c.charCodeAt(0)), 8);
  return b;
};
const post = (q: string, body: Uint8Array, e: Env, g = guest()) =>
  app.request(`/api/ai/transcribe?${q}`, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream', 'X-Guest-Id': g }, body: body as unknown as BodyInit }, e);
const whisper = (duration: number) =>
  new Response(JSON.stringify({ text: ' Today we study deadlocks. ', duration, language: 'English', segments: [{ start: 0, end: 2.76, text: ' Today we study deadlocks.' }, { start: 3.7, end: 2, text: 'bad' }] }), { status: 200, headers: { 'Content-Type': 'application/json' } });

let fetchMock: ReturnType<typeof vi.fn>;
beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

describe('POST /api/ai/transcribe', () => {
  it('sends the audio once to Groq Whisper and returns cleaned text and timestamps', async () => {
    fetchMock.mockResolvedValue(whisper(24.2));
    const res = await post(`purpose=lecture&requestId=${rid()}&language=en`, wav(), env());
    expect(res.status).toBe(200);
    const body = (await res.json()) as { text: string; durationSec: number; segments: unknown[]; remainingSeconds: number };
    expect(body).toMatchObject({ text: 'Today we study deadlocks.', durationSec: 24.2, segments: [{ start: 0, end: 2.8, text: 'Today we study deadlocks.' }], remainingSeconds: 300 - 25 });
    const [url, init] = fetchMock.mock.calls[0]! as [string, RequestInit];
    expect(url).toBe('https://api.groq.com/openai/v1/audio/transcriptions');
    const form = init.body as FormData;
    expect(form.get('model')).toBe('whisper-large-v3-turbo');
    expect(form.get('response_format')).toBe('verbose_json');
    expect(form.get('language')).toBe('en');
    expect((form.get('file') as File).name).toBe('audio.wav');
    expect((form.get('file') as File).size).toBe(4096);
  });

  it('counts audio seconds per student per day, at least 10 per request, and stops at the limit', async () => {
    const g = guest();
    fetchMock.mockImplementation(async () => whisper(3));
    const e = env({ DAILY_GUEST_AUDIO_SECONDS: '25' });
    const a = (await (await post(`purpose=voice&requestId=${rid()}`, wav(), e, g)).json()) as { remainingSeconds: number };
    expect(a.remainingSeconds).toBe(15);
    expect((await post(`purpose=voice&requestId=${rid()}`, wav(), e, g)).status).toBe(200);
    expect((await post(`purpose=voice&requestId=${rid()}`, wav(), e, g)).status).toBe(200); // 20 s used, still under 25
    const over = await post(`purpose=voice&requestId=${rid()}`, wav(), e, g);
    expect(over.status).toBe(429);
    expect(((await over.json()) as { error: { code: string } }).error.code).toBe('audio_limit');
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('does not count failed transcriptions', async () => {
    const g = guest();
    const e = env({ DAILY_GUEST_AUDIO_SECONDS: '10' });
    fetchMock.mockResolvedValueOnce(new Response('busy', { status: 429 }));
    const busy = await post(`purpose=voice&requestId=${rid()}`, wav(), e, g);
    expect(busy.status).toBe(429);
    expect(((await busy.json()) as { error: { code: string } }).error.code).toBe('providers_busy');
    fetchMock.mockResolvedValueOnce(whisper(5));
    expect((await post(`purpose=voice&requestId=${rid()}`, wav(), e, g)).status).toBe(200);
  });

  it('refuses non-audio, empty, oversized voice clips and bad parameters before calling Groq', async () => {
    const pdf = new TextEncoder().encode('%PDF-1.7 ' + 'x'.repeat(2000));
    expect((await post(`purpose=lecture&requestId=${rid()}`, pdf, env())).status).toBe(415);
    expect((await post(`purpose=lecture&requestId=${rid()}`, wav(100), env())).status).toBe(400);
    expect((await post(`purpose=voice&requestId=${rid()}`, wav(3 * 1024 * 1024 + 10), env())).status).toBe(413);
    expect((await post(`purpose=podcast&requestId=${rid()}`, wav(), env())).status).toBe(400);
    expect((await post(`purpose=voice&requestId=x`, wav(), env())).status).toBe(400);
    expect((await post(`purpose=voice&requestId=${rid()}&language=english`, wav(), env())).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('never sends audio anywhere when Groq is not configured', async () => {
    const res = await post(`purpose=voice&requestId=${rid()}`, wav(), env({ GROQ_API_KEY: undefined, OPENROUTER_API_KEY: 'o' }));
    expect(res.status).toBe(503);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
