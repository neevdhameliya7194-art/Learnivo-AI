import { describe, expect, it } from 'vitest';
import { checkDpString, checkKnapsack, editDistance, knapsack, lcs, matrixChain, parseDims } from '../src/dp';

describe('longest common subsequence', () => {
  it('CLRS: ABCBDAB and BDCABA', () => {
    const r = lcs('ABCBDAB', 'BDCABA');
    expect(r.length).toBe(4);
    expect(r.lcs).toBe('BCBA');
    expect(r.table[7]!.map((c) => c.v)).toEqual([0, 1, 2, 2, 3, 4, 4]);
    expect(r.table[7]![6]!.on).toBe(true);
    expect(r.steps[0]).toBe('Row 7 (B), column 6 (A): no match; the cell above (4) is at least the cell to the left (4). Go up.');
  });
  it('other pairs, and the answer really is a subsequence of both', () => {
    expect(lcs('AGGTAB', 'GXTXAYB')).toMatchObject({ length: 4, lcs: 'GTAB' });
    expect(lcs('ABC', 'XYZ')).toMatchObject({ length: 0, lcs: '' });
    const sub = (s: string, t: string) => {
      let i = 0;
      for (const ch of t) if (ch === s[i]) i++;
      return i === s.length;
    };
    for (const [a, b] of [['STONE', 'LONGEST'], ['HUMAN', 'CHIMPANZEE'], ['AAAA', 'AA'], ['X', 'X']] as const) {
      const r = lcs(a, b);
      expect(r.lcs.length).toBe(r.length);
      expect(sub(r.lcs, a) && sub(r.lcs, b)).toBe(true);
    }
  });
});

describe('0/1 knapsack', () => {
  it('the classic four items with capacity 7', () => {
    const r = knapsack([1, 3, 4, 5], [1, 4, 5, 7], 7);
    expect(r).toMatchObject({ best: 9, taken: [2, 3], weight: 7 });
    expect(r.table[4]!.map((c) => c.v)).toEqual([0, 1, 1, 4, 5, 7, 8, 9]);
    expect(r.steps[0]).toBe('Item 4 (weight 5, value 7): 9 is the same as the cell above, so item 4 is left out.');
    expect(r.steps[1]).toBe('Item 3 (weight 4, value 5): 9 differs from the cell above (5), so item 3 is taken. Capacity left: 7 − 4 = 3.');
  });
  it('values 60, 100, 120 with capacity 5 (in tens)', () => {
    expect(knapsack([1, 2, 3], [60, 100, 120], 5)).toMatchObject({ best: 220, taken: [2, 3] });
  });
  it('matches brute force', () => {
    let seed = 5;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let t = 0; t < 60; t++) {
      const n = 1 + Math.floor(rnd() * 7);
      const w = Array.from({ length: n }, () => 1 + Math.floor(rnd() * 9));
      const v = Array.from({ length: n }, () => Math.floor(rnd() * 40));
      const cap = 1 + Math.floor(rnd() * 25);
      let best = 0;
      for (let mask = 0; mask < 1 << n; mask++) {
        let sw = 0;
        let sv = 0;
        for (let i = 0; i < n; i++) if (mask & (1 << i)) ((sw += w[i]!), (sv += v[i]!));
        if (sw <= cap) best = Math.max(best, sv);
      }
      const r = knapsack(w, v, cap);
      expect(r.best).toBe(best);
      expect(r.taken.reduce((s, i) => s + v[i - 1]!, 0)).toBe(best);
      expect(r.weight).toBeLessThanOrEqual(cap);
    }
  });
  it('input checks', () => {
    expect(checkKnapsack([1, 2], [3], 5)).toBe('There are 2 weights but 1 value. Each item needs both.');
    expect(checkKnapsack([0], [3], 5)).toMatch(/weight must be/);
    expect(checkKnapsack([1], [3], 31)).toMatch(/capacity must be/);
    expect(checkKnapsack([1], [3], 5)).toBeNull();
  });
});

describe('edit distance', () => {
  it('kitten to sitting is 3', () => {
    const r = editDistance('kitten', 'sitting');
    expect(r.distance).toBe(3);
    expect(r.ops.filter((o) => !o.startsWith('Keep'))).toEqual(['Replace k with s.', 'Replace e with i.', 'Insert g.']);
  });
  it('other pairs; the operations really produce the target', () => {
    expect(editDistance('SUNDAY', 'SATURDAY').distance).toBe(3);
    expect(editDistance('horse', 'ros').distance).toBe(3);
    expect(editDistance('abc', 'abc')).toMatchObject({ distance: 0, ops: ['Keep a.', 'Keep b.', 'Keep c.'] });
    for (const [a, b] of [['intention', 'execution'], ['flaw', 'lawn'], ['abc', 'x'], ['a', 'abcd']] as const) {
      const r = editDistance(a, b);
      let out = '';
      for (const o of r.ops) {
        if (o.startsWith('Keep ')) out += o[5];
        else if (o.startsWith('Replace ')) out += o[o.length - 2];
        else if (o.startsWith('Insert ')) out += o[7];
      }
      expect(out).toBe(b);
      expect(r.ops.filter((o) => !o.startsWith('Keep')).length).toBe(r.distance);
    }
    expect(editDistance('intention', 'execution').distance).toBe(5);
  });
});

describe('matrix-chain multiplication', () => {
  it('CLRS: 30, 35, 15, 5, 10, 20, 25', () => {
    const r = matrixChain([30, 35, 15, 5, 10, 20, 25]);
    expect(r.best).toBe(15125);
    expect(r.order).toBe('((A1 (A2 A3)) ((A4 A5) A6))');
    expect(r.cost[1]![4]).toBe(7125);
    expect(r.split[0]![5]).toBe(3);
    expect(r.steps[0]).toBe('m[1, 2]: k = 1: 0 + 0 + 30×35×15 = 15750. Smallest is 15750.');
  });
  it('smaller chains', () => {
    expect(matrixChain([10, 20, 30, 40, 30])).toMatchObject({ best: 30000, order: '(((A1 A2) A3) A4)' });
    expect(matrixChain([40, 20, 30, 10, 30])).toMatchObject({ best: 26000, order: '((A1 (A2 A3)) A4)' });
    expect(matrixChain([10, 20, 30])).toMatchObject({ best: 6000, order: '(A1 A2)' });
  });
  it('parses dimensions', () => {
    expect(parseDims('10 x 20 x 30').dims).toEqual([10, 20, 30]);
    expect(parseDims('10, 20').error).toMatch(/at least three/);
    expect(parseDims('1 2 3 4 5 6 7 8 9').error).toBe('Use at most 7 matrices (8 dimensions).');
    expect(parseDims('10 0 5').error).toBe('"0" is not a whole number from 1 to 100.');
  });
});

describe('string checks', () => {
  it('rejects empty, long and spaced strings', () => {
    expect(checkDpString('', 'the first string')).toBe('Type the first string.');
    expect(checkDpString('ABCDEFGHIJKLM', 'the first string')).toMatch(/12 characters/);
    expect(checkDpString('A B', 'the first string')).toBe('Leave the spaces out of the first string.');
    expect(checkDpString('ABC', 'the first string')).toBeNull();
  });
});

import { PRACTICE_TOPICS } from '../src/labPractice';

describe('practice topic names', () => {
  it('never contain "/", which separates subject from topic in the evidence key', () => {
    for (const t of PRACTICE_TOPICS) expect(`${t.name}${t.subject}`).not.toContain('/');
  });
});
