import type { Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';

export function apiError(c: Context, status: ContentfulStatusCode, code: string, message: string, extra: { retryAfterSeconds?: number } = {}) {
  const requestId = (c.get('requestId') as string | undefined) ?? undefined;
  if (extra.retryAfterSeconds) c.header('Retry-After', String(extra.retryAfterSeconds));
  return c.json({ error: { code, message, requestId, ...extra } }, status);
}

/** Structured log line without prompts, tokens or secrets. */
export function logEvent(event: Record<string, unknown>): void {
  console.log(JSON.stringify({ t: new Date().toISOString(), ...event }));
}
