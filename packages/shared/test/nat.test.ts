import { describe, expect, it } from 'vitest';
import { NAT_EXAMPLES, isPrivateIpv4, parseNat, solveNat, type NatEvent } from '../src/nat';

const run = (...a: Parameters<typeof parseNat>) => {
  const p = parseNat(...a);
  if (!p.values) throw new Error(p.error);
  return solveNat(p.values);
};
const ex = (i: number) => {
  const e = NAT_EXAMPLES[i]!;
  return run(e.mode, e.publicIp, e.pool, e.startPort, e.events);
};

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

describe('NAT', () => {
  it('PAT gives each inside socket the next public port and reuses it', () => {
    const r = ex(0);
    expect(r.answer).toBe('7 packets: 4 sent out, 1 let in, 2 dropped. 3 NAT entries for 2 inside hosts on 1 public address.');
    expect(r.rows.map((x) => x.action)).toEqual(['new entry', 'new entry', 'translated', 'translated', 'new entry', 'dropped', 'dropped']);
    expect(r.entries.map((e) => `${e.inside.ip}:${e.inside.port}=${e.outside.port}`)).toEqual(['192.168.1.10:51000=5000', '192.168.1.11:51000=5001', '192.168.1.10:51001=5002']);
    expect(r.rows[2]!.after!.dst).toEqual({ ip: '192.168.1.11', port: 51000 });
    expect(r.rows[5]!.note).toBe('6. In from 198.51.100.7:80: entry 1 exists, but 192.168.1.10:51000 never sent to 198.51.100.7:80, so the packet is dropped.');
    expect(r.rows[6]!.note).toBe('7. In to 203.0.113.5:6000: no entry for port 6000, so the packet is dropped (nobody inside asked for it).');
  });

  it('a pool maps whole hosts, keeps ports and runs out', () => {
    const r = ex(1);
    expect(r.answer).toBe('5 packets: 3 sent out, 1 let in, 1 dropped. 2 NAT entries for 2 inside hosts on 2 public addresses.');
    expect(r.publicIps).toEqual(['203.0.113.8', '203.0.113.9']);
    expect(r.rows[3]!.after!.src).toEqual({ ip: '203.0.113.8', port: 40001 });
    expect(r.rows[4]!.note).toBe('5. Out from 10.0.0.4:40000: all 2 public addresses are taken, so the packet is dropped.');
  });

  it('drops an unsolicited packet but lets the same packet in after an outgoing one', () => {
    const r = ex(2);
    expect(r.rows.map((x) => x.action)).toEqual(['dropped', 'new entry', 'translated']);
    expect(r.answer).toBe('3 packets: 1 sent out, 1 let in, 1 dropped. 1 NAT entry for 1 inside host on 1 public address.');
    expect(r.steps.at(-1)).toBe('NAT table: 1) 172.16.5.5:3000 ↔ 198.51.100.1:1024.');
  });

  it('knows the private ranges', () => {
    expect(['10.1.2.3', '172.16.0.1', '172.31.255.255', '192.168.0.1'].every(isPrivateIpv4)).toBe(true);
    expect(['172.15.0.1', '172.32.0.1', '192.169.0.1', '8.8.8.8', '11.0.0.1', 'x'].some(isPrivateIpv4)).toBe(false);
  });

  it('accepts semicolons, arrows and capitals', () => {
    const r = run('pat', '203.0.113.5', '1', '7000', 'OUT 10.0.0.1:1 -> 8.8.8.8:53; in 8.8.8.8:53 → 203.0.113.5:7000');
    expect(r.rows.map((x) => x.action)).toEqual(['new entry', 'translated']);
  });

  it('agrees with a simple table model on random traffic', () => {
    const r = rng(9);
    const pick = <T>(xs: readonly T[]) => xs[Math.floor(r() * xs.length)]!;
    for (let k = 0; k < 300; k++) {
      const mode = pick(['pat', 'pool'] as const);
      const pool = mode === 'pat' ? 1 : 1 + Math.floor(r() * 3);
      const hosts = ['192.168.0.2', '192.168.0.3', '10.0.0.9', '172.20.1.1'];
      const remotes = [{ ip: '8.8.8.8', port: 53 }, { ip: '1.1.1.1', port: 443 }];
      const publics = Array.from({ length: pool }, (_, i) => `203.0.113.${10 + i}`);
      const events: NatEvent[] = [];
      const n = 1 + Math.floor(r() * 12);
      for (let i = 0; i < n; i++) {
        if (r() < 0.6) events.push({ dir: 'out', src: { ip: pick(hosts), port: pick([1000, 1001]) }, dst: pick(remotes) });
        else events.push({ dir: 'in', src: pick(remotes), dst: { ip: pick(publics), port: mode === 'pat' ? 5000 + Math.floor(r() * 4) : pick([1000, 1001]) } });
      }
      const out = solveNat({ mode, publicIp: publics[0]!, pool, startPort: 5000, events });
      // Model: a map from public socket to (inside socket, remotes).
      const map = new Map<string, { inside: string; remotes: Set<string> }>();
      const byInside = new Map<string, string>();
      events.forEach((ev, i) => {
        const row = out.rows[i]!;
        if (ev.dir === 'out') {
          const key = mode === 'pat' ? `${ev.src.ip}:${ev.src.port}` : ev.src.ip;
          let pub = byInside.get(key);
          if (!pub) {
            if (mode === 'pool' && byInside.size >= pool) return expect(row.action).toBe('dropped');
            pub = mode === 'pat' ? `${publics[0]}:${5000 + byInside.size}` : publics[byInside.size]!;
            byInside.set(key, pub);
            map.set(pub, { inside: key, remotes: new Set() });
            expect(row.action).toBe('new entry');
          } else expect(row.action).toBe('translated');
          map.get(pub)!.remotes.add(`${ev.dst.ip}:${ev.dst.port}`);
          expect(row.after!.src.ip).toBe(pub.split(':')[0]);
        } else {
          const pub = mode === 'pat' ? `${ev.dst.ip}:${ev.dst.port}` : ev.dst.ip;
          const e = map.get(pub);
          const ok = !!e && e.remotes.has(`${ev.src.ip}:${ev.src.port}`);
          expect(row.action).toBe(ok ? 'translated' : 'dropped');
          if (ok) expect(mode === 'pat' ? `${row.after!.dst.ip}:${row.after!.dst.port}` : row.after!.dst.ip).toBe(e.inside);
        }
      });
      expect(out.sentOut + out.letIn + out.dropped).toBe(events.length);
      expect(out.entries.length).toBe(byInside.size);
      // No two entries share a public socket.
      const pubs = out.entries.map((e) => (mode === 'pat' ? `${e.outside.ip}:${e.outside.port}` : e.outside.ip));
      expect(new Set(pubs).size).toBe(pubs.length);
    }
  });

  it('explains every mistake', () => {
    const ok = 'out 192.168.1.2:1000 > 8.8.8.8:53';
    expect(parseNat('static', '203.0.113.5', '1', '5000', ok).error).toBe('Choose PAT or an address pool.');
    expect(parseNat('pat', '203.0.113', '1', '5000', ok).error).toBe('The public address should be an IPv4 address such as 203.0.113.5.');
    expect(parseNat('pat', '203.0.113.256', '1', '5000', ok).error).toBe('The public address should be an IPv4 address such as 203.0.113.5.');
    expect(parseNat('pat', '192.168.1.1', '1', '5000', ok).error).toBe('The public address must not be a private (10.x, 172.16–31.x or 192.168.x) address.');
    expect(parseNat('pool', '203.0.113.5', '9', '5000', ok).error).toBe('The pool holds 1 to 8 public addresses (a whole number).');
    expect(parseNat('pool', '203.0.113.5', '0', '5000', ok).error).toBe('The pool holds 1 to 8 public addresses (a whole number).');
    expect(parseNat('pool', '203.0.113.250', '6', '5000', ok).error).toBe('The pool runs past the end of the address block; start it lower.');
    expect(parseNat('pat', '203.0.113.5', '1', '80', ok).error).toBe('The first public port must be a whole number from 1024 to 65000.');
    expect(parseNat('pat', '203.0.113.5', '1', '5000', ' ; ').error).toBe('Enter at least one packet, such as "out 192.168.1.10:5000 > 93.184.216.34:80".');
    expect(parseNat('pat', '203.0.113.5', '1', '5000', Array(13).fill(ok).join('\n')).error).toBe('Use at most 12 packets.');
    expect(parseNat('pat', '203.0.113.5', '1', '5000', 'send 192.168.1.2:1000 > 8.8.8.8:53').error).toBe('"send 192.168.1.2:1000 > 8.8.8.8:53" should be "out" or "in", then the source and the destination, such as "out 192.168.1.10:5000 > 93.184.216.34:80".');
    expect(parseNat('pat', '203.0.113.5', '1', '5000', 'out 192.168.1.2 > 8.8.8.8:53').error).toBe('"192.168.1.2" should be an IPv4 address and port, such as 192.168.1.10:5000.');
    expect(parseNat('pat', '203.0.113.5', '1', '5000', 'out 192.168.1.2:0 > 8.8.8.8:53').error).toBe('The port in "192.168.1.2:0" must be from 1 to 65535.');
    expect(parseNat('pat', '203.0.113.5', '1', '5000', 'out 192.168.1.2:1 > 8.8.8.8:70000').error).toBe('The port in "8.8.8.8:70000" must be from 1 to 65535.');
    expect(parseNat('pat', '203.0.113.5', '1', '5000', 'out 8.8.4.4:1000 > 8.8.8.8:53').error).toBe('In "out 8.8.4.4:1000 > 8.8.8.8:53", an outgoing packet must come from a private address (10.x, 172.16–31.x or 192.168.x).');
    expect(parseNat('pat', '203.0.113.5', '1', '5000', 'out 10.0.0.1:1000 > 10.0.0.2:53').error).toBe('In "out 10.0.0.1:1000 > 10.0.0.2:53", the destination is private, so the packet would not cross the router.');
    expect(parseNat('pat', '203.0.113.5', '1', '5000', 'in 10.0.0.1:53 > 203.0.113.5:5000').error).toBe('In "in 10.0.0.1:53 > 203.0.113.5:5000", an incoming packet must come from a public address on the internet.');
    expect(parseNat('pat', '203.0.113.5', '1', '5000', 'in 8.8.8.8:53 > 203.0.113.6:5000').error).toBe('In "in 8.8.8.8:53 > 203.0.113.6:5000", 203.0.113.6 is not this router\'s public address (203.0.113.5).');
  });
});
