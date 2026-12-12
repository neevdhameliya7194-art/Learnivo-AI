import { describe, expect, it } from 'vitest';
import { ANOVA_ALPHAS, fQuantileUpper, fUpper, parseAnova, solveAnova } from '../src/anova';
import { solveT } from '../src/ttest';

describe('one-way ANOVA', () => {
  it('three groups of six: the textbook example', () => {
    const r = solveAnova({ names: ['A', 'B', 'C'], groups: [[6, 8, 4, 5, 3, 4], [8, 12, 9, 11, 6, 8], [13, 9, 11, 8, 7, 12]], alpha: 0.05 });
    expect(r.answer).toBe('F = 9.265: reject H₀ at 5%');
    expect(r.lines.map((l) => l.text)).toEqual([
      'H₀: all 3 group means are equal (μA = μB = μC). H₁: at least one mean is different.',
      'Group means: A = 30/6 = 5, B = 54/6 = 9, C = 60/6 = 10',
      'Grand mean of all 18 values: 144/18 = 8',
      'Between groups: SSB = Σ nᵢ(x̄ᵢ − x̄)² = 6(5 − 8)² + 6(9 − 8)² + 6(10 − 8)² = 84',
      'Within groups: SSW = Σ (x − x̄ᵢ)² in each group = 16 + 24 + 28 = 68',
      'Total: SST = Σ (x − x̄)² = 152, which equals SSB + SSW = 152',
      'Mean squares: MSB = SSB/(k − 1) = 84/2 = 42; MSW = SSW/(N − k) = 68/15 = 4.533',
      'F = MSB/MSW = 42/4.533 = 9.265 with (2, 15) degrees of freedom',
      'Critical value at 5%: F(2, 15) = 3.682. Reject H₀ when F is larger.',
      'p-value: P(F > 9.265) = 0.0024',
      'F = 9.265 is more than 3.682, so H₀ is rejected: at the 5% level at least one group mean differs. ANOVA does not say which one.',
    ]);
    // At 1% the critical value rises to 6.359 and H₀ is still rejected.
    const strict = solveAnova({ ...r.input, alpha: 0.01 });
    expect(showRounded(strict.critical)).toBe(6.359);
    expect(strict.reject).toBe(true);
  });

  it('the critical values agree with printed F tables', () => {
    expect(fQuantileUpper(0.05, 2, 15)).toBeCloseTo(3.68, 2);
    expect(fQuantileUpper(0.05, 1, 10)).toBeCloseTo(4.96, 2);
    expect(fQuantileUpper(0.01, 3, 20)).toBeCloseTo(4.94, 2);
    expect(fQuantileUpper(0.1, 4, 30)).toBeCloseTo(2.14, 2);
    expect(fQuantileUpper(0.05, 5, 24)).toBeCloseTo(2.62, 2);
    // d1 = 2 has the closed form P(F > f) = (1 + 2f/d2)^(−d2/2).
    for (const f of [0.3, 1, 2.5, 6]) for (const d2 of [4, 10, 25]) expect(fUpper(f, 2, d2)).toBeCloseTo((1 + (2 * f) / d2) ** (-d2 / 2), 10);
    expect(fUpper(0, 3, 10)).toBe(1);
  });

  it('with two groups F is the square of the pooled t statistic', () => {
    let seed = 11;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (let trial = 0; trial < 40; trial++) {
      const a = Array.from({ length: 3 + Math.floor(rnd() * 6) }, () => Math.round(rnd() * 40));
      const b = Array.from({ length: 3 + Math.floor(rnd() * 6) }, () => Math.round(rnd() * 40 + 5));
      const parsed = parseAnova([a.join(' '), b.join(' ')], 0.05);
      if (!parsed.values) continue;
      const r = solveAnova(parsed.values);
      const mean = (x: number[]) => x.reduce((s, v) => s + v, 0) / x.length;
      const sd = (x: number[]) => Math.sqrt(x.reduce((s, v) => s + (v - mean(x)) ** 2, 0) / (x.length - 1));
      const t = solveT({ kind: 'pooled', mean1: mean(a), sd1: sd(a), n1: a.length, mean2: mean(b), sd2: sd(b), n2: b.length, mu0: 0, first: [], second: [], tail: 'two', alpha: 0.05 });
      expect(r.f).toBeCloseTo(t.t ** 2, 8);
      expect(r.p).toBeCloseTo(t.p, 8);
      expect(r.dfw).toBe(t.df);
    }
  });

  it('SST = SSB + SSW, and the decision matches the p-value, on random groups', () => {
    let seed = 5;
    const rnd = () => {
      seed = (seed * 48271) % 2147483647;
      return seed / 2147483647;
    };
    for (let trial = 0; trial < 60; trial++) {
      const k = 2 + Math.floor(rnd() * 5);
      const texts = Array.from({ length: k }, (_, g) => Array.from({ length: 2 + Math.floor(rnd() * 7) }, () => (rnd() * 30 + g * rnd() * 6).toFixed(1)).join(' '));
      for (const alpha of ANOVA_ALPHAS) {
        const parsed = parseAnova(texts, alpha);
        if (!parsed.values) continue;
        const r = solveAnova(parsed.values);
        expect(r.sst).toBeCloseTo(r.ssb + r.ssw, 6);
        expect(r.reject).toBe(r.p < alpha);
        expect(r.dfb + r.dfw).toBe(r.total - 1);
        expect(r.f).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('equal means give F = 0, and adding a constant to every value changes nothing', () => {
    const r = solveAnova({ names: ['A', 'B'], groups: [[1, 3], [0, 4]], alpha: 0.05 });
    expect(r.f).toBe(0);
    expect(r.answer).toBe('F = 0: do not reject H₀ at 5%');
    expect(r.p).toBe(1);
    const base = solveAnova({ names: ['A', 'B', 'C'], groups: [[2, 4, 3], [5, 7, 6], [4, 4, 7]], alpha: 0.05 });
    const shifted = solveAnova({ names: ['A', 'B', 'C'], groups: [[102, 104, 103], [105, 107, 106], [104, 104, 107]], alpha: 0.05 });
    expect(shifted.f).toBeCloseTo(base.f, 9);
  });

  it('parsing and mistakes', () => {
    expect(parseAnova(['1, 2 3', '', '4;5'], 0.1).values).toEqual({ names: ['A', 'C'], groups: [[1, 2, 3], [4, 5]], alpha: 0.1 });
    expect(parseAnova(['−2 3', '4 5'], 0.05).values!.groups[0]).toEqual([-2, 3]);
    expect(parseAnova(['1 2 3', '', ''], 0.05).error).toBe('Type the values of at least 2 groups, separated by spaces.');
    expect(parseAnova(['1 x', '2 3'], 0.05).error).toBe('Group A: "x" is not a number.');
    expect(parseAnova(['1 2', '3 2000000'], 0.05).error).toBe('Group B: 2000000 is too large. Use values between −1,000,000 and 1,000,000.');
    expect(parseAnova(['1', '2', '3'], 0.05).error).toBe('Some group needs at least 2 values: with one value per group there is no variation within groups to compare with.');
    expect(parseAnova(['4 4 4', '6 6'], 0.05).error).toBe('Every value inside each group is the same, so there is no variation within groups and F cannot be worked out.');
    expect(parseAnova([Array.from({ length: 41 }, () => '1').join(' '), '2 3'], 0.05).error).toBe('Group A: use 40 values or fewer.');
    expect(parseAnova(['1 2', '1 2', '1 2', '1 2', '1 2', '1 2', '1 2'], 0.05).error).toBe('Use 6 groups or fewer.');
  });
});

function showRounded(x: number) {
  return Math.round(x * 1000) / 1000;
}
