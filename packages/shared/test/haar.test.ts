import { describe, expect, it } from 'vitest';
import { haarInverse, parseHaar, showHaar, solveHaar } from '../src/haar';

const run = (samples: string, threshold = '') => {
  const p = parseHaar({ samples, threshold });
  if (!p.values) throw new Error(p.error);
  return solveHaar(p.values);
};
const error = (samples: string, threshold = '') => parseHaar({ samples, threshold }).error;

describe('Haar wavelet transform', () => {
  it('9 7 3 5, the textbook example, in orthonormal form', () => {
    const r = run('9 7 3 5');
    // Plain averages 8, 4 and then 6; differences 1, −1 and 2. Orthonormal: × √2 for each level.
    expect(r.levels[0]!.approx.map((x) => x / Math.SQRT2)).toEqual([expect.closeTo(8, 10), expect.closeTo(4, 10)]);
    expect(r.coefficients.map(showHaar)).toEqual(['12', '4', '1.414', '−1.414']);
    expect(r.levels[0]!.note).toBe('Level 1, first pair 9 and 7: a = (9 + 7) ÷ √2 = 11.31, d = (9 − 7) ÷ √2 = 1.414. Averages: 11.31, 5.657. Details: 1.414, −1.414.');
    expect(r.answer).toBe('0 of the 4 coefficients are 0. The signal is rebuilt exactly.');
    expect(r.lines[2]).toBe('The average coefficient is the mean × √4: 6 × 2 = 12.');
  });

  it('drops small details: 9 7 3 5 becomes 8 8 4 4', () => {
    const r = run('9 7 3 5', '2');
    expect(r.dropped).toBe(2);
    expect(r.rebuilt).toEqual([8, 8, 4, 4].map((x) => expect.closeTo(x, 10)));
    expect(r.lost).toBeCloseTo(4, 10);
    expect(r.worst).toBeCloseTo(1, 10);
    expect(r.answer).toBe('2 of the 4 coefficients are 0 after dropping 2. The rebuilt signal keeps 97.56% of the energy.');
  });

  it('matches the Haar matrix, keeps energy and rebuilds random signals', () => {
    let seed = 21;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 300; t++) {
      const n = [2, 4, 8, 16][t % 4]!;
      const x = Array.from({ length: n }, () => Math.round((rnd() * 200 - 100) * 10) / 10);
      const threshold = t % 3 ? rnd() * 40 : 0;
      const r = solveHaar({ samples: x, threshold });
      // Rows of the matrix: constant, then a +/− step for every scale and place.
      const rows: number[][] = [Array(n).fill(1 / Math.sqrt(n))];
      for (let w = n; w > 1; w /= 2) for (let at = 0; at < n; at += w) rows.push(Array.from({ length: n }, (_, i) => (i < at || i >= at + w ? 0 : (i < at + w / 2 ? 1 : -1) / Math.sqrt(w))));
      const want = rows.map((row) => row.reduce((s, v, i) => s + v * x[i]!, 0));
      r.coefficients.forEach((v, i) => expect(v).toBeCloseTo(want[i]!, 7));
      haarInverse(r.coefficients).forEach((v, i) => expect(v).toBeCloseTo(x[i]!, 7));
      expect(r.coefficients.reduce((s, v) => s + v * v, 0)).toBeCloseTo(r.energy, 4);
      expect(x.reduce((s, v, i) => s + (v - r.rebuilt[i]!) ** 2, 0)).toBeCloseTo(r.lost, 4);
    }
  });

  it('a flat signal has only the average, and the average survives any threshold', () => {
    expect(run('5 5 5 5 5 5 5 5').answer).toBe('7 of the 8 coefficients are 0. The signal is rebuilt exactly.');
    expect(run('1 2', '9000').rebuilt.map(showHaar)).toEqual(['1.5', '1.5']);
    expect(run('0 0').lines[1]).toContain('Σx² = 0');
  });

  it('explains every mistake', () => {
    expect(error('9 x 3 5')).toBe('"x" is not a number. Write the samples like 9 7 3 5.');
    expect(error('9 7 3')).toBe('Type 2, 4, 8 or 16 samples; there are 3.');
    expect(error('9')).toBe('Type 2, 4, 8 or 16 samples; there is 1.');
    expect(error('9 1001')).toBe('Keep every sample between −1000 and 1000.');
    expect(error('9 7', '-1')).toBe('The threshold must be 0 or more, and at most 10000.');
  });
});
