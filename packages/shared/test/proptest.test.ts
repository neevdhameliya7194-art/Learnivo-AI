import { describe, expect, it } from 'vitest';
import { parseProp, propBinomialPmf, solveProp } from '../src/proptest';
import type { ZAlpha, ZTail } from '../src/ztest';

const run = (x: string, n: string, p0: string, m = '', tail: ZTail = 'two', alpha: ZAlpha = 0.05) => {
  const p = parseProp(x, n, p0, m, tail, alpha);
  if (!p.values) throw new Error(p.error);
  return solveProp(p.values);
};

/** Standard normal CDF by Simpson's rule from 0, independent of the erf used by the app. */
const cdf = (z: number) => {
  const f = (t: number) => Math.exp((-t * t) / 2) / Math.sqrt(2 * Math.PI);
  const steps = 2000;
  const h = z / steps;
  let s = f(0) + f(z);
  for (let i = 1; i < steps; i++) s += (i % 2 ? 4 : 2) * f(i * h);
  return 0.5 + (s * h) / 3;
};

let seed = 31;
const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;

describe('Test for a proportion', () => {
  it('textbook: 56 defective in 400 against a claimed 10%, right-tailed at 5%', () => {
    const r = run('56', '400', '0.1', '', 'greater');
    expect(r.phat).toBe(0.14);
    expect(r.se0).toBeCloseTo(0.015, 12);
    expect(r.z).toBeCloseTo(8 / 3, 10);
    expect(r.reject).toBe(true);
    expect(r.answer).toBe('p̂ = 0.14, z = 2.667, p-value = 0.0038: reject H₀ at 5%.');
    expect(r.lines[2]).toBe('z = (p̂ − p₀)/SE = (0.14 − 0.1)/0.015 = 2.667; reject H₀ when z > 1.645');
    expect(r.approxOk).toBe(true);
  });

  it('two-tailed coin, percentages, the interval and sample sizes', () => {
    const r = run('60', '100', '50%', '3%');
    expect(r.z).toBeCloseTo(2, 12);
    expect(r.reject).toBe(true);
    expect(r.low).toBeCloseTo(0.6 - 1.96 * Math.sqrt(0.24 / 100), 12);
    expect(r.sizeSafe).toBe(1068); // 1.96² × 0.25 / 0.03² = 1067.1
    expect(r.sizeWithPhat).toBe(1025); // 1.96² × 0.24 / 0.0009 = 1024.4
    expect(run('1', '2', '0.5', '0.05').sizeSafe).toBe(385);
    expect(r.lines.at(-1)).toBe('Sample size for a margin of ±0.03 at 95%: n = z²p(1 − p)/E² = 1025 using p̂, 1068 using the safe guess p = 0.5 (round up)');
  });

  it('small samples warn and the exact p-value is a direct binomial sum', () => {
    const r = run('3', '10', '0.1', '', 'greater');
    expect(r.approxOk).toBe(false);
    let exact = 0;
    // P(X ≥ 3) for Binomial(10, 0.1), from factorials.
    const fact = (k: number): number => (k <= 1 ? 1 : k * fact(k - 1));
    for (let k = 3; k <= 10; k++) exact += (fact(10) / (fact(k) * fact(10 - k))) * 0.1 ** k * 0.9 ** (10 - k);
    expect(r.exactP).toBeCloseTo(exact, 12);
    expect(r.lines[4]).toContain('Careful');
  });

  it('random cases: p-values match an independent normal integral, the binomial sums to 1, and the decision matches the p-value', () => {
    for (let t = 0; t < 200; t++) {
      const n = 10 + Math.floor(rnd() * 2000);
      const x = Math.floor(rnd() * (n + 1));
      const p0 = 0.05 + Math.round(rnd() * 90) / 100;
      const tail = (['two', 'greater', 'less'] as const)[Math.floor(rnd() * 3)]!;
      const alpha = ([0.1, 0.05, 0.01] as const)[Math.floor(rnd() * 3)]!;
      const r = solveProp({ x, n, p0, tail, alpha, margin: null });
      const ref = tail === 'two' ? 2 * (1 - cdf(Math.abs(r.z))) : tail === 'greater' ? 1 - cdf(r.z) : cdf(r.z);
      if (Math.abs(r.z) < 8) expect(r.p).toBeCloseTo(ref, 6);
      // Table critical values are rounded, so only check decisions clear of the boundary.
      if (Math.abs(r.p - alpha) > 0.002) expect(r.reject).toBe(r.p < alpha);
      if (n < 300) {
        let total = 0;
        for (let k = 0; k <= n; k++) total += propBinomialPmf(n, p0, k);
        expect(total).toBeCloseTo(1, 9);
      }
      expect(r.exactP).toBeGreaterThanOrEqual(0);
      expect(r.exactP).toBeLessThanOrEqual(1);
      expect(r.low).toBeLessThanOrEqual(r.phat + 1e-12);
      expect(r.high).toBeGreaterThanOrEqual(r.phat - 1e-12);
    }
  });

  it('clear mistakes', () => {
    expect(parseProp('5', '0', '0.5', '', 'two', 0.05).error).toBe('Enter the sample size n as a whole number from 1 to 100000.');
    expect(parseProp('5.5', '10', '0.5', '', 'two', 0.05).error).toBe('Enter the number of successes x as a whole number from 0 to n (10).');
    expect(parseProp('11', '10', '0.5', '', 'two', 0.05).error).toBe('Enter the number of successes x as a whole number from 0 to n (10).');
    expect(parseProp('5', '10', '1', '', 'two', 0.05).error).toBe('Enter the claimed proportion p₀ between 0 and 1 (or as a percentage, like 40%).');
    expect(parseProp('5', '10', '0.5', '0.9', 'two', 0.05).error).toBe('Enter the margin of error between 0.001 and 0.5 (or leave it empty).');
  });
});

describe('Exact and approximate decisions', () => {
  it('says when the exact test disagrees', () => {
    const p = parseProp('3', '10', '0.1', '', 'greater', 0.05);
    const r = solveProp(p.values!);
    expect(r.lines[5]).toBe('Exact binomial p-value = 0.0702, so the exact test would not reject H₀: the two decisions differ');
    const q = solveProp(parseProp('56', '400', '0.1', '', 'greater', 0.05).values!);
    expect(q.lines[5]).toBe('Exact binomial p-value = 0.0066, which gives the same decision');
  });
});
