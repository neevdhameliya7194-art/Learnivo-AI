import { describe, expect, it } from 'vitest';
import { dnsParts, parseDns, solveDns } from '../src/dnscache';

const F = { ttlA: '300', ttlNs: '3600', ttlTld: '86400', rtt: '5 40 50 80', move: '' };
const run = (queries: string, o: Partial<typeof F> = {}) => {
  const p = parseDns({ queries, ...F, ...o });
  if (!p.values) throw new Error(p.error);
  return solveDns(p.values);
};

describe('DNS lookups with a cache', () => {
  it('starts lower down the more it remembers', () => {
    const r = run('0 www.learn.com; 60 www.learn.com; 100 mail.learn.com; 200 www.play.com; 300 www.learn.com; 400 www.learn.in');
    expect(r.rows.map((x) => x.steps.map((s) => s.server).join('>'))).toEqual(['root>tld>auth', '', 'auth', 'tld>auth', 'auth', 'root>tld>auth']);
    expect(r.rows.map((x) => x.ms)).toEqual([175, 5, 85, 135, 85, 175]);
    expect(r.asked).toEqual({ root: 2, tld: 3, auth: 5 });
    expect(r.average).toBeCloseTo(110, 9);
    expect(r.answer).toBe('1 of 6 lookups came straight from the cache. The average time is 110 ms instead of 175 ms.');
  });

  it('a record may be used until just before its time is up', () => {
    const r = run('0 a.com; 299 a.com; 300 a.com; 599 a.com; 600 a.com');
    expect(r.rows.map((x) => x.steps.length)).toEqual([3, 0, 1, 0, 1]);
    expect(r.rows[1]!.cache.find((x) => x.type === 'A')!.left).toBe(1);
  });

  it('gives an old address after a move until the TTL runs out', () => {
    const r = run('0 a.com; 100 a.com; 299 a.com; 300 a.com', { move: '50' });
    expect(r.rows.map((x) => x.stale)).toEqual([false, true, true, false]);
    expect(r.rows.map((x) => x.address)).toEqual(['192.0.2.10', '192.0.2.10', '192.0.2.10', '192.0.2.110']);
    expect(r.lines.at(-1)).toBe('a.com moves at 50 s. 2 lookups after that still got the old address. In the worst case the cache gives the old one for almost 300 s, the TTL of the address.');
    expect(run('0 a.com; 100 a.com', { move: '50', ttlA: '0' }).rows.some((x) => x.stale)).toBe(false);
  });

  it('without any cache every lookup walks the whole way', () => {
    expect(run('0 a.com; 1 a.com', { ttlA: '0', ttlNs: '0', ttlTld: '0' }).answer).toBe('None of 2 lookups came straight from the cache. The average time is 175 ms, the same as with no cache.');
  });

  it('500 random runs against a check of the past for every lookup', () => {
    let s = 9;
    const rand = (n: number) => Math.floor(((s = (s * 16807) % 2147483647) / 2147483647) * n);
    const pool = ['www.a.com', 'm.a.com', 'a.com', 'www.b.com', 'x.c.in', 'y.c.in', 'd.in'];
    for (let k = 0; k < 500; k++) {
      const q: { t: number; name: string }[] = [];
      for (let t = 0; q.length < 1 + rand(10); t += rand(60)) q.push({ t, name: pool[rand(pool.length)]! });
      const input = { queries: q, ttlA: rand(80), ttlNs: rand(200), ttlTld: rand(400), rtt: [1, 10, 100, 1000] as [number, number, number, number], move: null };
      const r = solveDns(input);
      // From the past alone: which servers did each earlier lookup really ask, and is that fresh?
      const did: { t: number; name: string; ms: number }[] = [];
      q.forEach(({ t, name }, i) => {
        const p = dnsParts(name);
        const has = (unit: number, ttl: number, same: (o: string) => boolean) => did.some((d) => Math.floor(d.ms / unit) % 10 === 1 && t - d.t < ttl && same(d.name));
        const a = has(1000, input.ttlA, (o) => o === name);
        const ns = has(100, input.ttlNs, (o) => dnsParts(o).domain === p.domain);
        const tld = has(10, input.ttlTld, (o) => dnsParts(o).tld === p.tld);
        const ms = a ? 1 : ns ? 1001 : tld ? 1101 : 1111;
        did.push({ t, name, ms });
        expect(r.rows[i]!.ms).toBe(ms);
      });
    }
  });

  it('mistakes', () => {
    const e = (queries: string, o: Partial<typeof F> = {}) => parseDns({ queries, ...F, ...o }).error;
    expect(e('www.learn.com')).toBe('“www.learn.com” is not clear. Write a time in seconds and a name, such as 60 www.learn.com.');
    expect(e('0 localhost')).toBe('“localhost” is not a name with dots, such as www.learn.com, of at most 30 characters.');
    expect(e('0 -a.com')).toBe('“-a.com” is not a name with dots, such as www.learn.com, of at most 30 characters.');
    expect(e('9999999 a.com')).toBe('Times may be at most 1000000 s.');
    expect(e('5 a.com; 4 a.com')).toBe('Write the lookups in order of time.');
    expect(e(' ')).toBe('Write at least one lookup.');
    expect(e(Array.from({ length: 11 }, (_, i) => `${i} a.com`).join('\n'))).toBe('Use at most 10 lookups.');
    expect(e('0 a.com', { ttlA: '-1' })).toBe('Each TTL must be a whole number of seconds from 0 to 1000000.');
    expect(e('0 a.com', { rtt: '5 40 50' })).toBe('Give four round trips from 0 to 2000 ms: to the resolver, the root, the top level and the domain server.');
    expect(e('0 a.com', { move: 'soon' })).toBe('The time of the move must be a whole number of seconds. Leave it empty for no move.');
  });
});
