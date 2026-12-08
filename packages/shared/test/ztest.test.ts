import { describe, expect, it } from 'vitest';
import { phi } from '../src/statlab';
import { Z_ALPHAS, Z_TAILS, parseZ, showZ, solveZ } from '../src/ztest';

const b = { mean: 52, mu0: 50, sigma: 6, n: 36 };

describe('z-test for a mean', () => {
  it('two-tailed at 5%: rejected', () => {
    const r = solveZ({ ...b, tail: 'two', alpha: 0.05 });
    expect(r.answer).toBe('z = 2: reject H₀ at 5%');
    expect(r.lines.map((l) => l.text)).toEqual([
      'H₀: μ = 50 against H₁: μ ≠ 50, at the 5% level of significance.',
      'Standard error: σ/√n = 6/√36 = 1',
      'Test statistic: z = (x̄ − μ₀)/(σ/√n) = (52 − 50)/1 = 2',
      'Critical region for a two-tailed test at 5%: reject H₀ when |z| > 1.96.',
      'p-value: 2 × P(Z > 2) = 0.0455',
      'z = 2 is in the critical region, so H₀ is rejected: the sample gives evidence at the 5% level that the mean is not 50.',
      '95% confidence interval for the mean: x̄ ± 1.96 × σ/√n = 52 ± 1.96 = (50.04, 53.96)',
    ]);
  });

  it('the same sample at 1%, and one-tailed', () => {
    const strict = solveZ({ ...b, tail: 'two', alpha: 0.01 });
    expect(strict.answer).toBe('z = 2: do not reject H₀ at 1%');
    expect(strict.lines[5]!.text).toBe('z = 2 is not in the critical region, so H₀ is not rejected: the sample does not give enough evidence at the 1% level that the mean is different from 50. This does not prove that H₀ is true.');
    expect(strict.lines[6]!.text).toBe('99% confidence interval for the mean: x̄ ± 2.576 × σ/√n = 52 ± 2.576 = (49.42, 54.58)');
    const right = solveZ({ ...b, tail: 'greater', alpha: 0.05 });
    expect(right.lines[3]!.text).toBe('Critical region for a one-tailed test at 5%: reject H₀ when z > 1.645.');
    expect(right.lines[4]!.text).toBe('p-value: P(Z > 2) = 0.0228');
    expect(right.reject).toBe(true);
    const left = solveZ({ ...b, tail: 'less', alpha: 0.05 });
    expect(left.lines[4]!.text).toBe('p-value: P(Z < 2) = 0.9772');
    expect(left.answer).toBe('z = 2: do not reject H₀ at 5%');
  });

  it('a left-tailed test that rejects, and a huge statistic', () => {
    const r = solveZ({ mean: 1570, mu0: 1600, sigma: 120, n: 100, tail: 'less', alpha: 0.01 });
    expect(r.answer).toBe('z = −2.5: reject H₀ at 1%');
    expect(r.lines[2]!.text).toBe('Test statistic: z = (x̄ − μ₀)/(σ/√n) = (1570 − 1600)/12 = −2.5');
    expect(r.lines[4]!.text).toBe('p-value: P(Z < −2.5) = 0.0062');
    expect(r.lines[5]!.text).toBe('z = −2.5 is in the critical region, so H₀ is rejected: the sample gives evidence at the 1% level that the mean is less than 1600.');
    const big = solveZ({ mean: 70, mu0: 50, sigma: 5, n: 100, tail: 'two', alpha: 0.1 });
    expect(big.lines[4]!.text).toBe('p-value: 2 × P(Z > 40) is less than 0.0001');
    expect(big.lines[6]!.text).toBe('90% confidence interval for the mean: x̄ ± 1.645 × σ/√n = 70 ± 0.8225 = (69.18, 70.82)');
  });

  it('reading the fields', () => {
    expect(parseZ('52', '50', '6', '36').values).toEqual(b);
    expect(parseZ('', '50', '6', '36').error).toBe('Type the sample mean.');
    expect(parseZ('52', 'x', '6', '36').error).toBe('"x" is not a number (the claimed mean μ₀).');
    expect(parseZ('52', '50', '0', '36').error).toBe('The standard deviation must be more than 0.');
    expect(parseZ('52', '50', '6', '1').error).toBe('The sample size must be a whole number, 2 or more.');
    expect(parseZ('52', '50', '6', '2.5').error).toBe('The sample size must be a whole number, 2 or more.');
    expect(parseZ('52', '50', '6', '').error).toBe('Type the sample size n.');
    expect(Z_ALPHAS).toEqual([0.1, 0.05, 0.01]);
    expect(Z_TAILS.map((t) => t.id)).toEqual(['two', 'greater', 'less']);
    expect([showZ(0), showZ(-2.5), showZ(1.23456)]).toEqual(['0', '−2.5', '1.235']);
  });

  it('random samples: the decision agrees with the p-value and with the confidence interval', () => {
    let seed = 41;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 600; t++) {
      const mu0 = Math.floor(rnd() * 200) - 50;
      const sigma = 1 + Math.floor(rnd() * 30);
      const n = 2 + Math.floor(rnd() * 400);
      const mean = mu0 + (rnd() - 0.5) * 8 * (sigma / Math.sqrt(n));
      const alpha = Z_ALPHAS[t % 3]!;
      for (const tail of ['two', 'greater', 'less'] as const) {
        const r = solveZ({ mean, mu0, sigma, n, tail, alpha });
        expect(r.p).toBeGreaterThanOrEqual(0);
        expect(r.p).toBeLessThanOrEqual(1);
        // Table critical values are rounded to 3 decimals, so skip samples that sit on the boundary.
        if (Math.abs(r.p - alpha) > 0.002) expect(r.reject).toBe(r.p < alpha);
        if (tail === 'two') {
          const outside = mu0 < r.low || mu0 > r.high;
          expect(r.reject).toBe(outside);
          expect((r.low + r.high) / 2).toBeCloseTo(mean, 9);
        }
      }
      const right = solveZ({ mean, mu0, sigma, n, tail: 'greater', alpha });
      const left = solveZ({ mean, mu0, sigma, n, tail: 'less', alpha });
      expect(right.p + left.p).toBeCloseTo(1, 10);
      expect(right.p).toBeCloseTo(1 - phi(right.z), 12);
    }
  });
});
