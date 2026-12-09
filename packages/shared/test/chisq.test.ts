import { describe, expect, it } from 'vitest';
import { CHI_ALPHAS, chiCritical, chiTail, parseChi, solveChi } from '../src/chisq';

describe('chi-square goodness of fit', () => {
  it('a die rolled 120 times', () => {
    const r = solveChi({ observed: [18, 22, 20, 25, 15, 20], alpha: 0.05 });
    expect(r.answer).toBe('χ² = 2.9: do not reject H₀ at 5%');
    expect(r.lines.map((l) => l.text)).toEqual([
      'H₀: every category is equally likely. H₁: they are not all equally likely.',
      'Expected counts: total 120 ÷ 6 categories gives E = 20 for each',
      'Test statistic: χ² = Σ(O − E)²/E = 0.2 + 0.2 + 0 + 1.25 + 1.25 + 0 = 2.9',
      'Degrees of freedom: categories − 1 = 6 − 1 = 5',
      'Critical value at 5% with 5 degrees of freedom: 11.07. Reject H₀ when χ² is larger.',
      'p-value: P(χ² > 2.9) = 0.7154',
      'χ² = 2.9 is not more than 11.07, so H₀ is not rejected: at the 5% level the counts are consistent with the expected pattern. This does not prove the pattern is true.',
    ]);
  });

  it("Mendel's peas against the ratio 9 : 3 : 3 : 1", () => {
    const r = solveChi({ observed: [315, 108, 101, 32], ratio: [9, 3, 3, 1], alpha: 0.05 });
    expect(r.answer).toBe('χ² = 0.47: do not reject H₀ at 5%');
    expect(r.lines[1]!.text).toBe('Expected counts: total 556 shared in the ratio 9 : 3 : 3 : 1 gives E = 312.8, 104.3, 104.3, 34.75');
    expect(r.df).toBe(3);
    expect(r.p).toBeCloseTo(0.9254, 4);
  });

  it('a clear rejection, and a warning for small expected counts', () => {
    const r = solveChi({ observed: [30, 70], ratio: [1, 1], alpha: 0.01 });
    expect(r.answer).toBe('χ² = 16: reject H₀ at 1%');
    expect(r.lines[5]!.text).toBe('p-value: P(χ² > 16) is less than 0.0001');
    expect(r.lines[6]!.text).toBe('χ² = 16 is more than 6.635, so H₀ is rejected: at the 1% level the counts do not fit the expected pattern.');
    expect(r.small).toBe(false);
    const small = solveChi({ observed: [8, 2, 3], alpha: 0.05 });
    expect(small.small).toBe(true);
    expect(small.lines.at(-1)!.text).toBe('Warning: an expected count is below 5. The chi-square test is not reliable here; combine small categories or collect more data.');
  });

  it('the printed critical values agree with the computed tail probability', () => {
    for (const alpha of CHI_ALPHAS) for (let df = 1; df <= 11; df++) expect(Math.abs(chiTail(chiCritical(df, alpha), df) - alpha)).toBeLessThan(0.0002);
    // Two degrees of freedom has the closed form e^(−x/2).
    for (const x of [0.5, 2, 4.605, 9, 30]) expect(chiTail(x, 2)).toBeCloseTo(Math.exp(-x / 2), 10);
    expect(chiTail(0, 3)).toBe(1);
    // The tail falls as the statistic grows, and the decision matches the p-value.
    let last = 1;
    for (let x = 0.5; x < 40; x += 0.5) {
      const p = chiTail(x, 4);
      expect(p).toBeLessThan(last);
      last = p;
    }
    for (const observed of [[18, 22, 20, 25, 15, 20], [30, 70], [50, 30, 20], [10, 40, 25, 25]]) {
      for (const alpha of CHI_ALPHAS) {
        const r = solveChi({ observed, alpha });
        expect(r.reject).toBe(r.p < alpha);
        expect(r.expected.reduce((a, b) => a + b, 0)).toBeCloseTo(r.total, 9);
      }
    }
  });

  it('parsing and mistakes', () => {
    expect(parseChi('18, 22 20', '', 0.05).values).toEqual({ observed: [18, 22, 20], ratio: undefined, alpha: 0.05 });
    expect(parseChi('50 30 20', '2:1:1', 0.1).values).toEqual({ observed: [50, 30, 20], ratio: [2, 1, 1], alpha: 0.1 });
    expect(parseChi('', '', 0.05).error).toBe('Type the observed counts, such as 18 22 20 for three categories.');
    expect(parseChi('18', '', 0.05).error).toBe('Type at least 2 observed counts: one for each category.');
    expect(parseChi('18 2.5', '', 0.05).error).toBe('Observed: 2.5 is not a whole number. Observed values are counts.');
    expect(parseChi('18 x', '', 0.05).error).toBe('Observed: "x" is not a number of 0 or more.');
    expect(parseChi('18 22', '1 2 3', 0.05).error).toBe('The expected ratio has 3 values, but there are 2 observed counts.');
    expect(parseChi('18 22', '1 0', 0.05).error).toBe('Every expected share must be more than 0: a category that is never expected cannot be tested.');
    expect(parseChi('0 0', '', 0.05).error).toBe('The observed counts cannot all be 0.');
    expect(parseChi('1 2 3 4 5 6 7 8 9 10 11 12 13', '', 0.05).error).toBe('Use 12 categories or fewer.');
  });
});
