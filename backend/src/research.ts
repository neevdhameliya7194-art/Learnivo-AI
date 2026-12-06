/**
 * Scholarly search for "Research with citations": Crossref (no key) and OpenAlex (optional free
 * key). Only the search words are sent: no account, email or student details. Each index has a
 * short timeout; if one fails the other's results are still returned and the app is told which.
 */
import { fromCrossref, fromOpenAlex, mergeSources, RESEARCH_LIMITS, type ResearchSource } from '@learnivo/shared';
import type { Env } from './env';
import { intVar, supabaseServiceHeaders } from './env';

const UA = 'LearnivoResearch/0.1 (student study app)';
const TIMEOUT_MS = 8_000;

async function getJson(url: string, signal?: AbortSignal): Promise<unknown> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  const onAbort = () => ctl.abort();
  signal?.addEventListener('abort', onAbort);
  try {
    const res = await fetch(url, { headers: { Accept: 'application/json', 'User-Agent': UA }, signal: ctl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

export async function searchCrossref(query: string, fromYear: number | undefined, signal?: AbortSignal): Promise<ResearchSource[]> {
  const u = new URL('https://api.crossref.org/works');
  u.searchParams.set('query.bibliographic', query);
  u.searchParams.set('rows', String(RESEARCH_LIMITS.results));
  u.searchParams.set('select', 'DOI,title,author,issued,published,container-title,type,URL,abstract,is-referenced-by-count');
  // Scholarly works only: no datasets, components or retraction notices.
  const filters = ['type:journal-article', 'type:proceedings-article', 'type:book-chapter', 'type:book', 'type:posted-content', 'type:report'];
  if (fromYear) filters.push(`from-pub-date:${fromYear}`);
  u.searchParams.set('filter', filters.join(','));
  const j = (await getJson(u.toString(), signal)) as { message?: { items?: unknown[] } };
  return (j.message?.items ?? []).map(fromCrossref).filter((s): s is ResearchSource => !!s);
}

export async function searchOpenAlex(query: string, fromYear: number | undefined, apiKey: string | undefined, signal?: AbortSignal): Promise<ResearchSource[]> {
  const u = new URL('https://api.openalex.org/works');
  u.searchParams.set('search', query);
  u.searchParams.set('per_page', String(RESEARCH_LIMITS.results));
  u.searchParams.set('filter', ['is_retracted:false', fromYear ? `from_publication_date:${fromYear}-01-01` : ''].filter(Boolean).join(','));
  u.searchParams.set('select', 'id,doi,display_name,publication_year,authorships,primary_location,open_access,abstract_inverted_index,type,cited_by_count');
  if (apiKey) u.searchParams.set('api_key', apiKey);
  const j = (await getJson(u.toString(), signal)) as { results?: unknown[] };
  return (j.results ?? []).map(fromOpenAlex).filter((s): s is ResearchSource => !!s);
}

export async function searchScholarly(env: Env, query: string, fromYear: number | undefined, signal?: AbortSignal) {
  const [oa, cr] = await Promise.allSettled([searchOpenAlex(query, fromYear, env.OPENALEX_API_KEY, signal), searchCrossref(query, fromYear, signal)]);
  const indexes: Record<string, 'ok' | 'failed'> = { OpenAlex: oa.status === 'fulfilled' ? 'ok' : 'failed', Crossref: cr.status === 'fulfilled' ? 'ok' : 'failed' };
  const errors = [oa, cr].flatMap((r) => (r.status === 'rejected' ? [String(r.reason).slice(0, 80)] : []));
  const sources = mergeSources([oa.status === 'fulfilled' ? oa.value : [], cr.status === 'fulfilled' ? cr.value : []]);
  return { sources, indexes, errors };
}

// ---------- Daily search allowance (separate from AI quota) ----------

export interface ResearchQuota {
  consume(userKey: string, requestId: string, day: string, limit: number): Promise<{ allowed: boolean; used: number; reason?: string }>;
  refund(userKey: string, requestId: string, day: string): Promise<void>;
}

class MemoryResearchQuota implements ResearchQuota {
  private m = new Map<string, Set<string>>();
  async consume(userKey: string, requestId: string, day: string, limit: number) {
    const k = `${day}:${userKey}`;
    const set = this.m.get(k) ?? new Set<string>();
    if (set.has(requestId)) return { allowed: false, used: set.size, reason: 'duplicate' };
    if (set.size >= limit) return { allowed: false, used: set.size, reason: 'user_limit' };
    set.add(requestId);
    this.m.set(k, set);
    return { allowed: true, used: set.size };
  }
  async refund(userKey: string, requestId: string, day: string) {
    this.m.get(`${day}:${userKey}`)?.delete(requestId);
  }
}

class SupabaseResearchQuota implements ResearchQuota {
  constructor(
    private url: string,
    private key: string,
  ) {}
  private async rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
    const res = await fetch(`${this.url}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { ...supabaseServiceHeaders(this.key), 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
    if (!res.ok) throw new Error(`research quota rpc ${fn} failed: ${res.status}`);
    const text = await res.text();
    return (text ? JSON.parse(text) : null) as T;
  }
  async consume(userKey: string, requestId: string, day: string, limit: number) {
    return this.rpc<{ allowed: boolean; used: number }>('consume_research_quota', { p_user_key: userKey, p_request_id: requestId, p_day: day, p_user_limit: limit });
  }
  async refund(userKey: string, requestId: string, day: string) {
    await this.rpc('refund_research_quota', { p_user_key: userKey, p_request_id: requestId, p_day: day });
  }
}

const memory = new MemoryResearchQuota();

export function researchQuota(env: Env): ResearchQuota {
  return env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY ? new SupabaseResearchQuota(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY) : memory;
}

export function researchLimit(env: Env, isGuest: boolean): number {
  return isGuest ? intVar(env.DAILY_GUEST_RESEARCH_LIMIT, 15) : intVar(env.DAILY_RESEARCH_LIMIT, 40);
}
