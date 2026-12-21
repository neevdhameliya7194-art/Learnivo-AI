/**
 * Typed client for the Learnivo API (backend/). Uses expo/fetch, which supports
 * streaming response bodies on Android, iOS and web.
 */
import { fetch as expoFetch } from 'expo/fetch';
import { LIMITS, type ApiErrorBody, type ChatRequest, type CodeRequest, type GenerateRequest, type UsageStatus } from '@learnivo/shared';
import { apiBaseUrl } from './config';
import { getAccessToken } from './auth';
import { useDb } from '@/stores/db';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly status: number,
    readonly retryAfterSeconds?: number,
  ) {
    super(message);
  }
  /** True when AI simply isn't reachable/configured — callers should use offline tools. */
  get aiUnavailable(): boolean {
    return ['ai_not_configured', 'network_error', 'no_provider', 'no_private_provider', 'providers_unavailable', 'providers_busy', 'unauthorized'].includes(this.code) || this.status === 429;
  }
}

async function headers(extra: Record<string, string> = {}): Promise<Record<string, string>> {
  const h: Record<string, string> = { ...extra };
  const token = await getAccessToken();
  if (token) h.Authorization = `Bearer ${token}`;
  else h['X-Guest-Id'] = useDb.getState().settings.guestId;
  return h;
}

async function toApiError(res: Response): Promise<ApiError> {
  let body: Partial<ApiErrorBody> = {};
  try {
    body = (await res.json()) as ApiErrorBody;
  } catch {
    body = {};
  }
  return new ApiError(body.error?.message ?? `Request failed (${res.status})`, body.error?.code ?? 'http_error', res.status, body.error?.retryAfterSeconds);
}

function networkError(e: unknown): ApiError {
  if (e instanceof ApiError) return e;
  if (e instanceof Error && e.name === 'AbortError') return new ApiError('Cancelled', 'cancelled', 499);
  return new ApiError('Can’t reach the Learnivo server. Check your connection (or start the local server).', 'network_error', 0);
}

async function request(path: string, init: { method?: string; body?: BodyInit; headers?: Record<string, string>; signal?: AbortSignal; timeoutMs?: number }): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), init.timeoutMs ?? 60_000);
  const onAbort = () => ctrl.abort();
  init.signal?.addEventListener('abort', onAbort);
  try {
    const res = (await expoFetch(`${apiBaseUrl()}${path}`, {
      method: init.method ?? 'GET',
      headers: await headers(init.headers),
      body: init.body as never,
      signal: ctrl.signal,
    })) as unknown as Response;
    if (!res.ok) throw await toApiError(res);
    return res;
  } catch (e) {
    if (init.signal?.aborted) throw new ApiError('Cancelled', 'cancelled', 499);
    // Our own time limit ran out (the student did not stop it): say so, instead of "Cancelled".
    if (ctrl.signal.aborted && !(e instanceof ApiError)) throw new ApiError('The server took too long to answer. Please try again in a moment.', 'timeout', 504);
    throw networkError(e);
  } finally {
    clearTimeout(timer);
    init.signal?.removeEventListener('abort', onAbort);
  }
}

export interface Health {
  ok: boolean;
  aiConfigured: boolean;
  version: string;
  /** Missing on servers older than 2026-12-07. */
  guestsAllowed?: boolean;
  /** True when the server can prepare documents for search by meaning. */
  meaningSearch?: boolean;
}

export async function getHealth(): Promise<Health> {
  const res = await request('/api/health', { timeoutMs: 4000 });
  return (await res.json()) as Health;
}

export async function getUsage(): Promise<UsageStatus> {
  const res = await request('/api/usage', { timeoutMs: 6000 });
  return (await res.json()) as UsageStatus;
}

/** AI routes whose answers the student reads as prose: they get the student's answer language. */
const LANGUAGE_PATHS = new Set(['/api/ai/chat', '/api/ai/code', '/api/ai/generate', '/api/ai/notes', '/api/ai/quiz', '/api/ai/flashcards', '/api/ai/mindmap', '/api/ai/assignment', '/api/ai/visualize', '/api/ai/doubt']);

/**
 * Adds `answerLanguage` (Profile → AI answer language) to a request for an AI route that writes for
 * the student. English is the default, so nothing is added for it and those requests stay unchanged.
 */
export function withAnswerLanguage(path: string, body: unknown, language: 'en' | 'hi' | 'hinglish' | undefined): unknown {
  if (!language || language === 'en' || !LANGUAGE_PATHS.has(path)) return body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) return body;
  return { ...(body as Record<string, unknown>), answerLanguage: language };
}

const answerLanguage = () => useDb.getState().profile.aiLanguage;

export async function postJson<T>(path: string, body: unknown, signal?: AbortSignal, timeoutMs = 90_000): Promise<T> {
  const res = await request(path, { method: 'POST', body: JSON.stringify(withAnswerLanguage(path, body, answerLanguage())), headers: { 'Content-Type': 'application/json' }, signal, timeoutMs });
  return (await res.json()) as T;
}

export type StreamEvent =
  | { type: 'meta'; provider: string; model: string; requestId: string; remainingToday?: number }
  | { type: 'delta'; text: string }
  | { type: 'done'; latencyMs?: number }
  | { type: 'error'; code: string; message: string; partial?: boolean };

/** POST and consume a Server-Sent Events stream of JSON events. */
export async function streamPost(path: '/api/ai/chat' | '/api/ai/code', body: ChatRequest | CodeRequest, onEvent: (e: StreamEvent) => void, signal?: AbortSignal): Promise<void> {
  const res = await request(path, { method: 'POST', body: JSON.stringify(withAnswerLanguage(path, body, answerLanguage())), headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' }, signal, timeoutMs: 180_000 });
  const reader = res.body?.getReader();
  if (!reader) throw new ApiError('Streaming is not supported here.', 'no_stream', 0);
  const decoder = new TextDecoder();
  let buffer = '';
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let idx: number;
      while ((idx = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, idx).trim();
        buffer = buffer.slice(idx + 1);
        if (!line.startsWith('data:')) continue;
        let event: StreamEvent;
        try {
          event = JSON.parse(line.slice(5).trim()) as StreamEvent;
        } catch {
          continue; // ignore keep-alives / malformed lines
        }
        onEvent(event); // errors thrown by the handler must propagate
      }
    }
  } catch (e) {
    if (signal?.aborted) throw new ApiError('Cancelled', 'cancelled', 499);
    if (e instanceof ApiError) throw e;
    throw networkError(e);
  }
}

export async function generate<T>(req: GenerateRequest, signal?: AbortSignal): Promise<{ kind: string; data: T; meta: { provider: string; model: string; remainingToday?: number } }> {
  // A whole document can take Gemini a couple of minutes.
  return postJson('/api/ai/generate', req, signal, (req.sourceText?.length ?? 0) > LIMITS.sourceTextChars ? 170_000 : 90_000);
}

/** Sends raw bytes (for example audio) and reads a JSON reply. */
export async function postBytes<T>(path: string, bytes: Uint8Array, contentType: string, signal?: AbortSignal, timeoutMs = 120_000): Promise<T> {
  const res = await request(path, { method: 'POST', body: bytes as unknown as BodyInit, headers: { 'Content-Type': contentType }, signal, timeoutMs });
  return (await res.json()) as T;
}

export async function extractPdf(bytes: Uint8Array): Promise<{ pageCount: number; pages: { page: number; text: string }[]; scanned: boolean; totalChars: number }> {
  const res = await request('/api/documents/extract', { method: 'POST', body: bytes as unknown as BodyInit, headers: { 'Content-Type': 'application/pdf' }, timeoutMs: 120_000 });
  return (await res.json()) as { pageCount: number; pages: { page: number; text: string }[]; scanned: boolean; totalChars: number };
}

export async function deleteCloudAccount(): Promise<void> {
  await request('/api/account/delete', { method: 'POST', timeoutMs: 20_000 });
}
