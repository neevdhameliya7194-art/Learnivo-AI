import { describe, expect, it } from 'vitest';
import { lisTable, parseLis, solveLis } from '../src/lis';

const run = (xs: string, equal = false) => {
  const p = parseLis({ xs, equal });
  if (!p.values) throw new Error(p.error);
  return solveLis(p.values);
};

describe('longest increasing subsequence', () => {
  it('the textbook list by hand', () => {
    const r = run('10 9 2 5 3 7 101 18');
    const { xs } = r.input;
    expect(r.steps.at(-1)!.piles.map((p) => p.map((i) => xs[i]))).toEqual([[10, 9, 2], [5, 3], [7], [101, 18]]);
    expect(r.answer).toBe('The longest increasing subsequence has 4 numbers, for example 2, 3, 7, 18.');
    expect(r.len).toEqual([1, 1, 1, 2, 2, 3, 4, 4]);
    expect(r.steps[4]!.note).toBe('3 goes on pile 2, the first one with a top at least as large (5). It remembers 2, the top of pile 1.');
    expect(r.steps[3]!.note).toBe('No top is at least 5, so it starts pile 2. It remembers 2, the top of pile 1.');
    expect(r.pairs).toBe(28);
  });

  it('equal numbers, one rising and one falling list', () => {
    expect(run('3 3 3').picked).toHaveLength(1);
    expect(run('3 3 3', true).picked).toEqual([0, 1, 2]);
    expect(run('1 2 3 4').picked).toHaveLength(4);
    expect(run('4 3 2 1').answer).toBe('The longest increasing subsequence has 1 number, for example 1.');
    expect(run('−5 −7 −1').answer).toContain('for example −7, −1.');
  });

  it('against all subsets, and the piles have the properties that prove it (random)', () => {
    let seed = 3;
    const int = (n: number) => (seed = (seed * 16807) % 2147483647) % n;
    for (let t = 0; t < 400; t++) {
      const xs = Array.from({ length: 2 + int(9) }, () => int(12));
      for (const equal of [false, true]) {
        const ok = (a: number, b: number) => (equal ? a <= b : a < b);
        let best = 0;
        for (let mask = 1; mask < 1 << xs.length; mask++) {
          const s = xs.filter((_, i) => mask & (1 << i));
          if (s.length > best && s.every((v, i) => i === 0 || ok(s[i - 1]!, v))) best = s.length;
        }
        const r = solveLis({ xs, equal });
        expect(r.picked).toHaveLength(best);
        r.picked.forEach((k, i) => i > 0 && expect(k > r.picked[i - 1]! && ok(xs[r.picked[i - 1]!]!, xs[k]!)).toBe(true));
        expect(Math.max(...lisTable(xs, equal))).toBe(best);
        const { piles } = r.steps.at(-1)!;
        expect(piles).toHaveLength(best);
        // Inside a pile no two numbers can both be in one subsequence.
        for (const p of piles) p.forEach((k, i) => i > 0 && expect(ok(xs[p[i - 1]!]!, xs[k]!)).toBe(false));
        // The pile of a number is the length of the longest subsequence that ends there.
        piles.forEach((p, k) => p.forEach((i) => expect(r.len[i]).toBe(k + 1)));
      }
    }
  });

  it('mistakes', () => {
    expect(parseLis({ xs: '4', equal: false }).error).toBe('Type at least two numbers.');
    expect(parseLis({ xs: '1 '.repeat(17), equal: false }).error).toBe('Use at most 16 numbers.');
    expect(parseLis({ xs: '1 2.5', equal: false }).error).toBe('“2.5” is not a whole number from −999 to 999.');
    expect(parseLis({ xs: '1 -1000', equal: false }).error).toBe('“−1000” is not a whole number from −999 to 999.');
  });
});
