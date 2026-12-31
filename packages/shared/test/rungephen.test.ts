import { describe, expect, it } from 'vitest';
import { RUNGEPHEN_CURVES, RUNGEPHEN_EXAMPLES, fmtRungePhen, parseRungePhen, rungePhenFit, rungePhenNodes, solveRungePhen } from '../src/rungephen';

const runge = RUNGEPHEN_CURVES[0]!.f;
const factorial = (n: number): number => (n < 2 ? 1 : n * factorial(n - 1));

describe('Runge’s phenomenon', () => {
  it('published largest errors for 1/(1 + 25x²)', () => {
    expect(rungePhenFit(runge, 11, 'equal').error).toBeCloseTo(1.9157, 3);
    expect(rungePhenFit(runge, 21, 'equal').error).toBeCloseTo(59.82, 1);
    expect(rungePhenFit(runge, 11, 'cheb').error).toBeCloseTo(0.1092, 3);
    expect(rungePhenFit(runge, 21, 'cheb').error).toBeCloseTo(0.0153, 3);
  });

  it('Lebesgue constants: about 29.9 against 2.49 for 11 points', () => {
    expect(rungePhenFit(runge, 11, 'equal').lebesgue).toBeCloseTo(29.9, 1);
    // Largest at the ends for Chebyshev points: (1/n) Σ cot((2k + 1)π/4n).
    for (const n of [5, 11, 20]) {
      let s = 0;
      for (let k = 0; k < n; k++) s += 1 / Math.tan(((2 * k + 1) * Math.PI) / (4 * n));
      expect(rungePhenFit(runge, n, 'cheb').lebesgue).toBeCloseTo(s / n, 9);
    }
  });

  it('gives the same polynomial as Newton’s divided differences', () => {
    for (const { f } of RUNGEPHEN_CURVES)
      for (const kind of ['equal', 'cheb'] as const)
        for (const n of [3, 6, 11]) {
          const fit = rungePhenFit(f, n, kind);
          const x = fit.nodes.map((q) => q.x);
          const d = fit.nodes.map((q) => q.y);
          for (let k = 1; k < n; k++) for (let j = n - 1; j >= k; j--) d[j] = (d[j]! - d[j - 1]!) / (x[j]! - x[j - k]!);
          for (const q of fit.plot) {
            let p = d[n - 1]!;
            for (let j = n - 2; j >= 0; j--) p = p * (q.x - x[j]!) + d[j]!;
            expect(q.y).toBeCloseTo(p, 8);
          }
        }
  });

  it('stays inside the error bound for eˣ at Chebyshev points', () => {
    for (let n = 3; n <= 10; n++) expect(rungePhenFit(Math.exp, n, 'cheb').error).toBeLessThanOrEqual(Math.E / (factorial(n) * 2 ** (n - 1)));
  });

  it('for Runge’s curve equal spacing gets worse and Chebyshev points get better', () => {
    const t = solveRungePhen({ curve: 'runge', n: 11 }).table;
    for (let i = 2; i < t.length; i++) {
      expect(t[i]!.equal).toBeGreaterThan(t[i - 1]!.equal);
      expect(t[i]!.cheb).toBeLessThan(t[i - 1]!.cheb);
    }
  });

  it('points run from left to right, mirrored about 0', () => {
    for (const kind of ['equal', 'cheb'] as const)
      for (let n = 3; n <= 21; n++) {
        const x = rungePhenNodes(n, kind);
        x.forEach((v, j) => {
          expect(v).toBeCloseTo(-x[n - 1 - j]!, 12);
          if (j) expect(v).toBeGreaterThan(x[j - 1]!);
        });
      }
  });

  it('numbers, examples and mistakes', () => {
    expect([0.00001234, 1.9157, -0.0625, 1e-13].map(fmtRungePhen)).toEqual(['1.234×10⁻⁵', '1.916', '−0.0625', 'under 10⁻¹⁰']);
    for (const e of RUNGEPHEN_EXAMPLES) expect(parseRungePhen(e.fields).error).toBeUndefined();
    for (const n of ['', '2', '22', '5.5', 'x']) expect(parseRungePhen({ curve: 'abs', n }).error).toBe('Use a whole number of points from 3 to 21.');
  });
});
