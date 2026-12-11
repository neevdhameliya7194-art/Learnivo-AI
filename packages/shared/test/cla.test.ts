import { describe, expect, it } from 'vitest';
import { claBits, parseCla, solveCla } from '../src/cla';

const run = (a: string, b: string, cin: 0 | 1 = 0) => {
  const p = parseCla(a, b, cin);
  if (!p.values) throw new Error(p.error);
  return solveCla(p.values);
};

describe('Carry-lookahead adder', () => {
  it('adds 1011 + 0110 with P, G, every carry and its source', () => {
    const r = run('1011', '0110');
    expect(r.bits.map((x) => `${x.p}${x.g}${x.c}${x.s}`)).toEqual(['1001', '0100', '1010', '1010']);
    expect(r.sum).toBe('0001');
    expect(r.cout).toBe(1);
    expect(r.carries.map((c) => c.value)).toEqual([0, 1, 1, 1]);
    expect(r.carries[1]!.formula).toBe('C2 = G1 + P1·G0 + P1·P0·C0');
    expect(r.carries[1]!.numbers).toBe('C2 = 1 + 0·0 + 0·1·0 = 1');
    expect(r.carries[1]!.why).toBe('Bit 1 generates it: A1 = B1 = 1, so G1 = 1.');
    expect(r.carries[3]!.why).toBe('Bit 1 generates it (G1 = 1) and bits 2 and 3 propagate it (all P = 1).');
    expect(r.carries[0]!.why).toBe('No bit below generates a carry that reaches here: every term is 0.');
    expect(r.groups[0]!.line).toBe('Bits 0–3: P* = P3·P2·P1·P0 = 0; G* = 1 (the group makes a carry by itself).');
    expect(r.answer).toBe('1011 + 0110 = 1 0001 (11 + 6 = 17). Carry-out ready after 8Δ by ripple carry, 3Δ with full lookahead.');
  });

  it('a carry-in that ripples all the way, and the textbook 16-bit timing', () => {
    const r = run('1111', '0000', 1);
    expect(r.carries[3]!.why).toBe('The carry-in C0 = 1 travels all the way: bits 0 to 3 propagate it (all P = 1).');
    expect(r.carries[0]!.why).toBe('The carry-in C0 = 1 travels all the way: bit 0 propagates it (P0 = 1).');
    expect(r.groups[0]!.line).toContain('G* = 0 (the group only passes a carry along)');
    const w = run('1'.repeat(16), '0'.repeat(15) + '1');
    const [ripple, block, full] = w.schemes;
    // Hamacher's figures: ripple c16 at 32Δ; 4-bit blocks c4, c8, c12, c16 at 3, 5, 7, 9Δ.
    expect(ripple!.carryOut).toBe(32);
    expect(ripple!.lastSum).toBe(31);
    expect([4, 8, 12, 16].map((i) => block!.carries[i - 1])).toEqual([3, 5, 7, 9]);
    expect(block!.lastSum).toBe(10);
    expect(full!.carryOut).toBe(3);
    expect(full!.lastSum).toBe(4);
    expect(w.answer).toBe('1111 1111 1111 1111 + 0000 0000 0000 0001 = 1 0000 0000 0000 0000 (65535 + 1 = 65536). Carry-out ready after 32Δ by ripple carry, 3Δ with full lookahead, 9Δ with 4-bit blocks.');
  });

  it('matches ordinary addition and the expanded carry formula on random inputs', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 400; t++) {
      const n = 1 + Math.floor(rnd() * 16);
      const a = Math.floor(rnd() * 2 ** n);
      const b = Math.floor(rnd() * 2 ** n);
      const cin = (rnd() < 0.5 ? 0 : 1) as 0 | 1;
      const r = run(a.toString(2).padStart(n, '0'), b.toString(2).padStart(n, '0'), cin);
      const total = a + b + cin;
      expect(r.total).toBe(total);
      expect(parseInt(r.cout + r.sum, 2)).toBe(total);
      for (const c of r.carries) {
        // The carry into bit i of the true sum.
        const mask = 2 ** c.i - 1;
        const expected = (a & mask) + (b & mask) + cin >= 2 ** c.i ? 1 : 0;
        expect(c.value).toBe(expected);
        expect(c.numbers.endsWith(`= ${expected}`)).toBe(true);
        // A source exists exactly when the carry is 1.
        expect(c.from === null).toBe(c.value === 0);
      }
      // Group G* and P*: the group's carry out equals G* + P*·(carry into the group).
      for (const g of r.groups) {
        const cin2 = g.lo === 0 ? cin : r.carries[g.lo - 1]!.value;
        const out = r.carries[g.hi]!.value;
        expect(out).toBe(g.g | (g.p & cin2));
      }
      const [ripple, block, full] = r.schemes;
      expect(full!.carryOut).toBeLessThanOrEqual(block!.carryOut);
      // For one bit the two-level ripple carry (2Δ) beats P and G then AND–OR (3Δ).
      if (n >= 2) expect(block!.carryOut).toBeLessThanOrEqual(ripple!.carryOut);
      if (n <= 4) expect(block!.carries).toEqual(full!.carries);
    }
  });

  it('groups bits by four from the right', () => {
    expect(claBits('10110')).toBe('1 0110');
    expect(claBits('1011')).toBe('1011');
    expect(claBits('101101101')).toBe('1 0110 1101');
  });

  it('pads the shorter number and explains mistakes', () => {
    expect(parseCla('101', '1', 0).values).toEqual({ a: '101', b: '001', cin: 0 });
    expect(parseCla('0b1010 1100', '1', 1).values?.a).toBe('10101100');
    expect(parseCla('', '1', 0).error).toBe('Type A in binary, such as 1011.');
    expect(parseCla('1', ' ', 0).error).toBe('Type B in binary, such as 1011.');
    expect(parseCla('1021', '1', 0).error).toBe('"1021" is not a binary number: A may contain only 0s and 1s.');
    expect(parseCla('1', '1'.repeat(17), 0).error).toBe('B has 17 bits; this lab adds up to 16 bits.');
  });
});
