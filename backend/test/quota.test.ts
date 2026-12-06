import { afterEach, describe, expect, it, vi } from 'vitest';
import { SupabaseQuotaStore } from '../src/quota';

afterEach(() => vi.unstubAllGlobals());

describe('Supabase quota store', () => {
  it('treats the empty reply of a void function (refund) as success', async () => {
    const fetchMock = vi.fn(async () => new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetchMock);
    const store = new SupabaseQuotaStore('https://example.supabase.co', 'service-key');
    await expect(store.refund('u1', 'req-12345678', '2026-12-07')).resolves.toBeUndefined();
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://example.supabase.co/rest/v1/rpc/refund_ai_quota');
    expect(JSON.parse(String(init.body))).toEqual({ p_user_key: 'u1', p_request_id: 'req-12345678', p_day: '2026-12-07' });
  });

  it('still reads JSON replies and reports HTTP failures', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ allowed: true, used: 3 })));
    const store = new SupabaseQuotaStore('https://example.supabase.co', 'service-key');
    expect(await store.consume('u1', 'req-12345678', '2026-12-07', 40, 800)).toEqual({ allowed: true, reason: undefined, usedToday: 3, limit: 40 });
    vi.stubGlobal('fetch', vi.fn(async () => new Response('nope', { status: 500 })));
    await expect(store.refund('u1', 'req-12345678', '2026-12-07')).rejects.toThrow(/refund_ai_quota failed: 500/);
  });
});
