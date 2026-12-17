import { describe, expect, it } from 'vitest';
import { parseXcorr, solveXcorr, type XcorrMode } from '../src/xcorr';

const run = (x: string, y: string, mode: XcorrMode = 'cross') => {
  const p = parseXcorr(x, y, mode);
  expect(p.error).toBeUndefined();
  return solveXcorr(p.values!);
};

describe('discrete correlation', () => {
  it('x = 1, 2, 3 and y = 1, 1: values from lag −1 to 2', () => {
    const r = run('1 2 3', '1 1');
    // l = −1: x0 y1 = 1; l = 0: 1 + 2 = 3; l = 1: 2 + 3 = 5; l = 2: 3.
    expect(r.lags.map((g) => [g.lag, g.value])).toEqual([[-1, 1], [0, 3], [1, 5], [2, 3]]);
    expect(r.peak).toBe(1);
    expect(r.ex).toBe(14);
    expect(r.ey).toBe(2);
    expect(r.answer).toBe('Peak r_xy[1] = 5: x looks like y delayed by 1 sample. Normalised peak 0.9449.');
    expect(r.lines[2]).toBe('l = 0: 1×1 + 2×1 = 3');
  });

  it('finds the delay of a shifted copy', () => {
    const r = run('0 0 0 1 3 −2 1', '1 3 −2 1');
    expect(r.peak).toBe(3);
    expect(r.normalised).toBeCloseTo(1, 12);
    expect(r.answer).toBe('Peak r_xy[3] = 15: x looks like y delayed by 3 samples. Normalised peak 1.');
    expect(r.lines[6]).toBe('l = 2: 0×1 + 1×3 + 3×(−2) + −2×1 = −5');
    const back = run('1 3 −2 1', '0 0 1 3 −2 1');
    expect(back.peak).toBe(-2);
    expect(back.answer).toContain('x looks like y advanced by 2 samples');
  });

  it('autocorrelation is even with its peak at 0', () => {
    const r = run('1 2 3 4', '', 'auto');
    expect(r.lags.map((g) => g.value)).toEqual([4, 11, 20, 30, 20, 11, 4]);
    expect(r.lines[0]).toBe('r_xx[l] = Σ x[n] x[n − l] for lags l = −3 to 3 (7 values)');
    expect(r.answer).toBe('r_xx[0] = 30, the energy of x, is the largest value; the autocorrelation is even, r_xx[−l] = r_xx[l], and the next largest is r_xx[±1] = 20.');
  });

  it('equals convolution with y folded, r_yx[l] = r_xy[−l], and Cauchy–Schwarz holds', () => {
    let seed = 3;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 300; t++) {
      const x = Array.from({ length: 1 + Math.floor(rnd() * 12) }, () => Math.floor(rnd() * 21) - 10);
      const y = Array.from({ length: 1 + Math.floor(rnd() * 12) }, () => Math.floor(rnd() * 21) - 10);
      const r = solveXcorr({ x, y, mode: 'cross' });
      const ry = solveXcorr({ x: y, y: x, mode: 'cross' });
      // Convolution of x with reversed y; index k corresponds to lag k − (Ny − 1).
      const yr = [...y].reverse();
      const conv = Array.from({ length: x.length + y.length - 1 }, (_, k) => x.reduce((s, v, i) => s + (k - i >= 0 && k - i < yr.length ? v * yr[k - i]! : 0), 0));
      expect(r.lags.map((g) => g.value)).toEqual(conv);
      for (const g of r.lags) expect(ry.lags.find((h) => h.lag === -g.lag)!.value).toBe(g.value);
      for (const g of r.lags) expect(Math.abs(g.value)).toBeLessThanOrEqual(Math.sqrt(r.ex * r.ey) + 1e-9);
      const sum = r.lags.reduce((s, g) => s + g.value, 0);
      expect(sum).toBeCloseTo(x.reduce((a, b) => a + b, 0) * y.reduce((a, b) => a + b, 0), 9);
      const a = solveXcorr({ x, y: [], mode: 'auto' });
      expect(a.lags.find((g) => g.lag === 0)!.value).toBe(a.ex);
    }
  });

  it('all-zero signals have no normalised value', () => {
    const r = run('0 0', '1 2');
    expect(r.normalised).toBeNull();
    expect(r.answer).toBe('Peak r_xy[−1] = 0: x looks like y advanced by 1 sample.');
    expect(r.lines.at(-1)).toBe('One signal is all zeros, so the normalised correlation is not defined.');
  });

  it('clear mistakes', () => {
    const err = (x: string, y = '1', mode: XcorrMode = 'cross') => parseXcorr(x, y, mode).error;
    expect(err('')).toBe('Enter the samples of x[n], for example 1, 2, 3.');
    expect(err('1 2', '')).toBe('Enter the samples of y[n], for example 1, 2, 3.');
    expect(err('1 2 3 4 5 6 7 8 9 10 11 12 13')).toBe('Give x[n] at most 12 samples.');
    expect(err('1 a')).toBe('x[n]: "a" is not a number.');
    expect(err('1', '2 2000')).toBe('y[n]: keep every sample between −1000 and 1000.');
    expect(err('1 2', 'junk', 'auto')).toBeUndefined();
  });
});
