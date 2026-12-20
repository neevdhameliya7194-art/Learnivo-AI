import { describe, expect, it } from 'vitest';
import { mleLogLik, parseMle, solveMle, type MleModel } from '../src/mle';

const run = (...a: Parameters<typeof parseMle>) => {
  const p = parseMle(...a);
  if (!p.values) throw new Error(p.error);
  return solveMle(p.values);
};

describe('Maximum likelihood estimation', () => {
  it('Bernoulli: 7 successes in 10 gives p̂ = 0.7', () => {
    const r = run('bernoulli', '1 1 0 1 1 1 0 1 0 1');
    expect(r.estimate).toBeCloseTo(0.7, 12);
    expect(r.se).toBeCloseTo(Math.sqrt(0.021), 12);
    expect(r.logLik).toBeCloseTo(7 * Math.log(0.7) + 3 * Math.log(0.3), 12);
    expect(r.answer).toBe('Bernoulli p from 10 values: the MLE is p = 0.7, log-likelihood −6.109. Standard error 0.1449, so an approximate 95% interval is 0.416 to 0.984.');
  });

  it('Poisson: λ̂ is the mean, and ℓ includes −Σ ln x!', () => {
    const r = run('poisson', '2 0 3 1 4 2');
    expect(r.estimate).toBe(2);
    expect(r.logLik).toBeCloseTo(12 * Math.log(2) - 12 - Math.log(2 * 1 * 6 * 1 * 24 * 2), 10);
    expect(r.se).toBeCloseTo(Math.sqrt(2 / 6), 12);
  });

  it('exponential: λ̂ = 1/x̄', () => {
    const r = run('exponential', '0.5 1.5 2 4');
    expect(r.estimate).toBeCloseTo(0.5, 12);
    expect(r.se).toBeCloseTo(0.25, 12);
    expect(r.logLik).toBeCloseTo(4 * Math.log(0.5) - 0.5 * 8, 12);
  });

  it('normal: μ̂ = x̄ and σ̂ divides by n, not n − 1', () => {
    const r = run('normal', '2 4 4 4 5 5 7 9');
    expect(r.estimate).toBe(5);
    expect(r.sigma).toBeCloseTo(2, 12);
    expect(r.s).toBeCloseTo(Math.sqrt(32 / 7), 12);
    expect(r.se).toBeCloseTo(2 / Math.sqrt(8), 12);
    expect(r.answer).toContain('the MLEs are μ = 5 and σ = 2');
  });

  it('uniform: θ̂ = max, with no standard error', () => {
    const r = run('uniform', '0.8 2.5 1.2 3.1 0.4');
    expect(r.estimate).toBe(3.1);
    expect(r.se).toBeNull();
    expect(r.answer).toBe('Uniform on [0, θ] from 5 values: the MLE is θ = 3.1, log-likelihood −5.657. The likelihood has no turning point here, so there is no standard-error formula.');
    expect(mleLogLik('uniform', r.input.xs, 3)).toBe(-Infinity);
  });

  it('all successes put p̂ on the edge', () => {
    const r = run('bernoulli', '1 1 1');
    expect(r.estimate).toBe(1);
    expect(r.logLik).toBe(0);
    expect(r.answer).toContain('The standard error is 0 because the estimate sits on the edge of its range');
  });

  it('the closed form beats every point of a fine grid search of the log-likelihood (random samples)', () => {
    let seed = 9;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const models: MleModel[] = ['bernoulli', 'poisson', 'exponential', 'normal', 'uniform'];
    for (let t = 0; t < 100; t++) {
      const model = models[t % 5]!;
      const n = 3 + Math.floor(rnd() * 15);
      const xs = Array.from({ length: n }, () =>
        model === 'bernoulli' ? (rnd() < 0.4 ? 1 : 0) : model === 'poisson' ? Math.floor(rnd() * 7) : model === 'normal' ? Math.round((rnd() * 20 - 5) * 10) / 10 : 0.1 + Math.round(rnd() * 50) / 10,
      );
      if (model === 'normal' && xs.every((x) => x === xs[0])) xs[0]! += 1;
      const r = solveMle({ model, xs });
      const best = mleLogLik(model, xs, r.estimate, r.sigma);
      const [lo, hi] = r.range;
      for (let i = 0; i <= 2000; i++) {
        const th = lo + ((hi - lo) * i) / 2000;
        expect(mleLogLik(model, xs, th, r.sigma)).toBeLessThanOrEqual(best + 1e-9);
      }
      expect(r.range[0]).toBeLessThanOrEqual(r.estimate);
      expect(r.range[1]).toBeGreaterThanOrEqual(r.estimate);
    }
  }, 20_000); // Fine grid search: quick alone, but over 5 s when the whole suite runs in parallel.

  it('clear mistakes', () => {
    expect(parseMle('poisson', ' ').error).toBe('Type the sample, such as 2 0 3 1 4.');
    expect(parseMle('poisson', '1 two').error).toBe('"two" is not a number this lab can use.');
    expect(parseMle('bernoulli', '1 0 2').error).toBe('Bernoulli data are 0 (failure) or 1 (success).');
    expect(parseMle('poisson', '1 2.5').error).toBe('Poisson data are counts: whole numbers 0, 1, 2, …');
    expect(parseMle('poisson', '1 2000').error).toBe('Keep Poisson counts at most 1000.');
    expect(parseMle('exponential', '1 0').error).toBe('Exponential data are waiting times, so every value must be above 0.');
    expect(parseMle('uniform', '1 -2').error).toBe('Data from a uniform distribution on [0, θ] cannot be negative.');
    expect(parseMle('uniform', '0 0').error).toBe('At least one value must be above 0 to estimate θ.');
    expect(parseMle('normal', '3').error).toBe('The normal model needs at least 2 values to estimate σ.');
    expect(parseMle('normal', '3 3 3').error).toBe('All the values are the same, so the MLE of σ would be 0. Use data that vary.');
    expect(parseMle('normal', Array(201).fill('1').join(' ')).error).toBe('Use at most 200 values.');
  });
});
