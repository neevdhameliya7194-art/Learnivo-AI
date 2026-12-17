import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../src/app';
import type { Env } from '../src/env';
import { answerLanguageInstruction, applyAnswerLanguage, tokensForLanguage } from '../src/prompts/language';

const GUEST = '5b1e2c3d-4f5a-4b6c-8d7e-9f0a1b2c3d4e';
let counter = 0;
const rid = () => `lang-${Date.now()}-${counter++}`;
const env = (extra: Partial<Env> = {}): Env => ({ ALLOW_GUEST: 'true', DAILY_GUEST_LIMIT: '1000', DAILY_GLOBAL_LIMIT: '100000', PROVIDER_TIMEOUT_MS: '2000', GROQ_API_KEY: 'g', ...extra });
const post = (path: string, body: unknown, e: Env = env()) =>
  app.request(path, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Guest-Id': GUEST }, body: JSON.stringify(body) }, e);
const json = (obj: unknown, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json' } });
const completion = (content: string) => json({ choices: [{ message: { content } }], usage: { prompt_tokens: 10, completion_tokens: 20 } });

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

let fetchMock: ReturnType<typeof vi.fn>;
beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

const sent = (k = 0) => JSON.parse(String((fetchMock.mock.calls[k]![1] as RequestInit).body)) as { max_tokens?: number; messages: { role: string; content: string }[] };
const system = (k = 0) => sent(k).messages.find((m) => m.role === 'system')!.content;

const chat = (extra: Record<string, unknown> = {}) => ({ requestId: rid(), mode: 'quick', messages: [{ role: 'user', content: 'What is a deadlock?' }], ...extra });

describe('answer language instruction', () => {
  it('adds nothing for English or when unset', () => {
    expect(answerLanguageInstruction(undefined)).toBeNull();
    expect(answerLanguageInstruction('en')).toBeNull();
    const msgs = [{ role: 'system' as const, content: 'base' }];
    expect(applyAnswerLanguage(msgs, 'en')).toBe(msgs);
  });

  it('asks for Devanagari Hindi with English terms and standard notation', () => {
    const rule = answerLanguageInstruction('hi')!;
    expect(rule).toMatch(/Devanagari/);
    expect(rule).toMatch(/technical terms in English/i);
    expect(rule).toMatch(/formulas, units, symbols/);
  });

  it('asks for Roman-script Hinglish', () => {
    const rule = answerLanguageInstruction('hinglish')!;
    expect(rule).toMatch(/Roman \(English\) letters/);
    expect(rule).toMatch(/Do not use Devanagari/);
  });

  it('keeps JSON keys and fixed values in English for structured answers', () => {
    expect(answerLanguageInstruction('hi', { json: true })).toMatch(/every key in English/);
    expect(answerLanguageInstruction('hi')).not.toMatch(/every key in English/);
  });

  it('appends to the existing system message only', () => {
    const out = applyAnswerLanguage([{ role: 'system', content: 'base' }, { role: 'user', content: 'q' }], 'hinglish');
    expect(out).toHaveLength(2);
    expect(out[0]!.content).toMatch(/^base\nAnswer language: Hinglish/);
    expect(out[1]!.content).toBe('q');
  });

  it('gives Hindi answers more output tokens, within the cap', () => {
    expect(tokensForLanguage(2000, 'hi')).toBe(3000);
    expect(tokensForLanguage(2000, 'hinglish')).toBe(2000);
    expect(tokensForLanguage(12_000, 'hi')).toBe(16_000);
  });
});

describe('answerLanguage on AI routes', () => {
  it('chat: accepts Hindi, puts the instruction in the system prompt and allows longer answers', async () => {
    fetchMock.mockResolvedValue(sse(['डेडलॉक ', 'तब होता है…']));
    const res = await post('/api/ai/chat', chat({ answerLanguage: 'hi' }));
    expect(res.status).toBe(200);
    await res.text();
    expect(system()).toMatch(/Answer language: Hindi/);
    expect(sent().max_tokens).toBe(1350);
  });

  it('chat: English or no language leaves the prompt unchanged', async () => {
    fetchMock.mockImplementation(async () => sse(['ok']));
    await (await post('/api/ai/chat', chat({ answerLanguage: 'en' }))).text();
    await (await post('/api/ai/chat', chat())).text();
    expect(system(0)).not.toMatch(/Answer language/);
    expect(system(1)).toBe(system(0));
    expect(sent(0).max_tokens).toBe(900);
  });

  it('rejects an unknown language with 400 before any provider call', async () => {
    for (const bad of ['fr', 'HI', '', 7, null]) {
      const res = await post('/api/ai/chat', chat({ answerLanguage: bad }));
      expect(res.status).toBe(400);
      const body = (await res.json()) as { error: { code: string; message: string } };
      expect(body.error.code).toBe('invalid_request');
      expect(body.error.message).toMatch(/answerLanguage/);
    }
    const gen = await post('/api/ai/generate', { requestId: rid(), kind: 'quiz', topic: 'Paging', answerLanguage: 'tamil' });
    expect(gen.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('generate: Hinglish quiz keeps the JSON contract and still validates the answer', async () => {
    const quiz = {
      title: 'Paging quiz',
      questions: [0, 1, 2].map((i) => ({ prompt: `Paging mein page size ${i} ka kya role hai?`, options: ['A option', 'B option', 'C option', 'D option'], answerIndex: i, explanation: 'Kyunki frame aur page ka size same hota hai.', difficulty: 'easy' })),
    };
    fetchMock.mockResolvedValue(completion(JSON.stringify(quiz)));
    const res = await post('/api/ai/quiz', { requestId: rid(), topic: 'Paging', count: 3, answerLanguage: 'hinglish' });
    expect(res.status).toBe(200);
    expect(system()).toMatch(/Answer language: Hinglish/);
    expect(system()).toMatch(/every key in English/);
    const user = sent().messages.find((m) => m.role === 'user')!.content;
    expect(user).toMatch(/"answerIndex"/); // the JSON shape asked for is unchanged
  });

  it('code: the programming language field is untouched and the answer language is added', async () => {
    fetchMock.mockResolvedValue(sse(['ok']));
    const res = await post('/api/ai/code', { requestId: rid(), action: 'explain', language: 'python', code: 'print(1)', answerLanguage: 'hi' });
    expect(res.status).toBe(200);
    await res.text();
    expect(system()).toMatch(/Answer language: Hindi/);
    expect(sent().messages.at(-1)!.content).toMatch(/Language: python/);
  });

  it('doubt and assignment accept the field and keep quoted text untranslated', async () => {
    fetchMock.mockResolvedValue(completion('not json'));
    await post('/api/ai/doubt', { requestId: rid(), mode: 'solve', question: 'Find the current through a 6 ohm resistor at 12 V.', answerLanguage: 'hi' });
    expect(system(0)).toMatch(/"question" is copied exactly/);
    fetchMock.mockClear();
    const res = await post('/api/ai/assignment', { requestId: rid(), action: 'plan', title: 'Cloud computing', brief: 'Write a report on cloud service models and their trade-offs.', answerLanguage: 'hinglish' });
    expect(res.status).not.toBe(400);
    expect(system(0)).toMatch(/Answer language: Hinglish/);
    expect(system(0)).toMatch(/"evidence" quote is copied exactly/);
  });

  it('visualize: Hindi text, but search words stay English', async () => {
    fetchMock.mockImplementation(async () => completion('not json'));
    await post('/api/ai/visualize', { requestId: rid(), topic: 'four stroke engine', level: 'exam', answerLanguage: 'hi' });
    const call = fetchMock.mock.calls.findIndex((c) => String(c[0]).includes('groq'));
    expect(call).toBeGreaterThanOrEqual(0);
    expect(system(call)).toMatch(/Answer language: Hindi/);
    expect(system(call)).toMatch(/"modelQuery" and "videoQuery" stay in English/);
  });
});
