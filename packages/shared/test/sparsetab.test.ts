import { describe, expect, it } from 'vitest';
import { parseSparse, solveSparse, sparseCombine, sparseLog2, type SparseOp } from '../src/sparsetab';

const run = (...a: Parameters<typeof parseSparse>) => {
  const p = parseSparse(...a);
  if (!p.values) throw new Error(p.error);
  return solveSparse(p.values);
};

describe('Sparse table range queries', () => {
  it('builds the textbook levels and answers a minimum query with two overlapping blocks', () => {
    const r = run('5 2 4 7 6 3 1 2', 'min', '1', '5');
    expect(r.levels.map((x) => x.cells)).toEqual([
      [5, 2, 4, 7, 6, 3, 1, 2],
      [2, 2, 4, 6, 3, 1, 1],
      [2, 2, 3, 1, 1],
      [1],
    ]);
    expect(r.cells).toBe(21);
    expect(r.buildOps).toBe(13);
    expect(r).toMatchObject({ k: 2, leftStart: 1, rightStart: 2, leftValue: 2, rightValue: 3, value: 2, overlap: [2, 4] });
    expect(r.answer).toBe('Minimum of positions 1 to 5 = 2: k = 2 (2^2 = 4); combine st[2][1] = 2 (positions 1–4) and st[2][2] = 3 (positions 2–5). The table has 4 levels and 21 cells.');
  });

  it('uses one block when the length is a power of two', () => {
    const r = run('5 2 4 7 6 3 1 2', 'max', '0', '7');
    expect(r.value).toBe(7);
    expect(r.overlap).toBeNull();
    expect(r.answer).toBe('Maximum of positions 0 to 7 = 7: the length 8 is a power of two, so one block st[3][0] = 7 answers it. The table has 4 levels and 21 cells.');
  });

  it('handles GCD, negatives and single positions', () => {
    expect(run('12 18 24 9', 'gcd', '0', '2').value).toBe(6);
    expect(run('12 18 24 9', 'gcd', '1', '3').value).toBe(3);
    expect(run('−3 −8 4', 'min', '0', '2').answer).toContain('= −8');
    const one = run('4 9', 'max', '1', '1');
    expect(one.value).toBe(9);
    expect(one.answer).toBe('Maximum of positions 1 to 1 = 9: the length 1 is a power of two, so one block st[0][1] = 9 answers it. The table has 2 levels and 3 cells.');
  });

  it('matches a brute-force scan on random arrays and every query', () => {
    let seed = 11;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let t = 0; t < 60; t++) {
      const n = 2 + Math.floor(rnd() * 15);
      const a = Array.from({ length: n }, () => Math.floor(rnd() * 60) - 20);
      if (!a.some((v) => v !== 0)) a[0] = 1;
      for (const op of ['min', 'max', 'gcd'] as SparseOp[]) {
        for (let l = 0; l < n; l++)
          for (let r = l; r < n; r++) {
            const res = solveSparse({ values: a, op, l, r });
            const brute = a.slice(l, r + 1).reduce((x, y) => sparseCombine(op, x, y));
            expect(res.value).toBe(op === 'gcd' ? Math.abs(brute) : brute);
            expect(res.rightStart + 2 ** res.k - 1).toBe(r);
            expect(2 ** res.k).toBeLessThanOrEqual(r - l + 1);
            expect(2 ** (res.k + 1)).toBeGreaterThan(r - l + 1);
          }
        const res = solveSparse({ values: a, op, l: 0, r: 0 });
        // n log n storage: the sum over k of (n − 2^k + 1).
        let cells = 0;
        for (let k = 0; 2 ** k <= n; k++) cells += n - 2 ** k + 1;
        expect(res.cells).toBe(cells);
        expect(res.buildOps).toBe(cells - n);
        expect(res.levels.length).toBe(sparseLog2(n) + 1);
      }
    }
  });

  it('floor of log2', () => {
    expect([1, 2, 3, 4, 7, 8, 15, 16].map(sparseLog2)).toEqual([0, 1, 1, 2, 2, 3, 3, 4]);
  });

  it('rejects bad input with friendly messages', () => {
    expect(parseSparse('5', 'min', '0', '0').error).toBe('Type 2 to 16 whole numbers, separated by spaces.');
    expect(parseSparse(Array(17).fill('1').join(' '), 'min', '0', '0').error).toBe('Type 2 to 16 whole numbers, separated by spaces.');
    expect(parseSparse('1 2.5', 'min', '0', '0').error).toBe('"2.5" is not a whole number from −999 to 999.');
    expect(parseSparse('1 1000', 'min', '0', '0').error).toBe('"1000" is not a whole number from −999 to 999.');
    expect(parseSparse('1 2', 'sum', '0', '0').error).toBe('Choose minimum, maximum or GCD.');
    expect(parseSparse('1 2 3', 'min', '3', '2').error).toBe('The left end l is a position from 0 to 2.');
    expect(parseSparse('1 2 3', 'min', '', '2').error).toBe('The left end l is a position from 0 to 2.');
    expect(parseSparse('1 2 3', 'min', '0', '5').error).toBe('The right end r is a position from 0 to 2.');
    expect(parseSparse('1 2 3', 'min', '2', '1').error).toBe('The left end l must not be after the right end r.');
    expect(parseSparse('0 0', 'gcd', '0', '1').error).toBe('For GCD, at least one number must not be 0.');
  });
});
