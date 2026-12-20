import { describe, expect, it } from 'vitest';
import { equiDepthBuckets, equiWidthBuckets, fmtHistSel, histMatching, HISTSEL_OPS, parseHistSel, solveHistSel, type HistSelOp } from '../src/histsel';

const V = [3, 5, 7, 8, 8, 9, 10, 10, 10, 11, 12, 12, 13, 14, 15, 15, 16, 18, 21, 25, 30, 34, 41, 48, 55, 62, 70, 85, 90, 99];
const solve = (values: number[], buckets: number, op: HistSelOp, c: number, d = c) => solveHistSel({ values, buckets, op, c, d });

describe('histograms for selectivity estimation', () => {
  it('a skewed column: equi-width wastes buckets on the sparse tail, equi-depth follows the data', () => {
    expect(equiWidthBuckets(V, 5)).toEqual([
      { lo: 3, hi: 21, count: 19 },
      { lo: 22, hi: 40, count: 3 },
      { lo: 41, hi: 60, count: 3 },
      { lo: 61, hi: 79, count: 2 },
      { lo: 80, hi: 99, count: 3 },
    ]);
    expect(equiDepthBuckets(V, 5)).toEqual([
      { lo: 3, hi: 9, count: 6 },
      { lo: 10, hi: 12, count: 6 },
      { lo: 13, hi: 18, count: 6 },
      { lo: 21, hi: 48, count: 6 },
      { lo: 55, hi: 99, count: 6 },
    ]);
    const r = solve(V, 5, '<=', 15);
    expect(r.trueCount).toBe(16);
    expect(r.catalogue).toBeCloseTo((30 * 13) / 97, 12);
    expect(r.widthEstimate).toBeCloseTo(13, 12); // 19 × 13/19
    expect(r.depthEstimate).toBeCloseTo(15, 12); // 6 + 6 + 6 × 3/6
    expect(r.answer).toBe(
      'A ≤ 15 is true for 16 of the 30 rows (selectivity 0.5333). Estimates: catalogue only 4.021, equi-width 13, equi-depth 15 (with 5 buckets). Closest: equi-depth, off by 1 row.',
    );
  });

  it('equality uses N/V(A) without a histogram and one integer of the bucket with one', () => {
    const r = solve(V, 5, '=', 10);
    expect(r.distinct).toBe(25);
    expect(r.catalogue).toBeCloseTo(1.2, 12);
    expect(r.catalogueHow).toBe('N / V(A) = 30 / 25');
    expect(r.widthEstimate).toBeCloseTo(1, 12);
    expect(r.depthEstimate).toBeCloseTo(2, 12);
    expect(solve(V, 5, '=', 200).catalogueHow).toBe('200 is outside 3…99, so 0');
    expect(solve(V, 5, '=', 10.5).widthEstimate).toBe(0);
  });

  it('a range in the tail, and ties between methods', () => {
    const r = solve(V, 5, 'between', 30, 60);
    expect(r.depthEstimate).toBeCloseTo(6 * (19 / 28) + 6 * (6 / 45), 12);
    expect(r.answer).toContain('Closest: equi-depth, off by 0.1286 rows.');
    const t = solve([1, 2, 2, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 5, 6, 7, 8, 9, 10], 4, '>', 5);
    expect(t.answer).toContain('The equi-width and equi-depth estimates are exact here.');
    expect(solve([1, 2, 3, 4], 2, '<=', 4).answer).toContain('All three are exact here.');
  });

  it('every histogram adds up: all buckets hold N rows, and complementary predicates sum to N (random columns)', () => {
    let seed = 5;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let k = 0; k < 300; k++) {
      const n = 2 + Math.floor(rnd() * 60);
      const values = Array.from({ length: n }, () => Math.floor(rnd() * rnd() * 200) - 20);
      const min = Math.min(...values);
      const max = Math.max(...values);
      if (min === max) continue;
      const B = 2 + Math.floor(rnd() * Math.min(9, n - 1, max - min));
      const w = equiWidthBuckets(values, B);
      const d = equiDepthBuckets(values, B);
      expect(w.reduce((s, b) => s + b.count, 0)).toBe(n);
      expect(d.reduce((s, b) => s + b.count, 0)).toBe(n);
      const widths = w.map((b) => b.hi - b.lo + 1);
      expect(Math.max(...widths) - Math.min(...widths)).toBeLessThanOrEqual(1);
      const counts = d.map((b) => b.count);
      expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
      const c = min + Math.floor(rnd() * (max - min + 1));
      const le = solve(values, B, '<=', c);
      const gt = solve(values, B, '>', c);
      expect(le.trueCount + gt.trueCount).toBe(n);
      expect(le.widthEstimate + gt.widthEstimate).toBeCloseTo(n, 9);
      expect(le.depthEstimate + gt.depthEstimate).toBeCloseTo(n, 9);
      expect(le.catalogue + gt.catalogue).toBeCloseTo(n, 9);
      // Equality estimates over every integer of the range also add up to N.
      let sumW = 0;
      for (let v = min; v <= max; v++) sumW += solve(values, B, '=', v).widthEstimate;
      expect(sumW).toBeCloseTo(n, 9);
      // A predicate true everywhere is estimated exactly.
      expect(solve(values, B, 'between', min, max).depthEstimate).toBeCloseTo(n, 9);
    }
  });

  it('counts matching integers for every comparison', () => {
    expect(histMatching('<', 5, 5, 1, 10)).toBe(4);
    expect(histMatching('<', 5.5, 5.5, 1, 10)).toBe(5);
    expect(histMatching('<=', 5.5, 5.5, 1, 10)).toBe(5);
    expect(histMatching('>', 5.5, 5.5, 1, 10)).toBe(5);
    expect(histMatching('>=', 5, 5, 1, 10)).toBe(6);
    expect(histMatching('between', 3, 4, 5, 10)).toBe(0);
    expect(histMatching('=', 7, 7, 1, 10)).toBe(1);
    expect(HISTSEL_OPS).toHaveLength(6);
  });

  it('parses and rejects bad input with friendly messages', () => {
    expect(parseHistSel('3, 5;7  9', '2', 'between', '4', '8').values).toEqual({ values: [3, 5, 7, 9], buckets: 2, op: 'between', c: 4, d: 8 });
    expect(parseHistSel('5', '2', '=', '5', '').error).toBe('Type at least two column values, such as 12 15 15 18 40.');
    expect(parseHistSel(Array(81).fill('1').join(' '), '2', '=', '1', '').error).toBe('Use at most 80 values.');
    expect(parseHistSel('1 2.5', '2', '=', '1', '').error).toBe('"2.5" is not a whole number. The column holds whole numbers from −1000000 to 1000000.');
    expect(parseHistSel('4 4 4', '2', '=', '4', '').error).toBe('Every value is the same, so there is nothing to divide into buckets. Use at least two different values.');
    expect(parseHistSel('1 2 3', '1', '=', '1', '').error).toBe('The number of buckets is a whole number from 2 to 10.');
    expect(parseHistSel('1 2 3', '11', '=', '1', '').error).toBe('The number of buckets is a whole number from 2 to 10.');
    expect(parseHistSel('1 1 1 2', '3', '=', '1', '').error).toBe('3 buckets is more than the 2 whole numbers from 1 to 2. Use fewer buckets.');
    expect(parseHistSel('1 9 5', '4', '=', '1', '').error).toBe('4 buckets is more than the 3 rows. Use fewer buckets.');
    expect(parseHistSel('1 9', '2', '=', 'x', '').error).toBe('Type the constant c to compare with, such as 30.');
    expect(parseHistSel('1 9', '2', 'between', '3', '').error).toBe('Type the upper end of the range.');
    expect(parseHistSel('1 9', '2', 'between', '5', '3').error).toBe('The upper end of the range must not be below the lower end.');
  });

  it('formats with 4 significant figures and a proper minus sign', () => {
    expect(fmtHistSel(-3)).toBe('−3');
    expect(fmtHistSel(4.0206)).toBe('4.021');
  });
});
