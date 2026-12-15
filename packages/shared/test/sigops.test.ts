import { describe, expect, it } from 'vitest';
import { SIGOPS_EXAMPLES, parseSigOps, sigAt, solveSigOps } from '../src/sigops';

const run = (samples: string, start: string, k: string, m: string) => {
  const p = parseSigOps(samples, start, k, m);
  if (!p.values) throw new Error(p.error);
  return solveSigOps(p.values);
};

describe('Signal operations', () => {
  it('fold and shift: x[2 − n]', () => {
    const e = SIGOPS_EXAMPLES[0];
    const r = run(e.samples, e.start, e.k, e.m);
    expect(r.y).toEqual({ start: -1, values: [4, 3, 2, 1] });
    expect(r.shifted).toEqual({ start: -2, values: [1, 2, 3, 4] });
    expect(r.answer).toBe('y[n] = x[2 − n] = 4, 3, 2, 1 for n = −1 to 2.');
    expect(r.steps[1]).toBe('Shift first: v[n] = x[n + 2] moves x 2 steps to the left: 1, 2, 3, 4 for n = −2 to 1.');
    expect(r.energyY).toBe(30);
  });

  it('shift right, compression, fold and compress, and even and odd parts', () => {
    expect(run('1 2 3 4', '−1', '1', '−2').answer).toBe('y[n] = x[n − 2] = 1, 2, 3, 4 for n = 1 to 4.');
    const c = run('1 2 3 4 5 6 7', '−3', '2', '0');
    expect(c.answer).toBe('y[n] = x[2n] = 2, 4, 6 for n = −1 to 1.');
    expect(c.even.values).toEqual([4, 4, 4, 4, 4, 4, 4]);
    expect(c.odd).toEqual({ start: -3, values: [-3, -2, -1, 0, 1, 2, 3] });
    expect(c.energyY).toBe(56);
    const f = run('2 −1 3 0 1 4 −2', '−3', '−2', '1');
    expect(f.answer).toBe('y[n] = x[1 − 2n] = −2, 1, 3, 2 for n = −1 to 2.');
    // A zero inside y's range is kept.
    expect(run('2 −1 3 0 1', '−2', '−2', '1').y).toEqual({ start: 0, values: [0, -1] });
    expect(run('5', '0', '−1', '0').answer).toBe('y[n] = x[−n] = 5 for n = 0.');
  });

  it('on 300 random signals y[n] = x[k n + m] everywhere, xe + xo = x, and the parts are even and odd', () => {
    let seed = 9;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 300; t++) {
      const len = 1 + Math.floor(rnd() * 8);
      const vals = Array.from({ length: len }, () => Math.floor(rnd() * 11) - 5);
      const start = Math.floor(rnd() * 13) - 8;
      const k = [-3, -2, -1, 1, 2, 3][Math.floor(rnd() * 6)]!;
      const m = Math.floor(rnd() * 13) - 6;
      const r = run(vals.join(' '), String(start), String(k), String(m));
      const x = { start, values: vals };
      for (let n = -40; n <= 40; n++) {
        expect(sigAt(r.y, n)).toBe(sigAt(x, k * n + m));
        expect(sigAt(r.shifted, n)).toBe(sigAt(x, n + m));
        expect(sigAt(r.even, n) + sigAt(r.odd, n)).toBeCloseTo(sigAt(x, n), 12);
        expect(sigAt(r.even, -n)).toBeCloseTo(sigAt(r.even, n), 12);
        expect(sigAt(r.odd, -n)).toBeCloseTo(-sigAt(r.odd, n), 12);
      }
      if (Math.abs(k) === 1) expect(r.energyY).toBe(r.energyX);
      else expect(r.energyY).toBeLessThanOrEqual(r.energyX);
    }
  });

  it('clear mistakes', () => {
    expect(parseSigOps('', '0', '1', '0').error).toBe('Type the samples of x[n], such as 1 2 3 4.');
    expect(parseSigOps('1 a', '0', '1', '0').error).toBe('"a" is not a number.');
    expect(parseSigOps('1 2 3 4 5 6 7 8 9 10 11 12 13', '0', '1', '0').error).toBe('Use at most 12 samples.');
    expect(parseSigOps('1', '1.5', '1', '0').error).toBe('The index of the first sample is a whole number from −20 to 20.');
    expect(parseSigOps('1 2 3', '19', '1', '0').error).toBe('The last sample would be at n = 21; keep every sample between −20 and 20.');
    expect(parseSigOps('1', '0', '0', '0').error).toBe('k is a whole number from −3 to 3, not 0 (negative k folds the signal, |k| > 1 compresses it).');
    expect(parseSigOps('1', '0', '4', '0').error).toBe('k is a whole number from −3 to 3, not 0 (negative k folds the signal, |k| > 1 compresses it).');
    expect(parseSigOps('1', '0', '1', '11').error).toBe('The shift m is a whole number from −10 to 10.');
  });
});
