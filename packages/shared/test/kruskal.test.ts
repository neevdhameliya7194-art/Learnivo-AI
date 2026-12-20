import { describe, expect, it } from 'vitest';
import { averageRanks, parseKruskal, solveKruskal, type KruskalAlpha } from '../src/kruskal';

const run = (groups: string[], alpha: KruskalAlpha = 0.05) => {
  const p = parseKruskal(groups, alpha);
  if (!p.values) throw new Error(p.error);
  return solveKruskal(p.values);
};

describe('Kruskal–Wallis H test', () => {
  it('textbook three groups of six with no ties: H = 2.854, p = 0.24', () => {
    const r = run(['27 2 4 18 7 9', '20 8 14 36 21 22', '34 31 3 23 30 6']);
    expect(r.h).toBeCloseTo(2.8538, 4);
    expect(r.p).toBeCloseTo(0.2401, 4);
    expect(r.reject).toBe(false);
    expect(r.groups.map((g) => g.rankSum)).toEqual([39, 65, 67]);
    expect(r.ties).toEqual([]);
    expect(r.correction).toBe(1);
    expect(r.answer).toBe('H = 2.854 with 2 degrees of freedom does not exceed the critical value 5.991 (p = 0.2401), so do not reject H₀ at the 5% level.');
  });

  it('by hand: 1 2 | 3 4 | 5 6 gives H = 12/42 × 89.5 − 21 = 4.571 and warns about small groups', () => {
    const r = run(['1 2', '3 4', '5 6'], 0.1);
    expect(r.h).toBeCloseTo(4 + 4 / 7, 12);
    expect(r.lines[6]).toBe('H = 12/(N(N + 1)) × ΣR²/n − 3(N + 1) = 12/(6 × 7) × 89.5 − 3 × 7 = 4.571');
    expect(r.small).toBe(true);
    expect(r.lines[r.lines.length - 1]).toContain('fewer than 5 values');
  });

  it('tie correction: average ranks and C = 1 − Σ(t³ − t)/(N³ − N)', () => {
    const r = run(['68 72 77 42 53', '72 53 63 53 48', '60 82 64 75 72', '48 61 57 64 50']);
    expect(r.groups[1]!.ranks).toEqual([16, 6, 11, 6, 2.5]);
    expect(r.ties).toEqual([2, 3, 2, 3]);
    expect(r.correction).toBeCloseTo(1 - 60 / 7980, 12);
    expect(r.answer).toBe('H = 5.196 with 3 degrees of freedom does not exceed the critical value 7.815 (p = 0.1580), so do not reject H₀ at the 5% level.');
    expect(r.lines[8]).toBe('Ties (2 values, 3 values, 2 values, 3 values): C = 1 − Σ(t³ − t)/(N³ − N) = 1 − 60/7980 = 0.9925, so H = 5.157/0.9925 = 5.196');
  });

  it('clear difference is rejected at 1%', () => {
    const r = run(['12.1 14.3 13.8 15.0 12.9 13.2', '16.4 17.1 15.9 18.2 16.8 17.5', '14.9 15.2 16.0 14.4 15.6 15.1'], 0.01);
    expect(r.reject).toBe(true);
    expect(r.answer).toBe('H = 13.93 with 2 degrees of freedom exceeds the critical value 9.21 (p = 0.0009), so reject H₀ at the 1% level.');
  });

  it('matches the variance-of-ranks formula on random data with ties; rank sums add to N(N + 1)/2', () => {
    let seed = 3;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 150; t++) {
      const k = 2 + Math.floor(rnd() * 5);
      const groups = Array.from({ length: k }, () => Array.from({ length: 2 + Math.floor(rnd() * 8) }, () => Math.floor(rnd() * 15)));
      const p = parseKruskal(groups.map((g) => g.join(' ')), 0.05);
      if (!p.values) continue;
      const r = solveKruskal(p.values);
      const ranks = r.groups.flatMap((g) => g.ranks);
      const N = ranks.length;
      const mean = (N + 1) / 2;
      const between = r.groups.reduce((a, g) => a + g.n * (g.meanRank - mean) ** 2, 0);
      const all = ranks.reduce((a, x) => a + (x - mean) ** 2, 0);
      expect(r.h).toBeCloseTo(((N - 1) * between) / all, 9);
      expect(r.groups.reduce((a, g) => a + g.rankSum, 0)).toBeCloseTo((N * (N + 1)) / 2, 9);
      expect(r.p).toBeGreaterThanOrEqual(0);
      expect(r.p).toBeLessThanOrEqual(1);
      expect(r.reject).toBe(r.h > r.critical);
    }
  });

  it('average ranks of tied values', () => {
    expect(averageRanks([5, 1, 5, 3, 5])).toEqual({ ranks: [4, 1, 4, 2, 4], ties: [3] });
  });

  it('clear mistakes', () => {
    expect(parseKruskal(['1 2 3', '', ''], 0.05).error).toBe('Type the values of at least 2 groups, separated by spaces.');
    expect(parseKruskal(['1 x 3', '4 5'], 0.05).error).toBe('Group A: "x" is not a number.');
    expect(parseKruskal(['1', '2'], 0.05).error).toBe('Use at least 4 values in all, or there is too little to rank.');
    expect(parseKruskal(['3 3', '3 3'], 0.05).error).toBe('Every value is the same, so the ranks are all tied and H cannot be worked out.');
    expect(parseKruskal(['1 2', '2000000 3'], 0.05).error).toBe('Group B: 2000000 is too large. Use values between −1,000,000 and 1,000,000.');
    expect(parseKruskal(['1 2', Array.from({ length: 26 }, (_, i) => i).join(' ')], 0.05).error).toBe('Group B: use 25 values or fewer.');
    expect(parseKruskal(['1', '2', '3', '4', '5', '6', '7'], 0.05).error).toBe('Use 6 groups or fewer.');
    // Negative numbers written with a proper minus sign are accepted.
    expect(parseKruskal(['−1 2', '3 −4'], 0.05).values?.groups).toEqual([[-1, 2], [3, -4]]);
  });
});
