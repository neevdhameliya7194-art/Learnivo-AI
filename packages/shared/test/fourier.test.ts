import { describe, expect, it } from 'vitest';
import { fourierCoefficient, parseFourier, partialSum, solveFourier, waveValue } from '../src/fourier';

const run = (...a: Parameters<typeof parseFourier>) => {
  const p = parseFourier(...a);
  if (!p.values) throw new Error(p.error);
  return solveFourier(p.values);
};

describe('Fourier series', () => {
  it('the standard coefficients', () => {
    expect(fourierCoefficient('square', 1, 1)).toBeCloseTo(4 / Math.PI, 12);
    expect(fourierCoefficient('square', 1, 2)).toBe(0);
    expect(fourierCoefficient('square', 2, 3)).toBeCloseTo(8 / (3 * Math.PI), 12);
    expect(fourierCoefficient('triangle', 1, 3)).toBeCloseTo(-8 / (9 * Math.PI ** 2), 12);
    expect(fourierCoefficient('sawtooth', 1, 2)).toBeCloseTo(-1 / Math.PI, 12);
  });

  it('partial sums approach the wave away from its jumps', () => {
    for (const wave of ['square', 'triangle', 'sawtooth'] as const) {
      for (const x of [0.1, 0.2, 0.3, 0.4, 0.6, 0.85]) {
        expect(Math.abs(partialSum(wave, 3, 99, x) - waveValue(wave, 3, x))).toBeLessThan(wave === 'triangle' ? 0.005 : 0.08);
      }
    }
    const r = run('square', '1', '9', '0.25');
    expect(r.terms.map((t) => t.n)).toEqual([1, 3, 5, 7, 9]);
    expect(r.answer).toBe('With harmonics up to n = 9: value at t = 0.25T is 1.063 (the wave itself: 1).');
  });

  it('power share grows with more harmonics (Parseval) and the Gibbs overshoot stays near 9%', () => {
    expect(run('square', '1', '1', '0.25').powerShare).toBeCloseTo(8 / Math.PI ** 2, 10);
    let prev = 0;
    for (const n of [1, 3, 5, 9, 21, 51]) {
      const share = run('sawtooth', '1', String(n), '0.25').powerShare;
      expect(share).toBeGreaterThan(prev);
      expect(share).toBeLessThanOrEqual(1);
      prev = share;
    }
    const peak = run('square', '1', '99', '0.25').peak;
    expect(peak).toBeGreaterThan(1.17);
    expect(peak).toBeLessThan(1.19);
  });

  it('clear mistakes', () => {
    expect(parseFourier('square', '0', '3', '0.2').error).toBe('The amplitude A must be a number more than 0.');
    expect(parseFourier('square', '1', '0', '0.2').error).toBe('Include harmonics up to a whole number from 1 to 99.');
    expect(parseFourier('square', '1', '2.5', '0.2').error).toBe('Include harmonics up to a whole number from 1 to 99.');
    expect(parseFourier('square', '1', '3', '1.5').error).toBe('Give the point as a fraction of the period from 0 to 1, such as 0.25.');
  });
});
