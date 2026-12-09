import { describe, expect, it, vi } from 'vitest';
import { dailyHousekeeping } from '../src/cron';
import worker from '../src/index';

describe('daily housekeeping', () => {
  it('skips when no database is configured', async () => {
    const f = vi.fn();
    expect(await dailyHousekeeping({}, f)).toBe('skipped');
    expect(f).not.toHaveBeenCalled();
  });

  it('runs the 35-day usage cleanup with the server key', async () => {
    const f = vi.fn(async () => new Response(null, { status: 204 }));
    expect(await dailyHousekeeping({ SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'k' }, f as unknown as typeof fetch)).toBe('ok');
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://x.supabase.co/rest/v1/rpc/purge_old_ai_usage');
    expect(init.method).toBe('POST');
  });

  it('reports a failure instead of hiding it', async () => {
    const f = vi.fn(async () => new Response('no', { status: 500 }));
    await expect(dailyHousekeeping({ SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'k' }, f as unknown as typeof fetch)).rejects.toThrow(/500/);
  });

  it('is wired to the Worker schedule', () => {
    const waits: Promise<unknown>[] = [];
    worker.scheduled({}, {}, { waitUntil: (p) => waits.push(p) });
    expect(waits).toHaveLength(1);
  });
});
