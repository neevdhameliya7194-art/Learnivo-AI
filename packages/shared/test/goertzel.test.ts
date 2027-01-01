import { describe, expect, it } from 'vitest';
import { goertzelShow, parseGoertzel, solveGoertzel } from '../src/goertzel';

const run = (...a: Parameters<typeof parseGoertzel>) => {
  const p = parseGoertzel(...a);
  if (!p.values) throw new Error(p.error);
  return solveGoertzel(p.values);
};

describe('Goertzel algorithm', () => {
  it('finds a cosine at bin 2 of 8 samples: |X[2]| = N/2', () => {
    const r = run('1 0 -1 0 1 0 -1 0', '2');
    expect(r.coeff).toBeCloseTo(0, 12);
    expect(r.rows.map((x) => x.s)).toEqual([1, 0, -2, 0, 3, 0, -4, 0].map((v) => expect.closeTo(v, 9)));
    expect(r.mag).toBeCloseTo(4, 9);
    expect(r.power).toBeCloseTo(16, 9);
    expect(r.peak).toBe(2);
    expect(r.answer).toBe('|X[2]| = 4 (power 16) after 8 samples with coeff = 2cos(2π·2/8) = 0: X[2] = 4 + 0j, the same as the direct DFT.');
    expect(run('1 0 -1 0 1 0 -1 0', '1').mag).toBeCloseTo(0, 9);
  });

  it('bin 0 is the sum of the samples', () => {
    const r = run('1 1 1 1 0 0 0 0', '0');
    expect(r.coeff).toBe(2);
    expect(r.re).toBeCloseTo(4, 9);
    expect(r.mag).toBeCloseTo(4, 9);
    expect(r.peak).toBe(0);
  });

  it('gives a complex value with the sign of the imaginary part', () => {
    const r = run('1 1 1 1 0 0 0 0', '1');
    // X[1] = 1 − j(1 + √2)... direct sum: 1 + e^{−jπ/4} + e^{−jπ/2} + e^{−j3π/4} = 1 − 2.414j
    expect(r.re).toBeCloseTo(1, 9);
    expect(r.im).toBeCloseTo(-(1 + Math.SQRT2), 9);
    expect(r.answer).toBe('|X[1]| = 2.613 (power 6.828) after 8 samples with coeff = 2cos(2π·1/8) = 1.414: X[1] = 1 − 2.414j, the same as the direct DFT.');
  });

  it('matches a direct DFT on random signals for every bin', () => {
    let seed = 3;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let t = 0; t < 40; t++) {
      const n = 4 + Math.floor(rnd() * 29);
      const x = Array.from({ length: n }, () => Math.round((rnd() * 20 - 10) * 100) / 100);
      for (let k = 0; k < n; k++) {
        const r = solveGoertzel({ samples: x, k });
        expect(r.re).toBeCloseTo(r.directRe, 6);
        expect(r.im).toBeCloseTo(r.directIm, 6);
        expect(r.mag).toBeCloseTo(Math.hypot(r.directRe, r.directIm), 6);
        expect(r.spectrum[k]).toBeCloseTo(r.mag, 9);
      }
      // Real input: |X[k]| = |X[N − k]|.
      const r = solveGoertzel({ samples: x, k: 0 });
      for (let k = 1; k < n; k++) expect(r.spectrum[k]).toBeCloseTo(r.spectrum[n - k]!, 6);
      // Parseval: Σ|X[k]|² = N Σ x².
      const e = x.reduce((s, v) => s + v * v, 0);
      expect(r.spectrum.reduce((s, v) => s + v * v, 0)).toBeCloseTo(n * e, 4);
    }
  });

  it('shows numbers to 4 significant figures', () => {
    expect(goertzelShow(-3.14159)).toBe('−3.142');
    expect(goertzelShow(1e-12)).toBe('0');
    expect(goertzelShow(12345)).toBe('12350');
  });

  it('rejects bad input with friendly messages', () => {
    expect(parseGoertzel('1 2 3', '0').error).toBe('Type 4 to 32 samples, separated by spaces.');
    expect(parseGoertzel(Array(33).fill('1').join(' '), '0').error).toBe('Type 4 to 32 samples, separated by spaces.');
    expect(parseGoertzel('1 2 x 4', '0').error).toBe('"x" is not a number from −1000 to 1000.');
    expect(parseGoertzel('1 2 3 2000', '0').error).toBe('"2000" is not a number from −1000 to 1000.');
    expect(parseGoertzel('1 2 3 4', '4').error).toBe('The bin k is a whole number from 0 to 3 (N = 4).');
    expect(parseGoertzel('1 2 3 4', '1.5').error).toBe('The bin k is a whole number from 0 to 3 (N = 4).');
    expect(parseGoertzel('1 2 3 4', ' ').error).toBe('The bin k is a whole number from 0 to 3 (N = 4).');
    expect(parseGoertzel('1, −2, 3.5, 4', '1').values).toEqual({ samples: [1, -2, 3.5, 4], k: 1 });
  });
});
