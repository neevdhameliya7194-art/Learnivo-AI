import { describe, expect, it } from 'vitest';
import { parseDistFit, solveDistFit, type DistFitModel } from '../src/distfit';
import { chiTail } from '../src/chisq';
import { choose } from '../src/statlab';

const run = (f: string, m: DistFitModel, a: 0.1 | 0.05 | 0.01 = 0.05) => {
  const p = parseDistFit(f, m, a);
  if (!p.values) throw new Error(p.error);
  return solveDistFit(p.values);
};

describe('Fitting binomial and Poisson distributions', () => {
  it('fits a Poisson to the horse-kick data (λ = 0.61) and pools the tail', () => {
    const r = run('109 65 22 3 1', 'poisson');
    expect(r.total).toBe(200);
    expect(r.param).toBeCloseTo(0.61, 12);
    expect(r.classes.map((c) => c.expected.toFixed(2))).toEqual(['108.67', '66.29', '20.22', '4.11', '0.71']);
    expect(r.classes[4]!.label).toBe('≥ 4');
    expect(r.groups.map((g) => g.label)).toEqual(['0', '1', '≥ 2']);
    expect(r.df).toBe(1);
    expect(r.answer).toBe('Poisson fit with λ = 0.61: χ² = 0.06278 on 1 degree of freedom is not above the 5% critical value 3.841, so the Poisson model fits the data.');
  });

  it('fits a binomial with n = 5, p = 0.568 and pools x = 0 and 1', () => {
    const r = run('2 14 20 34 22 8', 'binomial');
    expect(r.n).toBe(5);
    expect(r.param).toBeCloseTo(0.568, 12);
    expect(r.modelVariance).toBeCloseTo(5 * 0.568 * 0.432, 12);
    expect(r.groups.map((g) => g.label)).toEqual(['0–1', '2', '3', '4', '5']);
    expect(r.df).toBe(3);
    expect(r.answer).toBe('Binomial fit with n = 5, p = 0.568: χ² = 3.998 on 3 degrees of freedom is not above the 5% critical value 7.815, so the binomial model fits the data.');
  });

  it('rejects a Poisson model for over-dispersed data', () => {
    const r = run('30 10 10 10 20 20', 'poisson');
    expect(r.variance).toBeCloseTo(3.84, 12);
    expect(r.fits).toBe(false);
    expect(r.answer).toContain('is above the 5% critical value 9.488, so the Poisson model does not fit the data.');
    expect(r.lines.at(-1)).toContain('p-value = less than 0.0001');
  });

  it('says when too few groups are left for a test', () => {
    const r = run('3 4 2', 'poisson');
    expect(r.testable).toBe(false);
    expect(r.groups.map((g) => g.label)).toEqual(['all x']);
    expect(r.answer).toBe('Poisson fit with λ = 0.8889. After pooling classes so each expects at least 5, only 1 group is left, too few for a chi-square test (degrees of freedom = groups − 2).');
  });

  it('the level of significance changes only the critical value and the decision', () => {
    const a = run('8 34 69 43 6', 'binomial', 0.1);
    const b = run('8 34 69 43 6', 'binomial', 0.01);
    expect(a.chi).toBe(b.chi);
    expect([a.critical, b.critical]).toEqual([6.251, 11.345]);
  });

  it('matches the textbook formulas and keeps every invariant on random tables', () => {
    let seed = 11;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const fact = (x: number): number => (x <= 1 ? 1 : x * fact(x - 1));
    for (let t = 0; t < 300; t++) {
      const k = 2 + Math.floor(rnd() * 11);
      const freq = Array.from({ length: k }, () => Math.floor(rnd() * 40));
      if (freq.slice(1).every((f) => f === 0)) freq[1] = 3;
      if (freq.slice(0, -1).every((f) => f === 0)) freq[0] = 2;
      for (const model of ['binomial', 'poisson'] as const) {
        const r = run(freq.join(' '), model);
        const N = freq.reduce((a, b) => a + b, 0);
        const mean = freq.reduce((a, f, x) => a + f * x, 0) / N;
        expect(r.classes.reduce((a, c) => a + c.expected, 0)).toBeCloseTo(N, 6);
        for (const c of r.classes) {
          const direct =
            model === 'binomial'
              ? Number(choose(k - 1, c.x)) * (mean / (k - 1)) ** c.x * (1 - mean / (k - 1)) ** (k - 1 - c.x)
              : c.x < k - 1
                ? (Math.exp(-mean) * mean ** c.x) / fact(c.x)
                : c.prob;
          expect(c.prob).toBeCloseTo(direct, 10);
        }
        expect(r.groups.reduce((a, g) => a + g.observed, 0)).toBe(N);
        if (r.groups.length > 1) for (const g of r.groups) expect(g.expected).toBeGreaterThanOrEqual(5 - 1e-9);
        expect(r.df).toBe(r.groups.length - 2);
        if (r.testable) {
          expect(r.chi).toBeCloseTo(r.groups.reduce((a, g) => a + (g.observed - g.expected) ** 2 / g.expected, 0), 10);
          expect(r.p).toBeCloseTo(chiTail(r.chi, r.df), 12);
          expect(r.fits).toBe(r.chi <= r.critical);
        }
      }
    }
  });

  it('clear mistakes', () => {
    expect(parseDistFit('', 'poisson', 0.05).error).toBe('Type the frequencies for x = 0, 1, 2, … such as 109 65 22 3 1.');
    expect(parseDistFit('3 x 2', 'poisson', 0.05).error).toBe('"x" is not a whole number of 0 or more. Frequencies are counts.');
    expect(parseDistFit('3 2.5', 'poisson', 0.05).error).toBe('"2.5" is not a whole number of 0 or more. Frequencies are counts.');
    expect(parseDistFit('3 2000000', 'poisson', 0.05).error).toBe('Use frequencies of 1,000,000 or less.');
    expect(parseDistFit('7', 'poisson', 0.05).error).toBe('Give 2 to 12 frequencies (x = 0 up to x = 11).');
    expect(parseDistFit('1 1 1 1 1 1 1 1 1 1 1 1 1', 'poisson', 0.05).error).toBe('Give 2 to 12 frequencies (x = 0 up to x = 11).');
    expect(parseDistFit('0 0 0', 'binomial', 0.05).error).toBe('The frequencies add up to 0. At least one observation is needed.');
    expect(parseDistFit('5 0 0', 'poisson', 0.05).error).toBe('Every observation is at x = 0, so the fitted λ would be 0. The data need some spread to fit a model.');
    expect(parseDistFit('5 0 0', 'binomial', 0.05).error).toBe('Every observation is at x = 0, so the fitted p would be 0. The data need some spread to fit a model.');
    expect(parseDistFit('0 0 4', 'binomial', 0.05).error).toBe('Every observation is at x = n = 2, so the fitted p would be 1. The data need some spread to fit a model.');
    expect(parseDistFit('0 0 4', 'poisson', 0.05).values).toBeDefined();
  });
});
