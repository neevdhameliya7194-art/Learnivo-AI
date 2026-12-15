import { describe, expect, it } from 'vitest';
import { ipv6Compress, parseIpv6, solveIpv6 } from '../src/ipv6';

const run = (a: string, m = '') => {
  const p = parseIpv6(a, m);
  if (!p.values) throw new Error(p.error);
  return solveIpv6(p.values);
};

describe('IPv6 addresses', () => {
  it('compresses the textbook address and finds its /64 network', () => {
    const r = run('2001:0db8:0000:0000:0000:ff00:0042:8329/64');
    expect(r.compressed).toBe('2001:db8::ff00:42:8329');
    expect(r.full).toBe('2001:0db8:0000:0000:0000:ff00:0042:8329');
    expect(r.zeroRun).toEqual({ start: 2, length: 3 });
    expect(r.type).toBe('a documentation address (2001:db8::/32)');
    expect(r.network).toMatchObject({ network: '2001:db8::/64', first: '2001:db8::', last: '2001:db8::ffff:ffff:ffff:ffff', addresses: '2^64 ≈ 1.845 × 10^19', subnets64: '1', hostBits: 64 });
    expect(r.solicited).toBe('ff02::1:ff42:8329');
    expect(r.answer).toBe('Compressed: 2001:db8::ff00:42:8329. It is a documentation address (2001:db8::/32). The /64 network 2001:db8::/64 holds 2^64 ≈ 1.845 × 10^19 addresses.');
  });

  it('builds an EUI-64 interface ID and the SLAAC and link-local addresses', () => {
    const r = run('2001:db8:acad:1::/64', '00:1A:2B:3C:4D:5E');
    expect(r.eui).toMatchObject({ interfaceId: '021a:2bff:fe3c:4d5e', slaac: '2001:db8:acad:1:21a:2bff:fe3c:4d5e', linkLocal: 'fe80::21a:2bff:fe3c:4d5e' });
    expect(r.eui!.flipped).toBe('First byte 00 → 02: bit 7 (universal/local) flipped 0 → 1.');
    // A locally administered MAC has the bit set already, so it is cleared.
    expect(run('fe80::/64', '02-00-5e-10-00-01').eui!.interfaceId).toBe('0000:5eff:fe10:0001');
    expect(run('2001:db8::/48', '001a2b3c4d5e').eui!.slaac).toBeNull();
  });

  it('follows RFC 5952: first of two equal runs, a lone zero stays, lower case', () => {
    expect(run('2001:db8:0:0:1:0:0:1').compressed).toBe('2001:db8::1:0:0:1');
    expect(run('2001:db8:0:0:1:0:0:1').steps.at(-1)).toBe('Two runs are equally long, so the first one is compressed (RFC 5952).');
    expect(run('2001:db8:0:1:1:1:1:1').compressed).toBe('2001:db8:0:1:1:1:1:1');
    expect(run('2001:0:0:1:0:0:0:1').compressed).toBe('2001:0:0:1::1');
    expect(run('FE80:0000:0000:0000:0202:B3FF:FE1E:8329').compressed).toBe('fe80::202:b3ff:fe1e:8329');
    expect(run('::').compressed).toBe('::');
    expect(run('1::').full).toBe('0001:0000:0000:0000:0000:0000:0000:0000');
  });

  it('names the address types', () => {
    expect(run('::').type).toBe('the unspecified address (::)');
    expect(run('::1').type).toBe('the loopback address (::1)');
    expect(run('::ffff:192.0.2.1').type).toBe('an IPv4-mapped address (::ffff:0:0/96) for 192.0.2.1');
    expect(run('::ffff:192.0.2.1').compressed).toBe('::ffff:c000:201');
    expect(run('ff02::1').type).toBe('a multicast address (ff00::/8), link-local scope: all nodes on the link');
    expect(run('ff02::2').type).toBe('a multicast address (ff00::/8), link-local scope: all routers on the link');
    expect(run('ff02::1:ff42:8329').type).toBe('a multicast address (ff00::/8), link-local scope: a solicited-node address (used by neighbour discovery)');
    expect(run('ff0e::101').type).toBe('a multicast address (ff00::/8), global scope');
    expect(run('febf::1').type).toBe('a link-local unicast address (fe80::/10)');
    expect(run('fec0::1').type).toBe('an address outside the ranges assigned for use today');
    expect(run('fd12:3456::1').type).toBe('a unique local address (fc00::/7)');
    expect(run('2606:4700::1111').type).toBe('a global unicast address (2000::/3)');
    expect(run('3fff::1').type).toBe('a global unicast address (2000::/3)');
    expect(run('4000::1').type).toBe('an address outside the ranges assigned for use today');
    expect(run('ff02::1').solicited).toBeNull();
  });

  it('works out prefixes that do not end on a group boundary', () => {
    const r = run('2001:db8:1234:5678::1/50');
    expect(r.network).toMatchObject({ network: '2001:db8:1234:4000::/50', last: '2001:db8:1234:7fff:ffff:ffff:ffff:ffff', subnets64: '16,384' });
    expect(run('2001:db8:1234::/48').network!.subnets64).toBe('65,536');
    expect(run('::1/128').network).toMatchObject({ addresses: '1', subnets64: null, first: '::1', last: '::1' });
    expect(run('2001:db8::/0').network!.addresses).toBe('2^128 ≈ 3.403 × 10^38');
  });

  it('round-trips 500 random addresses against an independent expander', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 500; t++) {
      const groups = Array.from({ length: 8 }, () => (rnd() < 0.45 ? 0 : Math.floor(rnd() * 65536)));
      const c = ipv6Compress(groups);
      // Independent expansion: count the groups on each side of :: and pad with zeros.
      const [l, rr] = c.includes('::') ? c.split('::') : [c, null];
      const left = l ? l.split(':') : [];
      const right = rr === null ? [] : rr ? rr.split(':') : [];
      const back = rr === null ? left : [...left, ...Array<string>(8 - left.length - right.length).fill('0'), ...right];
      expect(back.map((x) => parseInt(x, 16))).toEqual(groups);
      // No shorter valid form exists: :: is used only for a run of two or more, and it is the longest.
      const p = parseIpv6(c);
      expect(p.values!.groups).toEqual(groups);
      expect(c).toBe(c.toLowerCase());
      expect(/(^|:)0[0-9a-f]/.test(c)).toBe(false);
      let best = 0;
      for (let i = 0; i < 8; i++) {
        let j = i;
        while (j < 8 && groups[j] === 0) j++;
        best = Math.max(best, j - i);
      }
      if (best >= 2) expect(8 - left.length - right.length).toBe(best);
      else expect(c.includes('::')).toBe(false);
    }
  });

  it('clear mistakes', () => {
    expect(parseIpv6('').error).toBe('Type an IPv6 address, such as 2001:db8::1.');
    expect(parseIpv6('2001:db8::1::2').error).toBe('Only one :: is allowed in an address: with two, nobody could tell how many zero groups each stands for.');
    expect(parseIpv6('2001:db8:::1').error).toBe('Only one :: is allowed in an address: with two, nobody could tell how many zero groups each stands for.');
    expect(parseIpv6(':2001:db8::1').error).toBe('An address cannot start or end with a single colon.');
    expect(parseIpv6('2001:db8::1:').error).toBe('An address cannot start or end with a single colon.');
    expect(parseIpv6('2001:db8::12345').error).toBe('"12345" is not a group: each group is 1 to 4 hexadecimal digits (0–9, a–f).');
    expect(parseIpv6('2001:dg8::1').error).toBe('"dg8" is not a group: each group is 1 to 4 hexadecimal digits (0–9, a–f).');
    expect(parseIpv6('1:2:3:4:5:6:7').error).toBe('This address has 7 groups; an IPv6 address has exactly 8 (use :: to stand for a run of zero groups).');
    expect(parseIpv6('1:2:3:4::5:6:7:8').error).toBe('This address already has 8 groups, so :: has no zero groups left to stand for.');
    expect(parseIpv6('::ffff:300.1.1.1').error).toBe('"300.1.1.1" is not an IPv4 address for the last 32 bits.');
    expect(parseIpv6('2001:db8::/129').error).toBe('The prefix length after / is a whole number from 0 to 128.');
    expect(parseIpv6('2001:db8::/x').error).toBe('The prefix length after / is a whole number from 0 to 128.');
    expect(parseIpv6('2001:db8 ::1').error).toBe('An IPv6 address has no spaces.');
    expect(parseIpv6('2001:db8::1', '00:1A:2B:3C:4D').error).toBe('A MAC address is 6 bytes, such as 00:1A:2B:3C:4D:5E (with colons, dashes or no separators).');
  });
});
