import { describe, expect, it } from 'vitest';
import { musaFailuresAtTime, musaIntensityAtFailures, musaIntensityAtTime, parseMusa, solveMusa, type MusaModel } from '../src/musa';

const run = (model: MusaModel, l0: string, p: string, mu: string, target: string, tau: string) => {
  const r = parseMusa(model, l0, p, mu, target, tau);
  if (!r.values) throw new Error(r.error);
  return solveMusa(r.values);
};

describe('Musa reliability growth models', () => {
  it('basic model: the textbook 200 failures, λ0 = 20 example', () => {
    const b = run('basic', '20', '200', '100', '5', '20');
    expect(b.present).toBeCloseTo(10, 12);
    expect(b.slope).toBeCloseTo(-0.1, 12);
    expect(b.moreFailures).toBeCloseTo(50, 10);
    expect(b.moreTime).toBeCloseTo(10 * Math.log(2), 10);
    expect(b.failuresAt).toBeCloseTo(200 * (1 - Math.exp(-2)), 10);
    expect(b.intensityAt).toBeCloseTo(20 * Math.exp(-2), 10);
    expect(b.answer).toBe('Basic model: after 100 failures the intensity is 10 per CPU hour; reaching 5 needs 50 more failures and 6.931 more CPU hours. After 20 CPU hours: 172.9 failures, intensity 2.707.');
    expect(b.steps[1]).toBe('Each failure fixed lowers λ by λ0/ν0 = 20/200 = 0.1.');
  });

  it('logarithmic Poisson model: θ = 0.02 on the same program', () => {
    const l = run('log', '20', '0.02', '100', '1', '20');
    expect(l.present).toBeCloseTo(20 * Math.exp(-2), 10);
    expect(l.failuresAt).toBeCloseTo(50 * Math.log(9), 10);
    expect(l.intensityAt).toBeCloseTo(20 / 9, 10);
    expect(l.moreFailures).toBeCloseTo(50 * Math.log(l.present), 10);
    expect(l.moreTime).toBeCloseTo(50 * (1 - 1 / l.present), 10);
    expect(l.met).toBe(false);
    // From λP = 10 to 5: Δμ = 50 ln 2 and Δτ = 50 × (0.2 − 0.1) = 5.
    const half = run('log', '20', '0.02', String(Math.log(2) / 0.02), '5', '0');
    expect(half.present).toBeCloseTo(10, 10);
    expect(half.moreFailures).toBeCloseTo(50 * Math.log(2), 10);
    expect(half.moreTime).toBeCloseTo(5, 10);
  });

  it('agrees with the time curves on random programs: reaching the target time gives the target intensity and failures', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 300; t++) {
      const model: MusaModel = rnd() < 0.5 ? 'basic' : 'log';
      const l0 = Number((1 + rnd() * 49).toFixed(2));
      const p = model === 'basic' ? Number((20 + rnd() * 480).toFixed(1)) : Number((0.005 + rnd() * 0.1).toFixed(4));
      const mu = model === 'basic' ? Number((rnd() * p * 0.9).toFixed(1)) : Number((rnd() * 60).toFixed(1));
      const r0 = solveMusa(parseMusa(model, String(l0), String(p), String(mu), '1', '0').values!);
      const target = Number((r0.present * (0.05 + rnd() * 0.9)).toFixed(4));
      const r = solveMusa(parseMusa(model, String(l0), String(p), String(mu), String(target), String(rnd() * 50)).values!);
      // The present point lies on both curves.
      expect(musaFailuresAtTime(model, l0, p, r.presentTime)).toBeCloseTo(mu, 6);
      expect(musaIntensityAtTime(model, l0, p, r.presentTime)).toBeCloseTo(r.present, 8);
      // Running the extra time reaches the target, after the extra failures.
      expect(musaIntensityAtTime(model, l0, p, r.targetTime)).toBeCloseTo(target, 6);
      expect(musaFailuresAtTime(model, l0, p, r.targetTime)).toBeCloseTo(mu + r.moreFailures, 5);
      expect(musaIntensityAtFailures(model, l0, p, mu + r.moreFailures)).toBeCloseTo(target, 6);
      // λ(τ) equals λ(μ(τ)), and intensity never rises with time.
      expect(r.intensityAt).toBeCloseTo(musaIntensityAtFailures(model, l0, p, r.failuresAt), 8);
      expect(musaIntensityAtTime(model, l0, p, r.input.time + 1)).toBeLessThanOrEqual(r.intensityAt + 1e-12);
      // The basic model's intensity is the slope of μ(τ): a numerical derivative.
      const h = 1e-4;
      const d = (musaFailuresAtTime(model, l0, p, r.input.time + h) - musaFailuresAtTime(model, l0, p, r.input.time)) / h;
      expect(d).toBeCloseTo(r.intensityAt, 2);
    }
  });

  it('edge cases: a target already met, no failures yet and time zero', () => {
    const met = run('basic', '20', '200', '150', '8', '0');
    expect(met.present).toBeCloseTo(5, 12);
    expect(met.met).toBe(true);
    expect(met.moreFailures).toBe(0);
    expect(met.moreTime).toBe(0);
    expect(met.answer).toContain('the target 8 is already met');
    const fresh = run('log', '10', '0.05', '0', '10', '0');
    expect(fresh.present).toBe(10);
    expect(fresh.presentTime).toBe(0);
    expect(fresh.met).toBe(true);
    expect(fresh.failuresAt).toBe(0);
    expect(fresh.intensityAt).toBe(10);
  });

  it('clear mistakes', () => {
    expect(parseMusa('basic', '0', '200', '100', '5', '20').error).toBe('The initial failure intensity λ0 must be a positive number of failures per CPU hour.');
    expect(parseMusa('basic', '20', '-1', '100', '5', '20').error).toBe('The total expected failures ν0 must be a positive number.');
    expect(parseMusa('log', '20', '11', '100', '5', '20').error).toBe('The decay parameter θ must be a positive number per failure, at most 10.');
    expect(parseMusa('basic', '20', '200', '', '5', '20').error).toBe('The failures experienced so far must be zero or more.');
    expect(parseMusa('basic', '20', '200', '200', '5', '20').error).toBe('The failures experienced so far must be fewer than the total expected failures ν0.');
    expect(parseMusa('basic', '20', '200', '100', '0', '20').error).toBe('The target failure intensity λF must be a positive number.');
    expect(parseMusa('log', '20', '0.02', '100', '5', '-3').error).toBe('The execution time τ must be zero or more CPU hours.');
  });
});
