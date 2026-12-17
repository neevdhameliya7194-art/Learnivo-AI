import { describe, expect, it } from 'vitest';
import { magValue, parseMagComp, solveMagComp } from '../src/magcomp';

const run = (...a: Parameters<typeof parseMagComp>) => {
  const p = parseMagComp(...a);
  if (!p.values) throw new Error(p.error);
  return solveMagComp(p.values);
};

describe('Magnitude comparator', () => {
  it('4-bit textbook case: the terms of A > B and the deciding bit', () => {
    const r = run('1011', '1001', false);
    expect(r.x).toEqual([1, 0, 1, 1]);
    expect(r.greater.map((t) => t.text)).toEqual(['A₃B₃′', 'x₃A₂B₂′', 'x₃x₂A₁B₁′', 'x₃x₂x₁A₀B₀′']);
    expect(r.greater.map((t) => t.value)).toEqual([0, 0, 1, 0]);
    expect([r.g, r.e, r.l]).toEqual([1, 0, 0]);
    expect(r.answer).toBe('A > B (11 > 9 unsigned): the first difference from the left is bit 1, where A has 1 and B has 0.');
    expect(r.stages).toEqual([]);
  });

  it('signed: the sign bit swaps the top term', () => {
    const r = run('1011', '0110', true);
    expect(r.greater[0]!.text).toBe('A₃′B₃');
    expect(r.less[0]!.text).toBe('A₃B₃′');
    expect([r.g, r.e, r.l]).toEqual([0, 0, 1]);
    expect(r.answer).toBe('A < B (−5 < 6 signed): the first difference from the left is bit 3, where A has 1 and B has 0, and in the sign bit 1 means negative.');
    expect(run('1011', '0110', false).g).toBe(1);
  });

  it('equal inputs and an 8-bit cascade of two chips', () => {
    expect(run('0101', '0101', false).answer).toBe('A = B: every bit agrees, so all 4 of x₃…x₀ are 1 (both 5 unsigned).');
    const r = run('10110010', '10110111', false);
    expect(r.stages.map((s) => [s.hi, s.lo, s.g, s.e, s.l])).toEqual([
      [3, 0, 0, 0, 1],
      [7, 4, 0, 0, 1],
    ]);
    expect(r.stages[1]!.note).toBe('Bits 7–4 are equal (1011 = 1011), so the chip passes on its cascade in (A>B, A=B, A<B) = (0, 0, 1).');
    expect(r.stages[0]!.note).toBe('Bits 3–0 differ (0010 vs 0111): this chip decides A < B and ignores its cascade in (A>B, A=B, A<B) = (0, 1, 0).');
  });

  it('agrees with plain number comparison for every pair up to 6 bits, signed and unsigned', () => {
    for (let n = 2; n <= 6; n++) {
      for (let i = 0; i < 2 ** n; i++) {
        for (let j = 0; j < 2 ** n; j++) {
          const a = i.toString(2).padStart(n, '0');
          const b = j.toString(2).padStart(n, '0');
          for (const signed of [false, true]) {
            const r = solveMagComp({ a, b, signed });
            const va = magValue(a, signed);
            const vb = magValue(b, signed);
            expect([r.g, r.e, r.l]).toEqual([va > vb ? 1 : 0, va === vb ? 1 : 0, va < vb ? 1 : 0]);
            expect(r.greater.filter((t) => t.value).length + r.less.filter((t) => t.value).length).toBe(va === vb ? 0 : 1);
          }
        }
      }
    }
  });

  it('the chip cascade agrees with the direct answer on random 5 to 16-bit numbers', () => {
    let seed = 4;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let t = 0; t < 400; t++) {
      const n = 5 + Math.floor(rnd() * 12);
      const a = Array.from({ length: n }, () => (rnd() < 0.5 ? '1' : '0')).join('');
      // Often share a long prefix so the low chips matter.
      const cut = Math.floor(rnd() * n);
      const b = a.slice(0, cut) + Array.from({ length: n - cut }, () => (rnd() < 0.5 ? '1' : '0')).join('');
      const signed = rnd() < 0.5;
      const r = solveMagComp({ a, b, signed });
      const last = r.stages.at(-1)!;
      expect([last.g, last.e, last.l]).toEqual([r.g, r.e, r.l]);
      expect(r.stages.length).toBe(Math.ceil(n / 4));
    }
  });

  it('clear mistakes', () => {
    expect(parseMagComp('', '1', false).error).toBe('Type both A and B in binary, such as 1011.');
    expect(parseMagComp('12', '10', false).error).toBe('A must be binary: only 0s and 1s.');
    expect(parseMagComp('10', '1x', false).error).toBe('B must be binary: only 0s and 1s.');
    expect(parseMagComp('101', '10', false).error).toBe('A has 3 bits and B has 2. Give both the same number of bits.');
    expect(parseMagComp('1'.repeat(17), '0'.repeat(17), false).error).toBe('Use at most 16 bits.');
    expect(parseMagComp('1', '0', true).error).toBe('A signed number needs at least 2 bits: a sign bit and a value bit.');
    expect(parseMagComp('10 11', '1001', false).values?.a).toBe('1011');
  });
});
