/**
 * Routing with bounded fallback.
 * - Only retryable failures (429, 408, 5xx, timeout/network) move to the next candidate.
 * - At most MAX_ATTEMPTS (4) candidates are tried, with a short backoff between them. When a provider
 *   answers 429 with a short Retry-After (within `maxWaitSec`), the next try waits that long instead:
 *   a per-minute token limit clears in seconds, so waiting beats failing.
 * - A provider that rejects our key (401/403) is skipped for the rest of the request and the next
 *   provider is tried: one revoked key must not stop all AI. Other non-retryable errors stop at once.
 * - Streams fall back ONLY before the first token is sent, so a partial answer is
 *   never silently repeated by another model.
 */
import { complete, openStream, parseSse, ProviderError, type CompletionResult, type LlmMessage } from './client';
import type { Candidate } from './providers';

// Four, not three: a busy provider answers 429 within a second, and providers take turns (see eligibleCandidates).
export const MAX_ATTEMPTS = 4;

export interface AttemptLog {
  provider: string;
  model: string;
  status: number;
  latencyMs: number;
  error?: string;
}

export class NoProviderError extends Error {
  constructor(
    message: string,
    readonly attempts: AttemptLog[],
    readonly allRateLimited: boolean,
  ) {
    super(message);
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const keyRejected = (status: number) => status === 401 || status === 403;

export async function completeWithFallback(
  candidates: Candidate[],
  messages: LlmMessage[],
  opts: { maxTokens: number; json?: boolean; timeoutMs: number; signal?: AbortSignal; validate?: (text: string) => boolean; backoffMs?: number; temperature?: number; maxWaitSec?: number },
): Promise<{ result: CompletionResult; candidate: Candidate; attempts: AttemptLog[] }> {
  const attempts: AttemptLog[] = [];
  let waitMs = 0;
  const rejected = new Set<string>();
  let i = -1;
  for (const c of candidates) {
    if (rejected.has(c.provider.id)) continue;
    if (++i >= MAX_ATTEMPTS) break;
    if (i > 0) await sleep(Math.max(waitMs, (opts.backoffMs ?? 250) * i));
    if (opts.signal?.aborted) break;
    waitMs = 0;
    const started = Date.now();
    try {
      const result = await complete(c, messages, opts);
      if (opts.validate && !opts.validate(result.text)) {
        attempts.push({ provider: c.provider.id, model: c.model, status: 422, latencyMs: Date.now() - started, error: 'invalid structured output' });
        continue; // invalid JSON/schema: try another eligible model
      }
      attempts.push({ provider: c.provider.id, model: c.model, status: 200, latencyMs: Date.now() - started });
      return { result, candidate: c, attempts };
    } catch (e) {
      const pe = e instanceof ProviderError ? e : new ProviderError(String(e), 500, false, c.provider.id);
      attempts.push({ provider: c.provider.id, model: c.model, status: pe.status, latencyMs: Date.now() - started, error: pe.message.slice(0, 160) });
      if (keyRejected(pe.status)) {
        rejected.add(c.provider.id);
        continue;
      }
      if (!pe.retryable) break;
      if (pe.status === 429 && pe.retryAfterSec !== undefined && pe.retryAfterSec <= (opts.maxWaitSec ?? 0)) waitMs = Math.ceil(pe.retryAfterSec * 1000) + 250;
    }
  }
  throw new NoProviderError('All eligible AI providers failed', attempts, attempts.length > 0 && attempts.every((a) => a.status === 429));
}

export async function streamWithFallback(
  candidates: Candidate[],
  messages: LlmMessage[],
  opts: { maxTokens: number; timeoutMs: number; signal?: AbortSignal; backoffMs?: number },
): Promise<{ candidate: Candidate; tokens: AsyncGenerator<string>; attempts: AttemptLog[] }> {
  const attempts: AttemptLog[] = [];
  const rejected = new Set<string>();
  let i = -1;
  for (const c of candidates) {
    if (rejected.has(c.provider.id)) continue;
    if (++i >= MAX_ATTEMPTS) break;
    if (i > 0) await sleep((opts.backoffMs ?? 250) * i);
    const started = Date.now();
    try {
      const body = await openStream(c, messages, opts);
      const gen = parseSse(body);
      // Pull the first token here so failures before any output can still fall back.
      const first = await gen.next();
      attempts.push({ provider: c.provider.id, model: c.model, status: 200, latencyMs: Date.now() - started });
      async function* withFirst(): AsyncGenerator<string> {
        if (!first.done && first.value) yield first.value;
        yield* gen;
      }
      return { candidate: c, tokens: withFirst(), attempts };
    } catch (e) {
      const pe = e instanceof ProviderError ? e : new ProviderError(e instanceof Error ? e.message : String(e), 502, true, c.provider.id);
      attempts.push({ provider: c.provider.id, model: c.model, status: pe.status, latencyMs: Date.now() - started, error: pe.message.slice(0, 160) });
      if (keyRejected(pe.status)) {
        rejected.add(c.provider.id);
        continue;
      }
      if (!pe.retryable) break;
    }
  }
  throw new NoProviderError('All eligible AI providers failed', attempts, attempts.length > 0 && attempts.every((a) => a.status === 429));
}
