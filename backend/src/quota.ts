/**
 * Fair-use quotas. Each requestId can be spent once: a repeated id is refused
 * ('duplicate') rather than served free, and a request can be refunded when every
 * provider failed.
 *
 * - MemoryQuotaStore: per-isolate counters for local development and tests.
 * - SupabaseQuotaStore: durable counters via the `consume_ai_quota` /
 *   `refund_ai_quota` SQL functions (supabase/migrations), used when configured.
 */
import type { Env } from './env';
import { intVar, supabaseServiceHeaders } from './env';

export interface QuotaDecision {
  allowed: boolean;
  reason?: 'user_limit' | 'global_limit' | 'duplicate';
  usedToday: number;
  limit: number;
}

export interface QuotaStore {
  consume(userKey: string, requestId: string, day: string, userLimit: number, globalLimit: number): Promise<QuotaDecision>;
  refund(userKey: string, requestId: string, day: string): Promise<void>;
  usage(userKey: string, day: string): Promise<number>;
}

export class MemoryQuotaStore implements QuotaStore {
  private users = new Map<string, Set<string>>();
  private global = new Map<string, number>();

  async consume(userKey: string, requestId: string, day: string, userLimit: number, globalLimit: number): Promise<QuotaDecision> {
    const k = `${day}:${userKey}`;
    const set = this.users.get(k) ?? new Set<string>();
    if (set.has(requestId)) return { allowed: false, reason: 'duplicate', usedToday: set.size, limit: userLimit };
    if (set.size >= userLimit) return { allowed: false, reason: 'user_limit', usedToday: set.size, limit: userLimit };
    const g = this.global.get(day) ?? 0;
    if (g >= globalLimit) return { allowed: false, reason: 'global_limit', usedToday: set.size, limit: userLimit };
    set.add(requestId);
    this.users.set(k, set);
    this.global.set(day, g + 1);
    return { allowed: true, usedToday: set.size, limit: userLimit };
  }

  async refund(userKey: string, requestId: string, day: string): Promise<void> {
    const set = this.users.get(`${day}:${userKey}`);
    if (set?.delete(requestId)) this.global.set(day, Math.max(0, (this.global.get(day) ?? 1) - 1));
  }

  async usage(userKey: string, day: string): Promise<number> {
    return this.users.get(`${day}:${userKey}`)?.size ?? 0;
  }
}

export class SupabaseQuotaStore implements QuotaStore {
  constructor(
    private url: string,
    private serviceKey: string,
  ) {}

  private async rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
    const res = await fetch(`${this.url}/rest/v1/rpc/${fn}`, {
      method: 'POST',
      headers: { ...supabaseServiceHeaders(this.serviceKey), 'Content-Type': 'application/json' },
      body: JSON.stringify(args),
    });
    if (!res.ok) throw new Error(`quota rpc ${fn} failed: ${res.status}`);
    // Functions that return void (refund_ai_quota) answer with an empty body.
    const text = await res.text();
    return (text ? JSON.parse(text) : null) as T;
  }

  async consume(userKey: string, requestId: string, day: string, userLimit: number, globalLimit: number): Promise<QuotaDecision> {
    const r = await this.rpc<{ allowed: boolean; reason?: string; used: number }>('consume_ai_quota', {
      p_user_key: userKey,
      p_request_id: requestId,
      p_day: day,
      p_user_limit: userLimit,
      p_global_limit: globalLimit,
    });
    return { allowed: r.allowed, reason: r.reason as QuotaDecision['reason'], usedToday: r.used, limit: userLimit };
  }

  async refund(userKey: string, requestId: string, day: string): Promise<void> {
    await this.rpc('refund_ai_quota', { p_user_key: userKey, p_request_id: requestId, p_day: day });
  }

  async usage(userKey: string, day: string): Promise<number> {
    return this.rpc<number>('ai_usage_today', { p_user_key: userKey, p_day: day });
  }
}

const memoryStore = new MemoryQuotaStore();

export function quotaStore(env: Env): QuotaStore {
  if (env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY) return new SupabaseQuotaStore(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);
  return memoryStore;
}

export function limitsFor(env: Env, isGuest: boolean): { user: number; global: number } {
  return {
    user: isGuest ? intVar(env.DAILY_GUEST_LIMIT, 15) : intVar(env.DAILY_USER_LIMIT, 40),
    global: intVar(env.DAILY_GLOBAL_LIMIT, 800),
  };
}

/** Quota day in UTC (providers reset daily; UTC keeps a single global boundary). */
export function quotaDay(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function nextResetIso(now = new Date()): string {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
  return d.toISOString();
}
