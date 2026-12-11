import { describe, expect, it } from 'vitest';
import { parseTaylor, solveTaylor, taylorDerivative, taylorValue, TAYLOR_FUNCTIONS, type TaylorFn } from '../src/taylor';

const run = (fn: TaylorFn, a: string, n: string, x: string) => {
  const p = parseTaylor(fn, a, n, x);
  if (!p.values) throw new Error(p.error);
  return solveTaylor(p.values);
};

describe('Taylor and Maclaurin polynomials', () => {
  it('textbook Maclaurin polynomials', () => {
    const e = run('exp', '0', '3', '0.5');
    expect(e.polynomial).toBe('1 + x + 0.5x² + 0.1667x³');
    expect(e.approx).toBeCloseTo(1 + 0.5 + 0.125 + 0.125 / 6, 12);
    expect(e.answer).toBe('P₃(0.5) = 1.646 for eˣ about a = 0. The true value is 1.649, so the error is 0.002888; the Lagrange bound is 0.004294.');
    expect(run('sin', '0', '5', '1').polynomial).toBe('x − 0.1667x³ + 0.008333x⁵');
    expect(run('cos', '0', '4', '1').polynomial).toBe('1 − 0.5x² + 0.04167x⁴');
    expect(run('ln', '0', '4', '0.5').polynomial).toBe('x − 0.5x² + 0.3333x³ − 0.25x⁴');
    const g = run('geom', '0', '5', '0.5');
    expect(g.polynomial).toBe('1 + x + x² + x³ + x⁴ + x⁵');
    // Geometric series: 1 − 0.5⁶ over 1 − 0.5, so the error is exactly 0.5⁶/(1 − 0.5).
    expect(g.error).toBeCloseTo(0.5 ** 6 / 0.5, 12);
    expect(g.terms.map((t) => t.partial)).toEqual([1, 1.5, 1.75, 1.875, 1.9375, 1.96875]);
  });

  it('a centre other than 0 writes powers of (x − a)', () => {
    const e = run('exp', '1', '2', '1.5');
    expect(e.polynomial).toBe('2.718 + 2.718(x − 1) + 1.359(x − 1)²');
    expect(e.approx).toBeCloseTo(Math.E * (1 + 0.5 + 0.125), 12);
    expect(run('geom', '−1', '3', '0.5').polynomial).toBe('0.5 + 0.25(x + 1) + 0.125(x + 1)² + 0.0625(x + 1)³');
    expect(run('geom', '−1', '3', '0.5').radius).toBe(2);
  });

  it('every derivative from the closed form matches a numerical derivative', () => {
    const fns: TaylorFn[] = ['exp', 'sin', 'cos', 'ln', 'geom'];
    for (const fn of fns) {
      for (const a of [-0.5, 0, 0.3]) {
        for (let k = 1; k <= 3; k++) {
          const d = 1e-3;
          const num = (taylorDerivative(fn, a + d, k - 1) - taylorDerivative(fn, a - d, k - 1)) / (2 * d);
          expect(Math.abs(taylorDerivative(fn, a, k) - num) / Math.max(1, Math.abs(num))).toBeLessThan(1e-5);
        }
        expect(taylorDerivative(fn, a, 0)).toBeCloseTo(taylorValue(fn, a), 12);
      }
    }
  });

  it('on 500 random cases the error never exceeds the Lagrange bound, and n = 12 inside the radius is close', () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 500; i++) {
      const fn = TAYLOR_FUNCTIONS[Math.floor(rnd() * 5)]!.id;
      const a = fn === 'ln' ? -0.8 + rnd() * 3 : fn === 'geom' ? -2 + rnd() * 2.8 : -3 + rnd() * 6;
      const x = fn === 'ln' ? -0.9 + rnd() * 3 : fn === 'geom' ? -2 + rnd() * 2.9 : -3 + rnd() * 6;
      const n = Math.floor(rnd() * 13);
      const r = solveTaylor({ fn, a, n, x });
      expect(r.error).toBeLessThanOrEqual(r.bound * (1 + 1e-9) + 1e-12);
      // The partial sums are the running total of the terms.
      expect(r.terms.at(-1)!.partial).toBeCloseTo(r.approx, 12);
      expect(r.plot.xs.every((t) => (fn === 'ln' ? t > -1 : fn === 'geom' ? t < 1 : true))).toBe(true);
    }
    expect(run('sin', '0', '12', '2').error).toBeLessThan(2e-6);
    expect(run('ln', '0', '12', '0.3').error).toBeLessThan(1e-7);
  });

  it('convergence: everywhere, inside, outside and on the edge', () => {
    expect(run('cos', '0', '2', '9').convergence).toBe('The series for cos x converges for every x, so with enough terms P gets as close to f as you like.');
    expect(run('ln', '0', '4', '0.5').convergence).toBe('The series about a = 0 converges for |x − a| < 1; here |x − a| = 0.5, inside, so more terms help.');
    const out = run('ln', '0', '6', '1.5');
    expect(out.convergence).toBe('The series about a = 0 converges only for |x − a| < 1; here |x − a| = 1.5, outside, so more terms make it worse.');
    // Outside the radius the error grows with n.
    expect(run('ln', '0', '10', '1.5').error).toBeGreaterThan(out.error);
    expect(run('ln', '0', '3', '1').convergence).toBe('Here |x − a| = 1 is exactly the radius of convergence, the edge of the interval, where the terms shrink very slowly or not at all.');
  });

  it('edge cases: n = 0, x = a and zero coefficients', () => {
    const c = run('cos', '0', '0', '0.4');
    expect(c.polynomial).toBe('1');
    expect(c.answer).toBe('P₀(0.4) = 1 for cos x about a = 0. The true value is 0.9211, so the error is 0.07894; the Lagrange bound is 0.4.');
    expect(run('sin', '0', '0', '1').polynomial).toBe('0');
    const same = run('exp', '2', '5', '2');
    expect(same.error).toBeCloseTo(0, 12);
    expect(same.bound).toBe(0);
    expect(run('sin', '0', '12', '1').answer).toContain('P₁₂(1)');
  });

  it('every error message', () => {
    expect(parseTaylor('exp', '', '3', '1').error).toBe('Type the centre a as a number, such as 0.');
    expect(parseTaylor('exp', '11', '3', '1').error).toBe('Keep the centre a between −10 and 10.');
    expect(parseTaylor('exp', '0', '13', '1').error).toBe('The order n must be a whole number from 0 to 12.');
    expect(parseTaylor('exp', '0', '2.5', '1').error).toBe('The order n must be a whole number from 0 to 12.');
    expect(parseTaylor('exp', '0', '3', 'x').error).toBe('Type the point x as a number, such as 0.5.');
    expect(parseTaylor('exp', '0', '3', '−12').error).toBe('Keep x between −10 and 10.');
    expect(parseTaylor('ln', '−1', '3', '1').error).toBe('ln(1 + x) is only defined for x > −1, so the centre a must be more than −1.');
    expect(parseTaylor('ln', '0', '3', '−2').error).toBe('ln(1 + x) is only defined for x > −1, so x must be more than −1.');
    expect(parseTaylor('geom', '1', '3', '0').error).toBe('This lab uses 1/(1 − x) only for x < 1, so the centre a must be less than 1.');
    expect(parseTaylor('geom', '0', '3', '1.5').error).toBe('This lab uses 1/(1 − x) only for x < 1, so x must be less than 1.');
    expect(parseTaylor('sin', '−1.5', '3', '0.25').values).toEqual({ fn: 'sin', a: -1.5, n: 3, x: 0.25 });
  });
});
