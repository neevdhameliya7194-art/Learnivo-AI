import { describe, expect, it } from 'vitest';
import { parsePca, pcaEigen, solvePca } from '../src/pca';

const SMITH = '2.5, 2.4; 0.5, 0.7; 2.2, 2.9; 1.9, 2.2; 3.1, 3.0; 2.3, 2.7; 2, 1.6; 1, 1.1; 1.5, 1.6; 1.1, 0.9';

const run = (text: string, standardise = false) => {
  const p = parsePca(text, standardise);
  if (!p.values) throw new Error(p.error);
  return solvePca(p.values);
};

describe('PCA on 2-D points', () => {
  it('matches the classic ten-point tutorial example', () => {
    const r = run(SMITH);
    expect(r.mean[0]).toBeCloseTo(1.81, 10);
    expect(r.mean[1]).toBeCloseTo(1.91, 10);
    expect(r.matrix[0][0]).toBeCloseTo(0.616555556, 8);
    expect(r.matrix[0][1]).toBeCloseTo(0.615444444, 8);
    expect(r.matrix[1][1]).toBeCloseTo(0.716555556, 8);
    expect(r.lambda1).toBeCloseTo(1.28402771, 7);
    expect(r.lambda2).toBeCloseTo(0.0490833989, 8);
    expect(r.pc1[0]).toBeCloseTo(0.677873399, 8);
    expect(r.pc1[1]).toBeCloseTo(0.735178656, 8);
    expect(r.pc2[0]).toBeCloseTo(0.735178656, 8);
    expect(r.pc2[1]).toBeCloseTo(-0.677873399, 8);
    expect(r.rows[0]!.score1).toBeCloseTo(0.827970186, 8);
    expect(r.answer).toBe('PC1 points along (0.6779, 0.7352) and explains 96.32% of the variance (λ1 = 1.284, λ2 = 0.04908).');
    expect(r.lines[2]).toBe('λ = (0.6166 + 0.7166)/2 ± √(((0.6166 − 0.7166)/2)² + 0.6154²) = 0.6666 ± 0.6175, so λ1 = 1.284 and λ2 = 0.04908.');
  });

  it('standardising uses the correlation matrix: eigenvalues 1 ± r on the diagonals', () => {
    const r = run(SMITH, true);
    const corr = 0.615444444 / Math.sqrt(0.616555556 * 0.716555556);
    expect(r.matrix[0][0]).toBeCloseTo(1, 12);
    expect(r.lambda1).toBeCloseTo(1 + corr, 8);
    expect(r.lambda2).toBeCloseTo(1 - corr, 8);
    expect(r.pc1[0]).toBeCloseTo(Math.SQRT1_2, 12);
    expect(r.pc1[1]).toBeCloseTo(Math.SQRT1_2, 12);
    expect(r.angle).toBeCloseTo(45, 9);
  });

  it('axis-aligned, negative slope and equal-spread cases', () => {
    const flat = run('0, 0; 2, 0; 4, 0');
    expect(flat.pc1).toEqual([1, 0]);
    expect(flat.lambda2).toBe(0);
    expect(flat.explained1).toBe(1);
    const vertical = run('1, 0; 1, 5; 1, 10');
    expect(vertical.pc1).toEqual([0, 1]);
    expect(vertical.angle).toBe(90);
    const down = run('0, 4; 1, 3; 2, 2; 3, 1');
    expect(down.angle).toBeCloseTo(135, 9);
    expect(down.pc1[0]).toBeGreaterThan(0);
    expect(run('0, 4; 1, 3.2; 2, 2.1; 3, 0.8; 4, 0.1').lines[2]).toBe('λ = (2.5 + 2.623)/2 ± √(((2.5 − 2.623)/2)² + (−2.55)²) = 2.561 ± 2.551, so λ1 = 5.112 and λ2 = 0.01076.');
    const square = run('1, 1; −1, 1; 1, −1; −1, −1'.replace(/−/g, '-'));
    expect(square.tie).toBe(true);
    expect(square.answer).toBe('λ1 = λ2 = 1.333: the covariance matrix spreads equally in every direction, so no single principal direction exists.');
  });

  it('PC1 maximises the spread of the projections, checked against every half-degree, on random data', () => {
    let seed = 3;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let k = 0; k < 60; k++) {
      const n = 3 + Math.floor(rnd() * 12);
      const slope = rnd() * 4 - 2;
      const pts = Array.from({ length: n }, () => {
        const x = Math.round((rnd() * 20 - 10) * 10) / 10;
        return `${x}, ${Math.round((slope * x + rnd() * 6 - 3) * 10) / 10}`;
      });
      for (const std of [false, true]) {
        const p = parsePca(pts.join('; '), std);
        if (!p.values) continue;
        const r = solvePca(p.values);
        const [[a, b], [, d]] = r.matrix;
        // S v = λ v for both, and the vectors are orthonormal.
        expect(a * r.pc1[0] + b * r.pc1[1]).toBeCloseTo(r.lambda1 * r.pc1[0], 8);
        expect(b * r.pc1[0] + d * r.pc1[1]).toBeCloseTo(r.lambda1 * r.pc1[1], 8);
        expect(r.pc1[0] * r.pc2[0] + r.pc1[1] * r.pc2[1]).toBeCloseTo(0, 12);
        expect(r.lambda1 + r.lambda2).toBeCloseTo(a + d, 8);
        // Scores are centred, their variance is λ1, and the loss is (n − 1)λ2.
        expect(r.rows.reduce((s, x) => s + x.score1, 0)).toBeCloseTo(0, 8);
        expect(r.rows.reduce((s, x) => s + x.score1 ** 2, 0) / (n - 1)).toBeCloseTo(r.lambda1, 8);
        expect(r.lost).toBeCloseTo((n - 1) * r.lambda2, 8);
        let best = 0;
        for (let deg = 0; deg < 180; deg += 0.5) {
          const t = (deg * Math.PI) / 180;
          best = Math.max(best, r.rows.reduce((s, x) => s + (x.u * Math.cos(t) + x.v * Math.sin(t)) ** 2, 0) / (n - 1));
        }
        expect(r.lambda1).toBeGreaterThanOrEqual(best - 1e-9);
        expect(best).toBeGreaterThan(r.lambda1 * 0.999);
      }
    }
  });

  it('eigen helper handles a diagonal matrix with the larger entry second', () => {
    expect(pcaEigen(1, 0, 3)).toEqual({ l1: 3, l2: 1, v1: [0, 1], v2: [1, 0] });
  });

  it('clear mistakes', () => {
    expect(parsePca('1, 2; 3, 4', false).error).toBe('Type at least 3 points as x, y separated by semicolons, such as 1, 2; 3, 3; 4, 6.');
    expect(parsePca(Array.from({ length: 31 }, (_, i) => `${i}, 1`).join(';'), false).error).toBe('Use at most 30 points.');
    expect(parsePca('1, 2; 3; 4, 5', false).error).toBe('Point 2 ("3") needs exactly two numbers, x and y.');
    expect(parsePca('1, 2; a, 4; 4, 5', false).error).toBe('Point 2 ("a, 4") is not a pair of numbers.');
    expect(parsePca('1, 2; 2e7, 4; 4, 5', false).error).toBe('Keep coordinates between −1,000,000 and 1,000,000.');
    expect(parsePca('1, 2; 1, 2; 1, 2', false).error).toBe('All the points are the same, so there is no spread to analyse.');
    expect(parsePca('1, 2; 1, 3; 1, 5', true).error).toBe('Every x is the same, so that axis cannot be scaled to unit variance. Turn scaling off.');
  });
});
