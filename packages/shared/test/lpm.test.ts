import { describe, expect, it } from 'vitest';
import { ipText, parseLpm, solveLpm } from '../src/lpm';

const run = (routes: string, addrs: string) => {
  const p = parseLpm(routes, addrs);
  if (!p.values) throw new Error(p.error);
  return solveLpm(p.values);
};

describe('Longest prefix match', () => {
  it('textbook ISP table: the more specific /23 wins over the /20', () => {
    const r = run('200.23.16.0/20 R1; 200.23.18.0/23 R2; 0.0.0.0/0 ISP', '200.23.18.5 200.23.20.1 10.0.0.1');
    expect(r.results.map((x) => x.chosen)).toEqual([1, 0, 2]);
    expect(r.answer).toBe('3 destinations: 200.23.18.5 → R2 (/23), 200.23.20.1 → R1 (/20), 10.0.0.1 → ISP (/0).');
    expect(r.results[0]!.note).toBe('200.23.18.5 matches 3 routes (200.23.16.0/20, 200.23.18.0/23, 0.0.0.0/0); the longest is /23, so it goes to R2.');
    expect(r.results[2]!.note).toBe('10.0.0.1 matches only 0.0.0.0/0, so it goes to ISP.');
    expect(r.results[1]!.firstDiff[1]).toBe(21); // 20 = 0001 0100 against 18 = 0001 0010: bit 16 + 5
    expect(r.aggregate).toMatchObject({ text: '200.23.16.0/20', exact: true });
  });

  it('no default route: an unmatched packet is dropped', () => {
    const r = run('10.0.0.0/8 A; 172.16.0.0/12 B', '192.168.1.1, 172.31.255.255');
    expect(r.results[0]!.chosen).toBe(-1);
    expect(r.results[0]!.note).toBe('192.168.1.1 matches no route and there is no default route, so the router drops it (ICMP destination unreachable).');
    expect(r.results[1]!.chosen).toBe(1);
    expect(r.answer).toBe('2 destinations: 192.168.1.1 dropped, 172.31.255.255 → B (/12).');
    // 10/8 and 172.16/12 share no leading bits: their only common block is the whole space.
    expect(r.aggregate).toMatchObject({ text: '0.0.0.0/0', exact: false });
  });

  it('four contiguous /24s aggregate exactly into a /22; three do not', () => {
    const four = run('198.51.100.0/24 A; 198.51.101.0/24 A; 198.51.102.0/24 A; 198.51.103.0/24 A', '198.51.102.9');
    expect(four.aggregate).toMatchObject({ text: '198.51.100.0/22', exact: true, covered: 1024, size: 1024 });
    const three = run('198.51.100.0/24 A; 198.51.101.0/24 A; 198.51.102.0/24 A', '198.51.102.9');
    expect(three.aggregate).toMatchObject({ text: '198.51.100.0/22', exact: false, covered: 768 });
    const one = run('198.51.100.0/24 A; 0.0.0.0/0 B', '1.2.3.4');
    expect(one.aggregate).toBeNull();
  });

  it('matches a brute-force string comparison of bits on random tables', () => {
    let seed = 9;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const bits = (n: number) => n.toString(2).padStart(32, '0');
    for (let t = 0; t < 200; t++) {
      const base = Math.floor(rnd() * 2 ** 32) >>> 0;
      const routes: string[] = [];
      const seen = new Set<string>();
      for (let k = 0; k < 1 + Math.floor(rnd() * 6); k++) {
        const len = Math.floor(rnd() * 33);
        const flip = rnd() < 0.3 ? 1 << Math.floor(rnd() * 32) : 0;
        const net = len === 0 ? 0 : ((((base ^ flip) >>> (32 - len)) << (32 - len)) >>> 0);
        const key = `${ipText(net)}/${len}`;
        if (seen.has(key)) continue;
        seen.add(key);
        routes.push(`${key} H${k}`);
      }
      const addr = (base ^ (rnd() < 0.5 ? 1 << Math.floor(rnd() * 32) : 0)) >>> 0;
      const r = run(routes.join('; '), ipText(addr));
      let best = -1;
      let bestLen = -1;
      r.input.routes.forEach((route, i) => {
        if (bits(addr).slice(0, route.len) === bits(route.net).slice(0, route.len) && route.len > bestLen) {
          best = i;
          bestLen = route.len;
        }
      });
      expect(r.results[0]!.chosen).toBe(best);
    }
  });

  it('clear mistakes', () => {
    expect(parseLpm('', '1.2.3.4').error).toBe('Type the routing table, such as 200.23.16.0/20 R1; 0.0.0.0/0 ISP.');
    expect(parseLpm('10.0.0.0/8', '1.2.3.4').error).toBe('"10.0.0.0/8" should be a prefix and a next hop, such as 10.1.0.0/16 R2.');
    expect(parseLpm('10.0.300.0/24 A', '1.2.3.4').error).toBe('10.0.300.0 is not an IPv4 address: four numbers from 0 to 255 with dots.');
    expect(parseLpm('10.0.0.0/33 A', '1.2.3.4').error).toBe('/33 is too long: a prefix has 0 to 32 bits.');
    expect(parseLpm('200.23.18.1/23 A', '1.2.3.4').error).toBe('200.23.18.1/23 has host bits set: its network address is 200.23.18.0/23.');
    expect(parseLpm('10.0.0.0/8 A; 10.0.0.0/8 B', '1.2.3.4').error).toBe('10.0.0.0/8 is in the table twice.');
    expect(parseLpm(Array.from({ length: 11 }, (_, i) => `10.${i}.0.0/16 A`).join(';'), '1.2.3.4').error).toBe('Use at most 10 routes.');
    expect(parseLpm('10.0.0.0/8 A', ' ').error).toBe('Type at least one destination address, such as 200.23.18.5.');
    expect(parseLpm('10.0.0.0/8 A', '1.2.3').error).toBe('1.2.3 is not an IPv4 address: four numbers from 0 to 255 with dots.');
    expect(parseLpm('10.0.0.0/8 A', '1.1.1.1 '.repeat(9)).error).toBe('Use at most 8 destination addresses.');
  });
});
