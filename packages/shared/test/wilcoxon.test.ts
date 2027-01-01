import { describe, expect, it } from 'vitest';
import { fmtWilcoxon, parseWilcoxon, solveWilcoxon, wilcoxonCounts } from '../src/wilcoxon';

const run = (...a: Parameters<typeof parseWilcoxon>) => {
  const p = parseWilcoxon(...a);
  if (!p.values) throw new Error(p.error);
  return solveWilcoxon(p.values);
};

/** Exact two-sided p by listing all 2ⁿ sign patterns of the ranks 1 … n. */
function bruteP(n: number, t: number) {
  let tail = 0;
  for (let mask = 0; mask < 1 << n; mask++) {
    let w = 0;
    for (let k = 0; k < n; k++) if (mask & (1 << k)) w += k + 1;
    if (w <= t) tail++;
  }
  return Math.min(1, (2 * tail) / 2 ** n);
}

describe('Wilcoxon signed-rank test', () => {
  it('drops a zero difference, shares tied ranks and finds T for the classic 10-pair example', () => {
    const r = run('125 115 130 140 140 115 140 125 140 135', '110 122 125 120 140 124 123 137 135 145', '0.05');
    expect(r.zeros).toBe(1);
    expect(r.n).toBe(9);
    expect(r.ranked.map((p) => `${p.d}:${p.rank}`).join(' ')).toBe('5:1.5 5:1.5 -7:3 -9:4 -10:5 -12:6 15:7 17:8 20:9');
    expect(r.pairs[4]!.rank).toBeNull();
    expect([r.wPlus, r.wMinus, r.t, r.mean]).toEqual([27, 18, 18, 22.5]);
    expect(r.ties).toEqual([2]);
    expect(r.sd).toBeCloseTo(Math.sqrt((9 * 10 * 19) / 24 - 6 / 48), 12);
    expect(r.pExact).toBeNull();
    expect(r.answer).toBe('T = 18 (W+ = 27, W− = 18, n = 9), z = 0.4743, p ≈ 0.6353 (normal approximation with tie correction) ≥ α = 0.05: no significant difference between the pairs.');
  });

  it('gives the exact p for small samples without ties, matching the critical-value table', () => {
    const r = run('72 68 80 75 64 70 77 69', '66 65 72 76 60 61 70 64', '0.05');
    expect([r.wPlus, r.wMinus, r.t]).toEqual([35, 1, 1]);
    expect(r.pExact).toBeCloseTo(4 / 256, 12);
    expect(r.answer).toBe('T = 1 (W+ = 35, W− = 1, n = 8), z = 2.31, exact p = 0.01563 < α = 0.05: reject H0; A tends to be larger than B.');
    // Table: for n = 8 the two-sided 5% critical T is 3, for n = 12 it is 13.
    expect(bruteP(8, 3)).toBeLessThan(0.05);
    expect(bruteP(8, 4)).toBeGreaterThan(0.05);
    expect(bruteP(12, 13)).toBeLessThan(0.05);
    expect(bruteP(12, 14)).toBeGreaterThan(0.05);
  });

  it('tests one sample against a claimed median when B is a single value', () => {
    const r = run('8.1 7.4 9.0 6.8 7.9 8.6 7.2 8.8 9.3 7.7 8.4 7.0', '7.5', '0.05');
    expect(r.oneSample).toBe(true);
    expect(r.ranked[0]!.d).toBe(-0.1);
    expect([r.wPlus, r.wMinus, r.t]).toEqual([62, 16, 16]);
    expect(r.answer).toBe('T = 16 (W+ = 62, W− = 16, n = 12), z = 1.765, exact p = 0.07715 ≥ α = 0.05: no significant shift from the claimed median.');
    const s = run('12 15 14 16 13 17 18', '10', '0.05');
    expect(s.answer).toBe('T = 0 (W+ = 28, W− = 0, n = 7), z = 2.282, exact p = 0.01563 < α = 0.05: reject H0; the median is above 10.');
    const u = run('2 3 1 4 5 6', '7', '0.1');
    expect(u.answer).toContain('the median is below 7.');
  });

  it('agrees with brute force on random samples, and W+ + W− = n(n + 1)/2', () => {
    let seed = 11;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let k = 0; k < 60; k++) {
      const n = 2 + Math.floor(rnd() * 11);
      const mags = Array.from({ length: 40 }, (_, i) => i + 1).sort(() => rnd() - 0.5).slice(0, n);
      const d = mags.map((m) => (rnd() < 0.5 ? -m : m));
      const b = d.map(() => Math.floor(rnd() * 50));
      const r = solveWilcoxon({ a: b.map((x, i) => x + d[i]!), b, alpha: 0.05 });
      expect(r.wPlus + r.wMinus).toBe((n * (n + 1)) / 2);
      // W+ is the sum of the ranks of positive d among |d|
      const sorted = [...mags].sort((p, q) => p - q);
      expect(r.wPlus).toBe(d.filter((x) => x > 0).reduce((s, x) => s + sorted.indexOf(x) + 1, 0));
      expect(r.pExact).toBeCloseTo(bruteP(n, r.t), 10);
    }
  });

  it('counts the W+ distribution: symmetric and summing to 2ⁿ', () => {
    const c = wilcoxonCounts(5);
    expect(c.length).toBe(16);
    expect(c.reduce((s, v) => s + v, 0)).toBe(32);
    expect(c).toEqual([...c].reverse());
    expect(c.slice(0, 6)).toEqual([1, 1, 1, 2, 2, 3]);
  });

  it('uses the normal approximation for large or tied samples', () => {
    const r = run('5 4 3 5 4 2 4 3 5 4 3 4 5 2 4 3 4 5 3 4 2 5', '4 4 4 3 3 3 3 4 3 3 4 3 3 3 3 3 3 3 3 3 3 3', '0.01');
    expect(r.zeros).toBe(3);
    expect(r.ties).toEqual([14, 5]);
    expect(r.answer).toBe('T = 45 (W+ = 145, W− = 45, n = 19), z = 2.095, p ≈ 0.03615 (normal approximation with tie correction) ≥ α = 0.01: no significant difference between the pairs.');
    // 25 distinct differences: too many for the exact count, so z is used
    const big = solveWilcoxon({ a: Array.from({ length: 25 }, (_, i) => (i % 4 === 0 ? -(i + 1) : i + 1)), b: [0], alpha: 0.05 });
    expect(big.n).toBe(25);
    expect(big.pExact).toBeNull();
    expect(big.answer).toContain('(normal approximation)');
    expect(big.pExact).toBeNull();
    expect(fmtWilcoxon(-2.5)).toBe('−2.5');
  });

  it('explains every mistake', () => {
    const e = (...a: Parameters<typeof parseWilcoxon>) => parseWilcoxon(...a).error;
    expect(e('1 x 3', '4 5 6', '0.05')).toBe('"x" in sample A is not a number.');
    expect(e('1 2 3', '4 ?', '0.05')).toBe('"?" in sample B is not a number.');
    expect(e('1', '4', '0.05')).toBe('Sample A needs at least 2 values.');
    expect(e(Array.from({ length: 31 }, (_, i) => i).join(' '), '4', '0.05')).toBe('Sample A can have at most 30 values.');
    expect(e('1 2', '', '0.05')).toBe('Sample B is empty: give one value per pair, or a single claimed median.');
    expect(e('1 2 3', '4 5', '0.05')).toBe('Sample B has 2 values but sample A has 3: pairs need one B value each, or give a single claimed median.');
    expect(e('1 2', '4 5', '5')).toBe('The significance level α is a decimal between 0 and 0.5, such as 0.05.');
    expect(e('1 2', '4 5', '0.5')).toBe('The significance level α is a decimal between 0 and 0.5, such as 0.05.');
    expect(e('3 4', '3 4', '0.05')).toBe('Every difference is zero, so there is nothing to rank.');
    expect(e('3 3', '3', '0.05')).toBe('Every difference is zero, so there is nothing to rank.');
    expect(parseWilcoxon('−1, 2; 3', '4 5 6', '.1').values).toEqual({ a: [-1, 2, 3], b: [4, 5, 6], alpha: 0.1 });
  });
});
