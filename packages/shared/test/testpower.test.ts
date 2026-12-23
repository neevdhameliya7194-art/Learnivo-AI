import { describe, expect, it } from 'vitest';
import { parseTestPower, showMean, solveTestPower, testPower, type TestPowerInput } from '../src/testpower';
import type { ZAlpha, ZTail } from '../src/ztest';

const base = { mu0: '50', mu1: '52', sigma: '6', n: '36', want: '80', tail: 'greater' as ZTail, alpha: 0.05 as ZAlpha };
const run = (o: Partial<typeof base> = {}) => {
  const p = parseTestPower({ ...base, ...o });
  if (!p.values) throw new Error(p.error);
  return solveTestPower(p.values);
};
/** Area under a normal curve by Simpson's rule: does not use phi. */
const area = (mu: number, sd: number, a: number, b: number) => {
  const lo = Math.max(a, mu - 12 * sd);
  const hi = Math.min(b, mu + 12 * sd);
  if (hi <= lo) return 0;
  const m = 4000;
  const h = (hi - lo) / m;
  let s = 0;
  for (let i = 0; i <= m; i++) s += (i === 0 || i === m ? 1 : i % 2 ? 4 : 2) * Math.exp(-0.5 * ((lo + i * h - mu) / sd) ** 2);
  return (s * h) / 3 / (sd * Math.sqrt(2 * Math.PI));
};

describe('power of a test', () => {
  it('textbook case: μ₀ 50, μ₁ 52, σ 6, n 36, right-tailed 5%', () => {
    const r = run();
    expect(r.se).toBe(1);
    expect(r.high).toBeCloseTo(51.645, 9);
    expect([showMean(104.1577878, 2.12), showMean(100.8225, 0.5), showMean(-1234.56, 300)]).toEqual(['104.16', '100.823', '−1235']);
    // β = P(Z < 51.645 − 52) = P(Z < −0.355) = 0.3613
    expect(r.beta).toBeCloseTo(0.3613, 4);
    expect(r.power).toBeCloseTo(0.6387, 4);
    // ((1.645 + 0.8416)·6/2)² = 55.65
    expect(r.needed).toBe(56);
    expect(r.answer).toBe('Power 0.6387: with 36 values the test finds the difference in 63.87% of the samples. For 80% it needs 56.');
  });

  it('two tails and the other direction', () => {
    const two = run({ tail: 'two' });
    expect(two.low).toBeCloseTo(48.04, 9);
    expect(two.high).toBeCloseTo(51.96, 9);
    expect(two.power).toBeCloseTo(0.516, 3);
    // ((1.96 + 0.8416)·3)² = 70.6
    expect(two.needed).toBe(71);
    expect(run({ tail: 'less', mu1: '48' }).power).toBeCloseTo(run().power, 12);
    const wrong = run({ tail: 'less' });
    expect(wrong).toMatchObject({ wrongSide: true, needed: null });
    expect(wrong.power).toBeLessThan(0.05);
    expect(wrong.answer).toBe('Power 0.0001337. This test looks only for a smaller mean, so it cannot find a mean of 52.');
    expect(run({ mu1: '50.001', sigma: '100' }).answer).toContain('For 80% even a million values are not enough.');
  });

  it('agrees with areas under the curve, grows with n, and the needed n is the smallest', () => {
    let seed = 8;
    const rnd = (k: number) => Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * k);
    for (let t = 0; t < 250; t++) {
      const x: TestPowerInput = { mu0: rnd(100), mu1: 0, sigma: 1 + rnd(20), n: 1 + rnd(120), tail: (['two', 'greater', 'less'] as const)[rnd(3)]!, alpha: ([0.1, 0.05, 0.01] as const)[rnd(3)]!, want: (50 + rnd(49)) / 100 };
      x.mu1 = x.mu0 + (1 + rnd(12)) * (x.tail === 'less' ? -1 : 1) * (x.tail === 'two' && rnd(2) ? -1 : 1);
      const r = solveTestPower(x);
      expect(r.beta).toBeCloseTo(area(x.mu1, r.se, r.low, r.high), 5);
      expect(1 - area(x.mu0, r.se, r.low, r.high)).toBeCloseTo(x.alpha, 3);
      expect(testPower(x, x.n + 1)).toBeGreaterThanOrEqual(r.power);
      expect(testPower(x, r.needed!)).toBeGreaterThanOrEqual(x.want);
      if (r.needed! > 1) expect(testPower(x, r.needed! - 1)).toBeLessThan(x.want);
    }
  });

  it('clear mistakes', () => {
    const e = (o: Partial<typeof base>) => parseTestPower({ ...base, ...o }).error;
    expect(e({ mu0: '' })).toBe('Type the mean of H₀ as a number, such as 50.');
    expect(e({ mu1: 'a' })).toBe('Type the real mean as a number, such as 52.');
    expect(e({ mu1: '50.0' })).toBe('The real mean equals the mean of H₀. Then there is no difference to find.');
    expect(e({ sigma: '0' })).toBe('The standard deviation σ must be more than 0.');
    expect(e({ n: '2.5' })).toBe('The sample size must be a whole number from 1 to 100000.');
    expect(e({ want: '100' })).toBe('The wanted power must be 50 to 99.9%.');
  });
});
