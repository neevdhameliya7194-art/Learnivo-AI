/**
 * Power of a z-test for a mean (σ known): the two errors, the power, and the sample size for a wanted power.
 * The test rejects H₀: μ = μ₀ when x̄ is beyond the critical value; power = P(reject) when the mean is really μ₁.
 * Critical values are the ones printed in tables. Deterministic, no AI.
 */
import { phi } from './statlab';
import type { ZAlpha, ZTail } from './ztest';

export const TESTPOWER_LIMITS = { n: 100000, value: 1e6, maxNeeded: 1_000_000 } as const;

const CRITICAL: Record<'one' | 'two', Record<string, number>> = {
  one: { '0.1': 1.282, '0.05': 1.645, '0.01': 2.326 },
  two: { '0.1': 1.645, '0.05': 1.96, '0.01': 2.576 },
};

export interface TestPowerInput {
  mu0: number;
  mu1: number;
  sigma: number;
  n: number;
  tail: ZTail;
  alpha: ZAlpha;
  /** Wanted power, such as 0.8. */
  want: number;
}

export interface TestPowerResult {
  input: TestPowerInput;
  critical: number;
  se: number;
  /** Limits of the acceptance region for x̄; −∞ or ∞ on an open side. */
  low: number;
  high: number;
  beta: number;
  power: number;
  /** (μ₁ − μ₀)/σ */
  effect: number;
  /** Smallest sample for the wanted power, or null when none up to a million is enough. */
  needed: number | null;
  /** The true mean lies on the side at which this test does not look. */
  wrongSide: boolean;
  answer: string;
}

const four = (v: number) => String(Number(v.toPrecision(4)) + 0).replace('-', '−');

/** A sample mean, rounded to about a hundredth of the standard error. */
export function showMean(v: number, se: number): string {
  const digits = Math.min(6, Math.max(0, 2 - Math.floor(Math.log10(se))));
  return String(Number(v.toFixed(digits)) + 0).replace('-', '−');
}

export function zCritical(tail: ZTail, alpha: ZAlpha): number {
  return CRITICAL[tail === 'two' ? 'two' : 'one'][String(alpha)]!;
}

/** Chance that the test rejects H₀ when the mean is μ₁, for a sample of n. */
export function testPower(x: TestPowerInput, n = x.n): number {
  const z = zCritical(x.tail, x.alpha);
  const shift = ((x.mu1 - x.mu0) / x.sigma) * Math.sqrt(n);
  const above = phi(shift - z);
  const below = phi(-shift - z);
  return x.tail === 'greater' ? above : x.tail === 'less' ? below : above + below;
}

export function solveTestPower(input: TestPowerInput): TestPowerResult {
  const { mu0, mu1, sigma, n, tail, alpha, want } = input;
  const critical = zCritical(tail, alpha);
  const se = sigma / Math.sqrt(n);
  const low = tail === 'greater' ? -Infinity : mu0 - critical * se;
  const high = tail === 'less' ? Infinity : mu0 + critical * se;
  const power = testPower(input);
  const wrongSide = (tail === 'greater' && mu1 < mu0) || (tail === 'less' && mu1 > mu0);
  let needed: number | null = null;
  if (!wrongSide && testPower(input, TESTPOWER_LIMITS.maxNeeded) >= want) {
    // Power only grows with n here, so halve the range.
    let lo = 0;
    let hi: number = TESTPOWER_LIMITS.maxNeeded;
    while (hi - lo > 1) {
      const mid = Math.floor((lo + hi) / 2);
      if (testPower(input, mid) >= want) hi = mid;
      else lo = mid;
    }
    needed = hi;
  }
  const answer = wrongSide
    ? `Power ${four(power)}. This test looks only for a ${tail === 'greater' ? 'larger' : 'smaller'} mean, so it cannot find a mean of ${four(mu1)}.`
    : `Power ${four(power)}: with ${n} value${n === 1 ? '' : 's'} the test finds the difference in ${four(power * 100)}% of the samples. ${needed === null ? `For ${four(want * 100)}% even a million values are not enough.` : `For ${four(want * 100)}% it needs ${needed}.`}`;
  return { input, critical, se, low, high, beta: 1 - power, power, effect: (mu1 - mu0) / sigma, needed, wrongSide, answer };
}

export function parseTestPower(t: { mu0: string; mu1: string; sigma: string; n: string; want: string; tail: ZTail; alpha: ZAlpha }): { values?: TestPowerInput; error?: string } {
  const num = (s: string) => {
    const v = s.trim().replace(/−/g, '-');
    return /^-?(\d+\.?\d*|\.\d+)$/.test(v) && Math.abs(Number(v)) <= TESTPOWER_LIMITS.value ? Number(v) : NaN;
  };
  const mu0 = num(t.mu0);
  if (Number.isNaN(mu0)) return { error: 'Type the mean of H₀ as a number, such as 50.' };
  const mu1 = num(t.mu1);
  if (Number.isNaN(mu1)) return { error: 'Type the real mean as a number, such as 52.' };
  if (mu0 === mu1) return { error: 'The real mean equals the mean of H₀. Then there is no difference to find.' };
  const sigma = num(t.sigma);
  if (!(sigma > 0)) return { error: 'The standard deviation σ must be more than 0.' };
  const n = num(t.n);
  if (!Number.isInteger(n) || n < 1 || n > TESTPOWER_LIMITS.n) return { error: `The sample size must be a whole number from 1 to ${TESTPOWER_LIMITS.n}.` };
  const want = num(t.want.replace('%', '')) / 100;
  if (!(want >= 0.5 && want <= 0.999)) return { error: 'The wanted power must be 50 to 99.9%.' };
  return { values: { mu0, mu1, sigma, n, tail: t.tail, alpha: t.alpha, want } };
}
