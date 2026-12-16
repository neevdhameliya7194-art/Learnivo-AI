import { describe, expect, it } from 'vitest';
import { contRvPoly } from '../src/contrv';
import { mvtRoots, parseMvt, solveMvt } from '../src/mvt';

const run = (...a: Parameters<typeof parseMvt>) => {
  const p = parseMvt(...a);
  if (!p.values) throw new Error(p.error);
  return solveMvt(p.values);
};

describe('Mean value theorems', () => {
  it("Rolle's theorem on (x − 1)(x − 2)(x − 3) over [1, 3]: c = 2 ± 1/√3", () => {
    const r = run('x^3 − 6x^2 + 11x − 6', '1', '3');
    expect(r.rolle).toBe(true);
    expect(r.cs[0]).toBeCloseTo(2 - 1 / Math.sqrt(3), 10);
    expect(r.cs[1]).toBeCloseTo(2 + 1 / Math.sqrt(3), 10);
    expect(r.answer).toBe('Rolle’s theorem: f(1) = f(3) = 0, so f′(c) = 0 at c = 1.423 and 2.577.');
    expect(r.lines[3]).toBe('Solve 3c² − 12c + 11 = 0 for c in (1, 3).');
  });

  it("Lagrange's theorem on x³ − x over [0, 2]: c = 2/√3", () => {
    const r = run('x^3 − x', '0', '2');
    expect(r.rolle).toBe(false);
    expect(r.slope).toBe(3);
    expect(r.cs).toHaveLength(1);
    expect(r.cs[0]).toBeCloseTo(2 / Math.sqrt(3), 10);
    expect(r.answer).toBe('Lagrange’s mean value theorem: the chord slope is 3, and f′(c) = 3 at c = 1.155.');
    expect(r.lines[2]).toBe('Slope of the chord = (f(b) − f(a))/(b − a) = (6 − 0)/(2 − 0) = 3.');
  });

  it('a parabola always gives the midpoint', () => {
    for (const [p, a, b] of [['x^2 − 4x + 3', '0', '3'], ['3x^2 + 2x − 7', '−4', '5'], ['−0.5x^2 + x', '1', '2']] as const) {
      const r = run(p, a, b);
      expect(r.cs).toHaveLength(1);
      expect(r.cs[0]).toBeCloseTo((Number(a.replace('−', '-')) + Number(b)) / 2, 10);
    }
  });

  it('excludes the end points and brackets negatives in the working', () => {
    const r = run('x^3', '−1', '2');
    expect(r.cs).toEqual([1]);
    expect(r.lines[2]).toBe('Slope of the chord = (f(b) − f(a))/(b − a) = (8 − (−1))/(2 − (−1)) = 3.');
  });

  it('finds three points for x⁴ − 2x² on [−2, 2] and lists them', () => {
    const r = run('x^4 − 2x^2', '-2', '2');
    expect(r.cs.map((c) => Number(c.toFixed(9)))).toEqual([-1, 0, 1]);
    expect(r.answer).toBe('Rolle’s theorem: f(−2) = f(2) = 8, so f′(c) = 0 at c = −1, 0 and 1.');
  });

  it('a straight line works everywhere', () => {
    const r = run('2x + 1', '0', '4');
    expect(r.every).toBe(true);
    expect(r.cs).toEqual([]);
    expect(r.answer).toBe('f is a straight line, so every c in (0, 4) works: f′(c) = 2 everywhere.');
    expect(run('5', '0', '1').every).toBe(true);
  });

  it('finds a repeated root where f′ − slope only touches zero', () => {
    // f′(x) = 4x³ has a triple root at 0, with no sign change around it to bisect.
    const r = run('x^4', '−1', '1');
    expect(r.rolle).toBe(true);
    expect(r.cs).toEqual([0]);
    // And f = x³ − 3x² + 3x on [0, 2]: slope 1, f′(c) − 1 = 3c² − 6c + 2, so c = 1 ± 1/√3.
    const q = run('x^3 − 3x^2 + 3x', '0', '2');
    expect(q.cs[0]).toBeCloseTo(1 - 1 / Math.sqrt(3), 10);
    expect(q.cs[1]).toBeCloseTo(1 + 1 / Math.sqrt(3), 10);
  });

  it('agrees with a brute-force sign scan on random polynomials', () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 300; t++) {
      const coeffs = Array.from({ length: 2 + Math.floor(rnd() * 4) }, () => Math.round(rnd() * 20 - 10));
      coeffs[coeffs.length - 1] ||= 1;
      const a = Math.round(rnd() * 10 - 6);
      const b = a + 1 + Math.round(rnd() * 6);
      const r = solveMvt({ coeffs, a, b });
      if (r.every) continue;
      // The theorem guarantees at least one point.
      expect(r.cs.length).toBeGreaterThan(0);
      for (const c of r.cs) {
        expect(c).toBeGreaterThan(a);
        expect(c).toBeLessThan(b);
        const d = r.deriv.reduce((s, k, i) => s + k * c ** i, 0);
        expect(Math.abs(d - (r.rolle ? 0 : r.slope))).toBeLessThan(1e-6 * (1 + Math.abs(r.slope)));
      }
      // Every simple sign change on a fine grid is matched by a root found.
      const g = (x: number) => r.deriv.reduce((s, k, i) => s + k * x ** i, 0) - (r.rolle ? 0 : r.slope);
      const n = 4000;
      let changes = 0;
      for (let i = 0; i < n; i++) {
        const x0 = a + ((b - a) * i) / n;
        const x1 = a + ((b - a) * (i + 1)) / n;
        if (g(x0) * g(x1) < 0) changes++;
      }
      expect(r.cs.length).toBeGreaterThanOrEqual(changes);
      expect(contRvPoly(coeffs, a)).toBe(r.fa);
    }
  });

  it('mvtRoots handles lines and constants', () => {
    expect(mvtRoots([-1, 2], 0, 1)).toEqual([0.5]);
    expect(mvtRoots([-3, 2], 0, 1)).toEqual([]);
    expect(mvtRoots([4], 0, 1)).toEqual([]);
  });

  it('rejects mistakes with friendly messages', () => {
    expect(parseMvt('', '0', '1').error).toBe('Enter f(x), such as x^3 − 6x^2 + 11x − 6.');
    expect(parseMvt('x^5', '0', '1').error).toBe('Use powers of x up to x^4.');
    expect(parseMvt('2y', '0', '1').error).toBe('“2y” is not a term like 3x^2, −x or 4.');
    expect(parseMvt('2000x', '0', '1').error).toBe('Keep each coefficient between −1000 and 1000.');
    expect(parseMvt('x^2', '', '1').error).toBe('Enter a, the start of the interval, as a number.');
    expect(parseMvt('x^2', '0', 'b').error).toBe('Enter b, the end of the interval, as a number.');
    expect(parseMvt('x^2', '−21', '1').error).toBe('Keep a and b between −20 and 20.');
    expect(parseMvt('x^2', '2', '2').error).toBe('b must be greater than a.');
    expect(parseMvt('x^2', '−2', '3').values).toEqual({ coeffs: [0, 0, 1], a: -2, b: 3 });
  });
});
