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

  it('reads the length from the file header and refuses a recording longer than the time left, without sending it', async () => {
    // A real WAV header: 100 bytes per second of audio, so 400 s of audio is 40 kB.
    const longWav = (seconds: number, byteRate = 100) => {
      const data = seconds * byteRate;
      const b = new Uint8Array(44 + data);
      const v = new DataView(b.buffer);
      b.set([...'RIFF'].map((c) => c.charCodeAt(0)), 0);
      v.setUint32(4, 36 + data, true);
      b.set([...'WAVEfmt '].map((c) => c.charCodeAt(0)), 8);
      v.setUint32(16, 16, true);
      v.setUint16(20, 1, true);
      v.setUint16(22, 1, true);
      v.setUint32(24, byteRate, true);
      v.setUint32(28, byteRate, true);
      v.setUint16(32, 1, true);
      v.setUint16(34, 8, true);
      b.set([...'data'].map((c) => c.charCodeAt(0)), 36);
      v.setUint32(40, data, true);
      return b;
    };
    fetchMock.mockImplementation(async () => whisper(200));
    const g = guest();
    const e = env({ DAILY_GUEST_AUDIO_SECONDS: '300' });
    const tooLong = await post(`purpose=lecture&requestId=${rid()}`, longWav(400), e, g);
    expect(tooLong.status).toBe(413);
    const err = ((await tooLong.json()) as { error: { code: string; message: string } }).error;
    expect(err.code).toBe('audio_too_long');
    expect(err.message).toContain('7 min long');
    expect(err.message).toContain('5 min of speech to text left');
    expect(fetchMock).not.toHaveBeenCalled();
    // Nothing was held: a recording that fits still goes through in full.
    const fits = await post(`purpose=lecture&requestId=${rid()}`, longWav(200), e, g);
    expect(fits.status).toBe(200);
    expect(((await fits.json()) as { remainingSeconds: number }).remainingSeconds).toBe(100);
    // Spoken tutor questions are capped at 90 s by their header too.
    const longVoice = await post(`purpose=voice&requestId=${rid()}`, longWav(120, 20), e);
    expect(longVoice.status).toBe(413);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('refuses a reused request id, and holds the rest of the allowance while a recording is transcribed', async () => {
    const g = guest();
    const e = env({ DAILY_GUEST_AUDIO_SECONDS: '60' });
    const id = rid();
    fetchMock.mockImplementation(async () => whisper(4));
    expect((await post(`purpose=voice&requestId=${id}`, wav(), e, g)).status).toBe(200);
    const again = await post(`purpose=voice&requestId=${id}`, wav(), e, g);
    expect(again.status).toBe(409);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // While one upload is being transcribed, a second one sent at the same time is refused.
    let finish: (r: Response) => void = () => undefined;
    fetchMock.mockImplementationOnce(() => new Promise<Response>((resolve) => (finish = resolve)));
    const slow = post(`purpose=lecture&requestId=${rid()}`, wav(), e, g);
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    const parallel = await post(`purpose=lecture&requestId=${rid()}`, wav(), e, g);
    expect(parallel.status).toBe(429);
    finish(whisper(20));
    const done = (await (await slow).json()) as { remainingSeconds: number };
    expect(done.remainingSeconds).toBe(60 - 10 - 20); // settled to the real length, the rest is free again
    expect((await post(`purpose=voice&requestId=${rid()}`, wav(), e, g)).status).toBe(200);
  });

  it('keeps the transcript when recording the real length fails', async () => {
    const { audioQuota } = await import('../src/audio');
    const q = audioQuota(env());
    const spy = vi.spyOn(Object.getPrototypeOf(q), 'settle').mockRejectedValueOnce(new Error('db down'));
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    fetchMock.mockResolvedValue(whisper(5));
    const res = await post(`purpose=voice&requestId=${rid()}`, wav(), env());
    expect(res.status).toBe(200);
    expect(((await res.json()) as { text: string }).text).toBe('Today we study deadlocks.');
    expect(spy).toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  it('stops reading a voice upload at 3 MB', async () => {
    const res = await post(`purpose=voice&requestId=${rid()}`, wav(5 * 1024 * 1024), env());
    expect(res.status).toBe(413);
    expect(((await res.json()) as { error: { message: string } }).error.message).toMatch(/about a minute/);
    expect(fetchMock).not.toHaveBeenCalled();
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
