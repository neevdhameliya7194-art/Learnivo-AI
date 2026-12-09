import { supabaseServiceHeaders, type Env } from './env';

/**
 * Daily housekeeping (ADR-147), run by the Worker's free cron trigger (backend/wrangler.jsonc).
 * - Deletes AI usage counters older than 35 days, as PRIVACY.md promises (purge_old_ai_usage()).
 * - That real database work also keeps the free Supabase project active: free projects are
 *   paused after a week without activity, which would stop sign-in and sync.
 */
export async function dailyHousekeeping(env: Env, fetcher: typeof fetch = fetch): Promise<'ok' | 'skipped'> {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return 'skipped';
  const res = await fetcher(`${env.SUPABASE_URL}/rest/v1/rpc/purge_old_ai_usage`, {
    method: 'POST',
    headers: { ...supabaseServiceHeaders(env.SUPABASE_SERVICE_ROLE_KEY), 'Content-Type': 'application/json' },
    body: '{}',
  });
  if (!res.ok) throw new Error(`Daily housekeeping failed (HTTP ${res.status})`);
  return 'ok';
}
