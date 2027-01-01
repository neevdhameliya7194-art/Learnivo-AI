import { describe, expect, it } from 'vitest';
import { parseString, solveString, stringCoefficient, type StringInput } from '../src/wavestring';

const base = { length: '1', speed: '200', pull: '0.5', height: '10', terms: '5', phase: '0' };
const run = (f: Partial<typeof base> = {}) => {
  const p = parseString({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solveString(p.values);
};
const error = (f: Partial<typeof base>) => parseString({ ...base, ...f }).error;

describe('Wave equation on a plucked string', () => {
  it('pulled in the middle: b₁ = 8h/π², only odd harmonics, signs alternate', () => {
    const r = run();
    expect(r.modes[0]!.amplitude).toBeCloseTo(80 / Math.PI ** 2, 10);
    expect(r.modes.map((m) => m.amplitude / r.modes[0]!.amplitude).map((x) => Number(x.toFixed(6)))).toEqual([1, 0, -0.111111, 0, 0.04]);
    expect(r.modes[0]!.frequency).toBe(100);
    expect(r.period).toBeCloseTo(0.01, 12);
    expect(r.silent).toEqual([2, 4, 6, 8, 10, 12]);
    expect(r.answer).toBe('The string sounds at 100 Hz and repeats every 0.01 s. The first harmonic swings 8.106 mm each way, and harmonic 2 is missing.');
  });

  it('coefficients agree with integrating (2/L)∫ f sin numerically', () => {
    for (const [L, p, h] of [[1, 0.5, 10], [2, 0.5, 8], [0.65, 0.1, 3], [3, 2.6, 12]] as const)
      for (let n = 1; n <= 9; n++) {
        const N = 20000;
        let t = 0;
        for (let i = 0; i < N; i++) {
          const x = ((i + 0.5) * L) / N;
          t += (x <= p ? (h * x) / p : (h * (L - x)) / (L - p)) * Math.sin((n * Math.PI * x) / L);
        }
        expect(stringCoefficient(n, L, p, h)).toBeCloseTo((2 * t) / N, 5);
      }
  });

  it('the exact curve is what thousands of harmonics add up to, at any moment', () => {
    for (const phase of [0, 0.1, 0.25, 0.37, 0.5, 0.8, 1]) {
      const r = solveString({ length: 2, speed: 5, pull: 0.6, height: 9, terms: 25, phase } satisfies StringInput);
      r.x.forEach((x, i) => {
        let u = 0;
        for (let n = 1; n <= 4000; n++) u += stringCoefficient(n, 2, 0.6, 9) * Math.sin((n * Math.PI * x) / 2) * Math.cos(2 * Math.PI * n * phase);
        expect(Math.abs(u - r.exact[i]!)).toBeLessThan(0.01);
      });
      expect(r.exact[0]).toBeCloseTo(0, 9);
      expect(r.exact.at(-1)).toBeCloseTo(0, 9);
    }
  });

  it('starts at the pulled shape, is its mirror image upside down half a period later, and returns', () => {
    const r = run({ pull: '0.2' });
    r.exact.forEach((u, i) => expect(u).toBeCloseTo(r.start[i]!, 9));
    const half = run({ pull: '0.2', phase: '0.5' });
    half.exact.forEach((u, i) => expect(u).toBeCloseTo(-r.start[r.start.length - 1 - i]!, 9));
    run({ pull: '0.2', phase: '1' }).exact.forEach((u, i) => expect(u).toBeCloseTo(r.start[i]!, 9));
  });

  it('more harmonics come closer', () => {
    const gaps = ['1', '3', '9', '25'].map((terms) => run({ terms }).gap);
    expect([...gaps].sort((a, b) => b - a)).toEqual(gaps);
    expect(run({ terms: '1', phase: '0.25' }).moment).toBe('t = 0.0025 s, 0.25 of a period. The first harmonic alone is within 0 mm of the true shape.');
  });

  it('explains every mistake', () => {
    expect(error({ length: '0' })).toBe('The length must be from 0.1 to 100 m.');
    expect(error({ speed: 'fast' })).toBe('The wave speed must be from 0.1 to 10000 m/s.');
    expect(error({ pull: '1' })).toBe('Pull the string between its ends: from 0.02 to 0.98 m.');
    expect(error({ height: '0' })).toBe('The pull must be more than 0 and at most 1000 mm.');
    expect(error({ height: '101' })).toBe('That pull is too steep. The equation needs a small slope, so keep the pull below a fifth of the distance to the nearer end.');
    expect(error({ terms: '2.5' })).toBe('Keep 1 to 25 harmonics.');
    expect(error({ phase: '1.2' })).toBe('The moment is a fraction of one period, from 0 to 1.');
  });
});
