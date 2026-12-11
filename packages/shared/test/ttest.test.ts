import { describe, expect, it } from 'vitest';
import { parseT, solveT, tDensity, tQuantileUpper, tUpper, type TFields, type TKind } from '../src/ttest';
import { phi } from '../src/statlab';

const F: TFields = { mean1: '', sd1: '', n1: '', mean2: '', sd2: '', n2: '', mu0: '0', first: '', second: '' };
const run = (kind: TKind, f: Partial<TFields>, tail: 'two' | 'greater' | 'less' = 'two', alpha: 0.1 | 0.05 | 0.01 = 0.05) => {
  const p = parseT(kind, { ...F, ...f });
  expect(p.error).toBeUndefined();
  return solveT({ ...p.values!, tail, alpha });
};

/** Simpson's rule on the density, as an independent check of the tail probability. */
function upperBySimpson(t: number, df: number): number {
  const a = Math.abs(t);
  const n = 4000;
  const h = a / n;
  let sum = tDensity(0, df) + tDensity(a, df);
  for (let i = 1; i < n; i++) sum += (i % 2 ? 4 : 2) * tDensity(i * h, df);
  const middle = (sum * h) / 3;
  return t >= 0 ? 0.5 - middle : 0.5 + middle;
}

describe('t distribution', () => {
  it('matches printed critical values', () => {
    const table: [number, number, number][] = [
      [0.025, 1, 12.706], [0.025, 5, 2.571], [0.025, 9, 2.262], [0.025, 20, 2.086], [0.025, 30, 2.042],
      [0.05, 10, 1.812], [0.05, 2, 2.92], [0.005, 5, 4.032], [0.005, 15, 2.947], [0.1, 8, 1.397], [0.01, 12, 2.681],
    ];
    for (const [a, df, v] of table) expect(tQuantileUpper(a, df)).toBeCloseTo(v, 3);
  });
  it('agrees with numerical integration of the density', () => {
    for (const df of [1, 2, 3.5, 7, 15, 40]) for (const t of [-2.5, -0.7, 0, 0.4, 1.3, 3]) expect(tUpper(t, df)).toBeCloseTo(upperBySimpson(t, df), 6);
  });
  it('approaches the normal for large df and is symmetric', () => {
    expect(tUpper(1.96, 100000)).toBeCloseTo(1 - phi(1.96), 4);
    expect(tQuantileUpper(0.025, 1e6)).toBeCloseTo(1.96, 2);
    expect(tUpper(-1.2, 6) + tUpper(1.2, 6)).toBeCloseTo(1, 12);
    expect(tUpper(0, 4)).toBeCloseTo(0.5, 12);
  });
  it('df = 1 is the Cauchy distribution', () => {
    for (const t of [0.3, 1, 2.7]) expect(tUpper(t, 1)).toBeCloseTo(0.5 - Math.atan(t) / Math.PI, 10);
  });
});

describe('t-tests', () => {
  it('one sample: textbook case', () => {
    const r = run('one', { mean1: '0.742', sd1: '0.04', n1: '10', mu0: '0.7' });
    expect(r.t).toBeCloseTo(3.3204, 3);
    expect(r.df).toBe(9);
    expect(r.critical).toBeCloseTo(2.262, 3);
    expect(r.reject).toBe(true);
    expect(r.answer).toBe('t = 3.32 with 9 df: reject H₀ at 5%');
    expect(r.lines.find((l) => l.id === 'ci')!.text).toBe('95% confidence interval for the mean: x̄ ± 2.262 × SE = 0.742 ± 0.02861 = (0.7134, 0.7706)');
  });
  it('pooled two-sample test', () => {
    const r = run('pooled', { mean1: '85', sd1: '4', n1: '12', mean2: '80', sd2: '5', n2: '10' });
    expect(r.sp).toBeCloseTo(Math.sqrt(20.05), 10);
    expect(r.df).toBe(20);
    expect(r.t).toBeCloseTo(2.6077, 3);
    expect(r.answer).toBe('t = 2.608 with 20 df: reject H₀ at 5%');
  });
  it('Welch test uses fractional degrees of freedom', () => {
    const r = run('welch', { mean1: '85', sd1: '4', n1: '12', mean2: '80', sd2: '9', n2: '8' });
    expect(r.df).toBeCloseTo(8.867, 3);
    expect(r.answer).toBe('t = 1.477 with 8.867 df: do not reject H₀ at 5%');
    // Equal variances and sizes: Welch and pooled agree on t and df.
    const a = run('welch', { mean1: '10', sd1: '3', n1: '15', mean2: '8', sd2: '3', n2: '15' });
    const b = run('pooled', { mean1: '10', sd1: '3', n1: '15', mean2: '8', sd2: '3', n2: '15' });
    expect(a.t).toBeCloseTo(b.t, 12);
    expect(a.df).toBeCloseTo(b.df, 10);
  });
  it('paired test is a one-sample test on the differences', () => {
    const r = run('paired', { first: '72 75 68 80 77 70', second: '75 79 70 83 76 74' }, 'greater');
    expect(r.diffs).toEqual([3, 4, 2, 3, -1, 4]);
    expect(r.answer).toBe('t = 3.273 with 5 df: reject H₀ at 5%');
    const sd = Math.sqrt(r.diffs.reduce((a, d) => a + (d - 2.5) ** 2, 0) / 5);
    const one = run('one', { mean1: '2.5', sd1: String(sd), n1: '6' }, 'greater');
    expect(one.t).toBeCloseTo(r.t, 10);
    expect(one.p).toBeCloseTo(r.p, 10);
  });
  it('tails, p-values and the confidence interval agree', () => {
    for (let i = 0; i < 200; i++) {
      const mean = Math.round((Math.sin(i) * 5 + 50) * 100) / 100;
      const sd = 1 + (i % 7);
      const n = 3 + (i % 25);
      for (const alpha of [0.1, 0.05, 0.01] as const) {
        const two = run('one', { mean1: String(mean), sd1: String(sd), n1: String(n), mu0: '50' }, 'two', alpha);
        const g = run('one', { mean1: String(mean), sd1: String(sd), n1: String(n), mu0: '50' }, 'greater', alpha);
        const l = run('one', { mean1: String(mean), sd1: String(sd), n1: String(n), mu0: '50' }, 'less', alpha);
        expect(g.p + l.p).toBeCloseTo(1, 10);
        expect(two.p).toBeCloseTo(2 * Math.min(g.p, l.p), 10);
        // Reject exactly when p < α, and (two-tailed) exactly when μ₀ is outside the interval.
        expect(two.reject).toBe(two.p < alpha);
        expect(g.reject).toBe(g.p < alpha);
        expect(two.reject).toBe(50 < two.low || 50 > two.high);
      }
    }
  });
  it('left-tailed test and a claimed difference', () => {
    const r = run('pooled', { mean1: '20', sd1: '2', n1: '8', mean2: '23', sd2: '2', n2: '8', mu0: '-1' }, 'less', 0.01);
    expect(r.t).toBeCloseTo(-2 / Math.sqrt(1), 10);
    expect(r.lines[0]!.text).toBe('H₀: μ₁ − μ₂ = −1 against H₁: μ₁ − μ₂ < −1, at the 1% level of significance.');
    expect(r.reject).toBe(false);
  });
});

describe('parseT errors', () => {
  const err = (kind: TKind, f: Partial<TFields>) => parseT(kind, { ...F, ...f }).error;
  it('names every mistake', () => {
    expect(err('one', { mean1: '', sd1: '1', n1: '5' })).toBe('Type the sample mean x̄.');
    expect(err('one', { mean1: 'abc', sd1: '1', n1: '5' })).toBe('"abc" is not a number (the sample mean x̄).');
    expect(err('one', { mean1: '1', sd1: '0', n1: '5' })).toBe('The standard deviation must be more than 0.');
    expect(err('one', { mean1: '1', sd1: '1', n1: '1' })).toBe('The size of the sample must be a whole number, 2 or more.');
    expect(err('one', { mean1: '1', sd1: '1', n1: '2.5' })).toBe('The size of the sample must be a whole number, 2 or more.');
    expect(err('one', { mean1: '1', sd1: '1', n1: '2000000' })).toBe('Use a sample size of 1,000,000 or less.');
    expect(err('one', { mean1: '1e12', sd1: '1', n1: '5' })).toBe('"1e12" is not a number (the sample mean x̄).');
    expect(err('one', { mean1: '9999999999', sd1: '1', n1: '5' })).toBe('That is too large for the sample mean x̄.');
    expect(err('one', { mean1: '1', sd1: '1', n1: '5', mu0: '' })).toBe('Type the claimed mean μ₀.');
    expect(err('pooled', { mean1: '1', sd1: '1', n1: '5', mu0: '' })).toBe('Type the claimed difference (usually 0).');
    expect(err('pooled', { mean1: '1', sd1: '1', n1: '5' })).toBe('Type the mean of sample 2.');
    expect(err('welch', { mean1: '1', sd1: '−1', n1: '5', mean2: '1', sd2: '1', n2: '5' })).toBe('The standard deviation of sample 1 must be more than 0.');
    expect(err('welch', { mean1: '1', sd1: '1', n1: '5', mean2: '1', sd2: '1', n2: '1' })).toBe('The size of sample 2 must be a whole number, 2 or more.');
    expect(err('paired', { first: '', second: '1 2' })).toBe('Type the first measurements, separated by spaces.');
    expect(err('paired', { first: '1 x', second: '1 2' })).toBe('"x" is not a number (the first measurements).');
    expect(err('paired', { first: '1 2', second: '' })).toBe('Type the second measurements, separated by spaces.');
    expect(err('paired', { first: '1 2 3', second: '1 2' })).toBe('Each subject needs two measurements: there are 3 first and 2 second values.');
    expect(err('paired', { first: '1', second: '2' })).toBe('A paired test needs at least 2 pairs.');
    expect(err('paired', { first: Array(61).fill('1').join(' '), second: Array(61).fill('2').join(' ') })).toBe('Use at most 60 pairs.');
    expect(err('paired', { first: '1 2 3', second: '2 3 4' })).toBe('All the differences are the same, so their standard deviation is 0 and t cannot be found.');
    expect(err('paired', { first: '1 2 3', second: '2 3 4.5' })).toBeUndefined();
    expect(err('paired', { first: '1 2', second: '2 3', mu0: '' })).toBe('Type the claimed difference (usually 0).');
  });
});
