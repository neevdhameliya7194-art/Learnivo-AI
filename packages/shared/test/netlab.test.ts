import { describe, expect, it } from 'vitest';
import { crcCheck, crcEncode, hammingCheck, hammingEncode, maskOf, mod2divide, parseBits, parseCidr, parseGenerator, splitEqual, subnetInfo, toIp, vlsm } from '../src/netlab';

const C = (t: string) => parseCidr(t).cidr!;

describe('parseCidr', () => {
  it('reads a prefix, a mask and a bare address', () => {
    expect(C('192.168.10.70/26')).toEqual({ ip: 0xc0a80a46, prefix: 26 });
    expect(C(' 192.168.10.70 255.255.255.192 ').prefix).toBe(26);
    expect(C('10.1.2.3 / 8').prefix).toBe(8);
    expect(C('172.16.5.4')).toMatchObject({ prefix: 16, assumed: 'No prefix was written, so the class B default /16 is used.' });
    expect(C('1.2.3.4/0').prefix).toBe(0);
    expect(C('1.2.3.4 255.255.255.255').prefix).toBe(32);
  });
  it('explains mistakes', () => {
    expect(parseCidr('').error).toMatch(/Write an address/);
    expect(parseCidr('192.168.1').error).toMatch(/four numbers/);
    expect(parseCidr('192.168.1.256/24').error).toMatch(/four numbers/);
    expect(parseCidr('192.168.1.1/33').error).toBe('The prefix is a number from 0 to 32.');
    expect(parseCidr('192.168.1.1 255.0.255.0').error).toMatch(/not a valid mask/);
    expect(parseCidr('230.1.1.1').error).toMatch(/Add a prefix/);
  });
  it('masks', () => {
    expect([0, 8, 26, 32].map((p) => toIp(maskOf(p)))).toEqual(['0.0.0.0', '255.0.0.0', '255.255.255.192', '255.255.255.255']);
  });
});

describe('subnetInfo', () => {
  it('192.168.10.70/26', () => {
    const s = subnetInfo(C('192.168.10.70/26'));
    expect(s).toMatchObject({ mask: '255.255.255.192', wildcard: '0.0.0.63', network: '192.168.10.64', broadcast: '192.168.10.127', firstHost: '192.168.10.65', lastHost: '192.168.10.126', total: 64, usable: 62, ipClass: 'C', role: 'host address' });
    expect(s.kind).toMatch(/^Private/);
    expect(s.binary.network).toBe('11000000.10101000.00001010.01000000');
    expect(s.steps[1]).toBe('Network = address AND mask. In octet 4: 70 = 01000110, mask 192 = 11000000, AND gives 01000000 = 64. Network: 192.168.10.64.');
    expect(s.steps[2]).toMatch(/block size = 256 − 192 = 64/);
    expect(s.steps[3]).toMatch(/2\^6 = 64 addresses; 62 usable/);
  });
  it('other sizes, roles and kinds', () => {
    expect(subnetInfo(C('172.16.45.14/20'))).toMatchObject({ network: '172.16.32.0', broadcast: '172.16.47.255', usable: 4094, ipClass: 'B' });
    expect(subnetInfo(C('10.0.0.0/8'))).toMatchObject({ role: 'network address', usable: 16777214, broadcast: '10.255.255.255' });
    expect(subnetInfo(C('192.168.1.255/24')).role).toBe('broadcast address');
    expect(subnetInfo(C('8.8.8.8/31'))).toMatchObject({ usable: 2, firstHost: '8.8.8.8', lastHost: '8.8.8.9', kind: 'Public' });
    expect(subnetInfo(C('8.8.8.8/32'))).toMatchObject({ usable: 1, network: '8.8.8.8', broadcast: '8.8.8.8' });
    expect(subnetInfo(C('255.255.255.255/0'))).toMatchObject({ network: '0.0.0.0', broadcast: '255.255.255.255', total: 4294967296 });
    expect(subnetInfo(C('127.0.0.1/8')).kind).toMatch(/Loopback/);
    expect(subnetInfo(C('169.254.3.4/16')).kind).toMatch(/Link-local/);
    expect(subnetInfo(C('224.0.0.5/4')).ipClass).toBe('D');
  });
});

describe('splitEqual', () => {
  it('192.168.1.0/24 into 4 → /26', () => {
    const r = splitEqual(C('192.168.1.0/24'), 4);
    expect(r.newPrefix).toBe(26);
    expect(r.rows!.map((x) => x.network)).toEqual(['192.168.1.0', '192.168.1.64', '192.168.1.128', '192.168.1.192']);
    expect(r.rows![1]).toMatchObject({ firstHost: '192.168.1.65', lastHost: '192.168.1.126', broadcast: '192.168.1.127', usable: 62 });
  });
  it('rounds up to a power of two and says so', () => {
    const r = splitEqual(C('192.168.1.77/24'), 5);
    expect(r.made).toBe(8);
    expect(r.newPrefix).toBe(27);
    expect(r.steps![0]).toBe('5 subnets need 3 borrowed bits, because 2^3 = 8 ≥ 5 (2^2 = 4 is too few).');
    expect(r.rows![0]!.network).toBe('192.168.1.0');
  });
  it('refuses what does not fit, and lists at most 64', () => {
    expect(splitEqual(C('192.168.1.0/24'), 128).error).toMatch(/\/31/);
    expect(splitEqual(C('192.168.1.0/24'), 1).error).toMatch(/from 2/);
    const big = splitEqual(C('10.0.0.0/8'), 1000);
    expect(big.made).toBe(1024);
    expect(big.rows).toHaveLength(64);
  });
});

describe('vlsm', () => {
  it('192.168.1.0/24 for 100, 50, 25, 10 hosts', () => {
    const r = vlsm(C('192.168.1.0/24'), [{ hosts: 25, name: 'Lab' }, { hosts: 100, name: 'Hostel' }, { hosts: 10 }, { hosts: 50 }]);
    expect(r.rows!.map((x) => `${x.name} ${x.network}/${x.prefix}`)).toEqual(['Hostel 192.168.1.0/25', 'Subnet 4 192.168.1.128/26', 'Lab 192.168.1.192/27', 'Subnet 3 192.168.1.224/28']);
    expect(r.rows![0]).toMatchObject({ usable: 126, needed: 100, broadcast: '192.168.1.127' });
    expect(r.free).toBe(16);
    expect(r.steps!.at(-1)).toBe('16 addresses are left over, starting at 192.168.1.240.');
  });
  it('point-to-point links get a /30, and overflow is explained', () => {
    expect(vlsm(C('10.0.0.0/30'), [{ hosts: 2 }]).rows![0]).toMatchObject({ prefix: 30, usable: 2 });
    expect(vlsm(C('10.0.0.0/30'), [{ hosts: 1 }]).rows![0]!.prefix).toBe(30);
    expect(vlsm(C('192.168.1.0/24'), [{ hosts: 200 }, { hosts: 60 }]).error).toMatch(/Subnet 2 needs 60 hosts \(a block of 64\), but only 0 of the 256/);
    expect(vlsm(C('192.168.1.0/24'), []).error).toMatch(/List how many hosts/);
    expect(vlsm(C('192.168.1.0/24'), [{ hosts: 0 }]).error).toMatch(/1 or more/);
  });
});

describe('CRC', () => {
  it('reads generators as bits or polynomials', () => {
    expect(parseGenerator('x^3 + x + 1').bits).toBe('1011');
    expect(parseGenerator('x4+x+1').bits).toBe('10011');
    expect(parseGenerator('01011').bits).toBe('1011');
    expect(parseGenerator('x^16+x^12+x^5+1').bits).toBe('10001000000100001');
    expect(parseGenerator('x^3 + y').error).toMatch(/"y" is not a term/);
    expect(parseGenerator('1').error).toMatch(/at least 2 bits/);
    expect(parseGenerator('x^17+1').error).toMatch(/degree 16/);
    expect(parseBits('1101 0110', 32, 'data').bits).toBe('11010110');
    expect(parseBits('1102', 32, 'data').error).toBe('The data may contain only 0 and 1.');
  });
  it('Tanenbaum: 1101011011 with 10011 → remainder 1110', () => {
    const r = crcEncode('1101011011', '10011');
    expect(r.remainder).toBe('1110');
    expect(r.codeword).toBe('11010110111110');
    expect(r.quotient).toBe('1100001010');
    expect(r.steps).toHaveLength(10);
    expect(r.steps[0]).toEqual({ offset: 0, current: '11010', divisor: '10011', result: '01001' });
    expect(r.steps[2]!.divisor).toBe('00000');
  });
  it('Forouzan: 1001 with 1011 → 110; the receiver accepts it and rejects a flipped bit', () => {
    const r = crcEncode('1001', '1011');
    expect(r.codeword).toBe('1001110');
    expect(crcCheck('1001110', '1011')).toMatchObject({ ok: true, remainder: '000' });
    const bad = crcCheck('1000110', '1011');
    expect(bad.ok).toBe(false);
    expect(bad.verdict).toMatch(/not zero/);
  });
  it('every single-bit error in a codeword is detected', () => {
    const { codeword } = crcEncode('110101101', '10011');
    for (let i = 0; i < codeword.length; i++) {
      const flipped = codeword.slice(0, i) + (codeword[i] === '1' ? '0' : '1') + codeword.slice(i + 1);
      expect(crcCheck(flipped, '10011').ok).toBe(false);
    }
    expect(mod2divide('101', '10011')).toMatchObject({ remainder: '0101', steps: [] });
  });
});

describe('Hamming code', () => {
  it('encodes 1011 as 0110011 (position 1 on the left, even parity)', () => {
    const h = hammingEncode('1011');
    expect(h.codeword).toBe('0110011');
    expect(h.parityBits).toBe(3);
    expect(h.labels).toEqual(['P1', 'P2', 'D3', 'P4', 'D5', 'D6', 'D7']);
    expect(h.steps[0]).toBe('4 data bits need r parity bits with 2^r ≥ m + r + 1. r = 3 works: 8 ≥ 8 (r = 2 gives 4 < 7, too few). The codeword has 7 bits.');
    expect(h.steps[2]).toBe('P1 checks positions 1, 3, 5, 7. The data bits there are 1, 0, 1 (2 ones), so P1 = 0 to make the count even.');
  });
  it('Forouzan order (position 1 on the right) and odd parity', () => {
    // Data 1001 → d7 d6 d5 p4 d3 p2 p1 = 1 0 0 1 1 0 0
    const h = hammingEncode('1001', 'even', 'right');
    expect(h.codeword).toBe('1001100');
    expect(h.positions).toEqual([7, 6, 5, 4, 3, 2, 1]);
    expect(hammingEncode('1011', 'odd').codeword).toBe('1011011');
    expect(hammingEncode('1').codeword).toBe('111');
    expect(hammingEncode('10011010').codeword).toBe('011100101010');
  });
  it('finds and corrects any single flipped bit, in both orders and parities', () => {
    for (const order of ['left', 'right'] as const) {
      for (const parity of ['even', 'odd'] as const) {
        for (const data of ['1011', '0', '10011010', '1111000010101100']) {
          const { codeword, positions } = hammingEncode(data, parity, order);
          expect(hammingCheck(codeword, parity, order)).toMatchObject({ errorPosition: 0, data, corrected: codeword });
          for (let i = 0; i < codeword.length; i++) {
            const bad = codeword.slice(0, i) + (codeword[i] === '1' ? '0' : '1') + codeword.slice(i + 1);
            const c = hammingCheck(bad, parity, order);
            expect(c.errorPosition).toBe(positions[i]);
            expect(c.corrected).toBe(codeword);
            expect(c.data).toBe(data);
          }
        }
      }
    }
  });
  it('explains the correction', () => {
    const c = hammingCheck('0110111');
    expect(c).toMatchObject({ errorPosition: 5, syndrome: '101', corrected: '0110011', data: '1011', correctable: true });
    expect(c.steps.at(-1)).toBe('Reading the checks from the highest down gives 101 = 5, so the bit in position 5 is wrong. Flip it from 1 to 0.');
    expect(hammingCheck('0110011').steps.at(-1)).toBe('All checks hold (000), so no error is detected.');
  });
  it('says when the position is outside the codeword', () => {
    // 6 bits: checks 1, 2 and 4 can point at "7", which does not exist.
    const c = hammingCheck('111000');
    expect(c.errorPosition > 6 ? c.correctable : true).toBe(c.errorPosition <= 6);
    const all = ['000001', '100001', '010101', '110100', '001011'].map((r) => hammingCheck(r));
    expect(all.every((x) => x.correctable === x.errorPosition <= 6)).toBe(true);
  });
});
