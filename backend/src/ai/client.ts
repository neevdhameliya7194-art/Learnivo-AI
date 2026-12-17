/**
 * OpenAI-compatible chat client (Groq, OpenRouter and Gemini all expose this API).
 * Supports timeouts, cancellation and SSE streaming.
 */
import type { Candidate } from './providers';

export type LlmContentPart = { type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } };

export interface LlmMessage {
  role: 'system' | 'user' | 'assistant';
  /** Plain text, or text and images for vision models. */
  content: string | LlmContentPart[];
}

export class ProviderError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly retryable: boolean,
    readonly provider: string,
    /** Seconds the provider asked us to wait (HTTP Retry-After on a 429), when it said. */
    readonly retryAfterSec?: number,
  ) {
    super(message);
  }
}

export function isRetryableStatus(status: number): boolean {
  return status === 408 || status === 429 || status >= 500;
}

/**
 * Groq's JSON mode answers 400 "Failed to generate JSON" (json_validate_failed) when the model's own output
 * was not valid JSON. That is a failed generation, not a bad request, so the next model is tried.
 */
export function isFailedGeneration(status: number, detail: string): boolean {
  return status === 400 && /json_validate_failed|failed to generate json/i.test(detail);
}

/** Providers retire models often; a missing/retired model should move on to the next model, not fail the request. */
export function isModelUnavailable(status: number, detail: string): boolean {
  return status === 404 || ((status === 400 || status === 410) && /model_not_found|model_decommissioned|decommissioned|does not exist|no longer (?:supported|available)/i.test(detail));
}

function buildRequest(c: Candidate, messages: LlmMessage[], opts: { stream: boolean; maxTokens: number; json?: boolean; temperature?: number }): RequestInit & { url: string } {
  const body: Record<string, unknown> = {
    model: c.model,
    messages,
    stream: opts.stream,
    max_tokens: opts.maxTokens,
    temperature: opts.temperature ?? 0.4,
  };
  if (opts.json) body.response_format = { type: 'json_object' };
  return {
    url: `${c.provider.baseUrl}/chat/completions`,
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${c.provider.apiKey}`,
      ...(c.provider.extraHeaders ?? {}),
    },
    body: JSON.stringify(body),
  };
}

async function doFetch(c: Candidate, init: RequestInit & { url: string }, timeoutMs: number, signal?: AbortSignal): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(new Error('timeout')), timeoutMs);
  const onAbort = () => ctrl.abort(new Error('cancelled'));
  signal?.addEventListener('abort', onAbort);
  try {
    const { url, ...rest } = init;
    const res = await fetch(url, { ...rest, signal: ctrl.signal });
    if (!res.ok) {
      let detail = '';
      try {
        detail = (await res.text()).slice(0, 200);
      } catch {
        detail = '';
      }
      const retryAfter = Number(res.headers.get('retry-after'));
      throw new ProviderError(`${c.provider.id} HTTP ${res.status}${detail ? `: ${detail}` : ''}`, res.status, isRetryableStatus(res.status) || isModelUnavailable(res.status, detail) || isFailedGeneration(res.status, detail), c.provider.id, Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : undefined);
    }
    return res;
  } catch (e) {
    if (e instanceof ProviderError) throw e;
    if (signal?.aborted) throw new ProviderError('Request cancelled', 499, false, c.provider.id);
    const msg = e instanceof Error ? e.message : String(e);
    throw new ProviderError(`${c.provider.id} network/timeout: ${msg}`, 504, true, c.provider.id);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

export interface CompletionResult {
  text: string;
  promptTokens?: number;
  completionTokens?: number;
}

export async function complete(c: Candidate, messages: LlmMessage[], opts: { maxTokens: number; json?: boolean; timeoutMs: number; signal?: AbortSignal; temperature?: number }): Promise<CompletionResult> {
  const res = await doFetch(c, buildRequest(c, messages, { stream: false, maxTokens: opts.maxTokens, json: opts.json, temperature: opts.temperature }), opts.timeoutMs, opts.signal);
  const data = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
    usage?: { prompt_tokens?: number; completion_tokens?: number };
  };
  const text = data.choices?.[0]?.message?.content;
  if (typeof text !== 'string' || !text.trim()) throw new ProviderError(`${c.provider.id} returned an empty response`, 502, true, c.provider.id);
  return { text, promptTokens: data.usage?.prompt_tokens, completionTokens: data.usage?.completion_tokens };
}

/** Opens a streaming completion. Throws (retryably) before any token is produced if the provider fails. */
export async function openStream(c: Candidate, messages: LlmMessage[], opts: { maxTokens: number; timeoutMs: number; signal?: AbortSignal }): Promise<ReadableStream<Uint8Array>> {
  const res = await doFetch(c, buildRequest(c, messages, { stream: true, maxTokens: opts.maxTokens }), opts.timeoutMs, opts.signal);
  if (!res.body) throw new ProviderError(`${c.provider.id} returned no stream body`, 502, true, c.provider.id);
  return res.body;
}

/** Parse an OpenAI-style SSE stream into text deltas. Throws if the stream reports an error. */
export async function* parseSse(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let nl: number;
      while ((nl = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, nl).trim();
        buffer = buffer.slice(nl + 1);
        if (!line || line.startsWith(':') || !line.startsWith('data:')) continue;
        const payload = line.slice(5).trim();
        if (payload === '[DONE]') return;
        let json: { choices?: { delta?: { content?: string }; finish_reason?: string }[]; error?: { message?: string } };
        try {
          json = JSON.parse(payload);
        } catch {
          continue;
        }
        if (json.error) throw new Error(json.error.message ?? 'Provider stream error');
        const choice = json.choices?.[0];
        if (choice?.finish_reason === 'error') throw new Error('Provider stream ended with an error');
        const delta = choice?.delta?.content;
        if (delta) yield delta;
      }
    }
  } finally {
    reader.releaseLock();
  }
}
