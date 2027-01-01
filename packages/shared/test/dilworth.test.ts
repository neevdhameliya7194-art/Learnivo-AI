import { describe, expect, it } from 'vitest';
import { parseDilworth, solveDilworth } from '../src/dilworth';

const run = (t: string) => {
  const p = parseDilworth(t);
  if (!p.values) throw new Error(p.error);
  return solveDilworth(p.values);
};

describe('Chains and antichains', () => {
  it('the numbers 1 to 12 under divisibility', () => {
    const r = run('1 2 3 4 5 6 7 8 9 10 11 12');
    expect(r.answer).toBe('Width 6: the largest antichain is {7, 8, 9, 10, 11, 12}, and 6 chains cover everything. Height 4: the longest chain is 1 < 2 < 4 < 8.');
    expect(r.levels.map((l) => l.length)).toEqual([1, 5, 4, 2]);
  });

  it('divisors of 30 form a cube: width 3, height 4', () => {
    const r = run('1 2 3 5 6 10 15 30');
    expect([r.antichain.length, r.longest.length, r.covers.length, r.incomparable]).toEqual([3, 4, 12, 9]);
  });

  it('relations typed as pairs or runs are closed under transitivity', () => {
    const r = run('a < b < c  d<c e');
    expect(r.input.names).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(r.input.below[0]![2]).toBe(true);
    expect(r.covers).toEqual([
      [0, 1],
      [1, 2],
      [3, 2],
    ]);
    expect(r.antichain.length).toBe(3);
    expect(run('a<b<c').answer).toBe('Width 1: the largest antichain is {c}, and 1 chain covers everything. Height 3: the longest chain is a < b < c.');
  });

  it('matches brute force over every subset on 250 random orders', () => {
    let seed = 17;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let k = 0; k < 250; k++) {
      const n = 1 + Math.floor(rnd() * 9);
      const p = rnd() * 0.6;
      const below = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => i < j && rnd() < p));
      for (let m = 0; m < n; m++) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (below[i]![m] && below[m]![j]) below[i]![j] = true;
      const r = solveDilworth({ names: below.map((_, i) => `x${i}`), below, numbers: false });
      let width = 0;
      let height = 0;
      for (let s = 1; s < 1 << n; s++) {
        const xs = below.map((_, i) => i).filter((i) => (s >> i) & 1);
        const pairs = xs.flatMap((i) => xs.filter((j) => j > i).map((j) => below[i]![j]!));
        if (pairs.every((x) => !x)) width = Math.max(width, xs.length);
        if (pairs.every((x) => x)) height = Math.max(height, xs.length);
      }
      expect(r.antichain.length).toBe(width);
      expect(r.chains.length).toBe(width);
      expect(r.longest.length).toBe(height);
      expect(r.levels.length).toBe(height);
      expect(r.chains.flat().sort((a, b) => a - b)).toEqual(below.map((_, i) => i));
      for (const c of [...r.chains, r.longest]) for (let i = 1; i < c.length; i++) expect(below[c[i - 1]!]![c[i]!]).toBe(true);
      for (const l of [...r.levels, r.antichain]) for (const i of l) for (const j of l) expect(below[i]![j]).toBe(false);
      for (const c of r.chains) expect(c.filter((i) => r.antichain.includes(i))).toHaveLength(1);
    }
  });

  it('clear mistakes', () => {
    expect(parseDilworth('').error).toBe('Type numbers, such as 1 2 3 4 6 12, or relations, such as a<b b<d c<d.');
    expect(parseDilworth('0 1').error).toBe('Numbers must be from 1 to 100000.');
    expect(parseDilworth(Array.from({ length: 15 }, (_, i) => i + 1).join(' ')).error).toBe('Use at most 14 items.');
    expect(parseDilworth('abcdefghijklmno'.split('').join(' ')).error).toBe('Use at most 14 items.');
    expect(parseDilworth('a<b b<a').error).toBe('Not a partial order: a ends up below itself.');
    expect(parseDilworth('a<').error).toBe('"a<" should look like a<b, a<b<c, or a single name.');
  });
});
