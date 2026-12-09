/**
 * How each AI request ended, kept as counts for the "AI requests answered" figure (the product spec §5,
 * §10). A row holds the route, the provider and model, the outcome, the time taken and token
 * counts. It never holds the question, the answer, or who asked: there is no user column.
 */
import type { Env } from './env';
import { supabaseServiceHeaders } from './env';

/**
 * ok: an answer was returned. busy: every eligible free provider was rate-limited.
 * invalid: the output failed our checks on every provider. failed: providers errored or timed out.
 * interrupted: a streamed answer broke off part-way. stopped: the student cancelled.
 */
export type AiStatus = 'ok' | 'busy' | 'invalid' | 'failed' | 'interrupted' | 'stopped';

export interface AiOutcome {
  requestId: string;
  route: string;
  provider?: string | null;
  model?: string | null;
  status: AiStatus;
  latencyMs: number;
  inputTokens?: number;
  outputTokens?: number;
}

const whole = (n: number | undefined): number | null => (typeof n === 'number' && Number.isFinite(n) && n >= 0 ? Math.round(n) : null);

/**
 * Sends the outcome to the database when one is configured. Never throws and never delays the
 * answer: `defer` hands the work to the runtime to finish after the response (Workers waitUntil).
 */
export function recordAiOutcome(env: Env, o: AiOutcome, defer?: (work: Promise<unknown>) => void): void {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return;
  let work: Promise<unknown>;
  try {
    work = fetch(`${env.SUPABASE_URL}/rest/v1/rpc/log_ai_request`, {
      method: 'POST',
      headers: { ...supabaseServiceHeaders(env.SUPABASE_SERVICE_ROLE_KEY), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        p_request_id: o.requestId.slice(0, 64),
        p_route: o.route.slice(0, 60),
        p_provider: o.provider?.slice(0, 40) ?? null,
        p_model: o.model?.slice(0, 120) ?? null,
        p_status: o.status,
        p_latency_ms: whole(o.latencyMs) ?? 0,
        p_input_tokens: whole(o.inputTokens),
        p_output_tokens: whole(o.outputTokens),
      }),
    }).then(
      (res) => res.body?.cancel(),
      () => undefined,
    );
  } catch {
    return;
  }
  try {
    defer?.(work);
  } catch {
    // Not running in a Worker (tests, local Node): the request simply finishes on its own.
  }
}
