/**
 * Live check of OpenRouter's free models through the real API routes. Skipped unless
 * LIVE_OPENROUTER=1 (run it with `npm run test:openrouter`), because it calls the internet and
 * uses a few free requests. The server is given ONLY the OpenRouter key, so nothing else can answer.
 * Sends two textbook questions; prints no key.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { app } from '../src/app';
import type { Env } from '../src/env';

const LIVE = process.env.LIVE_OPENROUTER === '1';
const vars = path.join(__dirname, '..', '.dev.vars');
const key = LIVE && fs.existsSync(vars) ? (fs.readFileSync(vars, 'utf8').split(/\r?\n/).find((l) => l.startsWith('OPENROUTER_API_KEY=')) ?? '').slice('OPENROUTER_API_KEY='.length).trim() : '';
const env: Env = { OPENROUTER_API_KEY: key, ALLOW_GUEST: 'true', PROVIDER_TIMEOUT_MS: '45000' };
const guest = crypto.randomUUID();
const post = (p: string, body: unknown) => app.request(p, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Guest-Id': guest }, body: JSON.stringify(body) }, env);
const events = async (res: Response) =>
  (await res.text())
    .split('\n')
    .filter((l) => l.startsWith('data:'))
    .map((l) => JSON.parse(l.slice(5).trim()) as Record<string, unknown>);

describe.skipIf(!LIVE || !key)('OpenRouter free models, live', () => {
  it('every default model is listed by OpenRouter at zero price', async () => {
    const list = (await (await fetch('https://openrouter.ai/api/v1/models')).json()) as { data: { id: string; pricing?: { prompt?: string; completion?: string } }[] };
    const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'ai', 'providers.ts'), 'utf8');
    const block = src.slice(src.indexOf('openrouter: {'), src.indexOf('};', src.indexOf('openrouter: {')));
    const ids = [...new Set([...block.matchAll(/"([^"\s]+:free)"/g)].map((m) => m[1]!))];
    expect(ids.length).toBeGreaterThan(0);
    for (const id of ids) {
      const model = list.data.find((m) => m.id === id);
      expect(model, `${id} is no longer offered`).toBeTruthy();
      expect(Number(model!.pricing?.prompt ?? 1), `${id} prompt price`).toBe(0);
      expect(Number(model!.pricing?.completion ?? 1), `${id} completion price`).toBe(0);
    }
  }, 30_000);

  it('answers a tutor question as a stream, labelled as OpenRouter', async () => {
    const res = await post('/api/ai/chat', { requestId: crypto.randomUUID(), mode: 'quick', messages: [{ role: 'user', content: 'In one sentence, what is a deadlock in an operating system?' }] });
    expect(res.status).toBe(200);
    const ev = await events(res);
    expect(ev[0]).toMatchObject({ type: 'meta', provider: 'OpenRouter (free models)' });
    expect(String(ev[0]!.model)).toMatch(/:free$/);
    const text = ev.filter((e) => e.type === 'delta').map((e) => String(e.text ?? '')).join('');
    expect(text.length).toBeGreaterThan(20);
    expect(text.toLowerCase()).toMatch(/wait|resource|block/);
    expect(ev.at(-1)).toMatchObject({ type: 'done' });
  }, 120_000);

  it('makes a quiz that passes validation', async () => {
    const res = await post('/api/ai/quiz', { requestId: crypto.randomUUID(), kind: 'quiz', topic: 'Binary search', count: 3 });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { meta: { provider: string; model: string }; data: { questions: { options: string[]; answerIndex: number; explanation: string }[] } };
    expect(body.meta.provider).toBe('OpenRouter (free models)');
    expect(body.meta.model).toMatch(/:free$/);
    expect(body.data.questions.length).toBeGreaterThanOrEqual(3);
    for (const q of body.data.questions) {
      expect(new Set(q.options).size).toBe(q.options.length);
      expect(q.options[q.answerIndex]).toBeTruthy();
      expect(q.explanation.length).toBeGreaterThan(5);
    }
  }, 180_000);

  it('never receives a private document: the request is refused instead', async () => {
    const res = await post('/api/ai/chat', {
      requestId: crypto.randomUUID(),
      mode: 'quick',
      messages: [{ role: 'user', content: 'Summarise this passage.' }],
      passages: [{ id: 'c1', docTitle: 'My notes', page: 1, text: 'Private lecture notes about paging.' }],
      privateSource: true,
    });
    const text = await res.text();
    expect(text).toContain('no_private_provider');
    expect(text).not.toContain('"type":"delta"');
  }, 30_000);
});
