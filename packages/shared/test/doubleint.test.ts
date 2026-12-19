import { describe, expect, it } from 'vitest';
import { fmtDoubleInt, parseDoubleInt, solveDoubleInt } from '../src/doubleint';

const run = (...a: Parameters<typeof parseDoubleInt>) => {
  const p = parseDoubleInt(...a);
  if (!p.values) throw new Error(p.error);
  return solveDoubleInt(p.values);
};

describe('Double integrals over a region', () => {
  it('integrates x·y over a triangle in both orders (change of order)', () => {
    const a = run('x*y', 'dydx', '0', '1', '0', 'x');
    const b = run('x*y', 'dxdy', '0', '1', 'y', '1');
    for (const r of [a, b]) {
      expect(r.value).toBeCloseTo(1 / 8, 12);
      expect(r.area).toBeCloseTo(1 / 2, 12);
      expect(r.cx).toBeCloseTo(2 / 3, 12);
      expect(r.cy).toBeCloseTo(1 / 3, 12);
    }
    expect(a.answer).toBe('∬ f dA = 0.125 (order dy dx). The region has area 0.5 and centroid (0.6667, 0.3333); the average value of f over it is 0.25.');
    expect(b.answer).toBe('∬ f dA = 0.125 (order dx dy). The region has area 0.5 and centroid (0.6667, 0.3333); the average value of f over it is 0.25.');
    // Each strip's inner integral is x·x²/2 at the strip.
    for (const s of a.strips) expect(s.inner).toBeCloseTo(s.t ** 3 / 2, 12);
    expect(a.strips.map((s) => s.t)).toEqual([1, 3, 5, 7, 9, 11].map((k) => k / 12));
  });

  it('matches textbook areas, centroids and polar results', () => {
    const lens = run('1', 'dydx', '0', '1', 'x^2', 'sqrt(x)');
    expect(lens.area).toBeCloseTo(1 / 3, 9);
    expect(lens.cx).toBeCloseTo(9 / 20, 9);
    expect(lens.cy).toBeCloseTo(9 / 20, 9);
    const quarter = run('x^2+y^2', 'dydx', '0', '1', '0', 'sqrt(1-x^2)');
    expect(quarter.value).toBeCloseTo(Math.PI / 8, 9);
    expect(quarter.area).toBeCloseTo(Math.PI / 4, 9);
    expect(quarter.cx).toBeCloseTo(4 / (3 * Math.PI), 9);
    expect(quarter.answer).toBe('∬ f dA = 0.3927 (order dy dx). The region has area 0.7854 and centroid (0.4244, 0.4244); the average value of f over it is 0.5.');
    expect(run('1', 'dydx', '-1', '1', '-sqrt(1-x^2)', 'sqrt(1-x^2)').value).toBeCloseTo(Math.PI, 9);
    expect(run('x+2y', 'dydx', '0', '2', '1', '3').answer).toBe('∬ f dA = 20 (order dy dx). The region has area 4 and centroid (1, 2); the average value of f over it is 5.');
    // ∫0^1 ∫0^y e^(x+y) dx dy = (e − 1)²/2
    expect(run('exp(x+y)', 'dxdy', '0', '1', '0', 'y').value).toBeCloseTo((Math.E - 1) ** 2 / 2, 9);
  });

  it('agrees with exact values for random monomials in both orders', () => {
    let seed = 11;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let t = 0; t < 40; t++) {
      const p = Math.floor(rnd() * 4);
      const q = Math.floor(rnd() * 4);
      const k = 1 + Math.floor(rnd() * 3);
      const f = `${k}*x^${p}*y^${q}`;
      // Triangle 0 ≤ y ≤ x ≤ 1: k / ((q + 1)(p + q + 2)).
      const exact = k / ((q + 1) * (p + q + 2));
      expect(run(f, 'dydx', '0', '1', '0', 'x').value).toBeCloseTo(exact, 10);
      expect(run(f, 'dxdy', '0', '1', 'y', '1').value).toBeCloseTo(exact, 10);
      // Rectangle [0, 2] × [1, 3]: separable.
      const rect = (k * 2 ** (p + 1)) / (p + 1) * ((3 ** (q + 1) - 1) / (q + 1));
      expect(run(f, 'dydx', '0', '2', '1', '3').value / rect).toBeCloseTo(1, 10);
    }
  });

  it('formats and handles a region with no area', () => {
    expect(fmtDoubleInt(-0.0123456)).toBe('−0.01235');
    expect(fmtDoubleInt(1e-14)).toBe('0');
    expect(run('1', 'dydx', '0', '1', 'x', 'x').answer).toBe('∬ f dA = 0: the two y limits are equal everywhere, so the region has no area.');
  });

  it('clear mistakes', () => {
    expect(parseDoubleInt('', 'dydx', '0', '1', '0', '1').error).toBe('Write f(x, y), for example x*y or 1 for the area.');
    expect(parseDoubleInt('x*', 'dydx', '0', '1', '0', '1').error).toBe('f(x, y): The expression ends too early.');
    expect(parseDoubleInt('x', 'dydx', '', '1', '0', '1').error).toBe('Type the lower limit of x, such as 0, 1 or pi/2.');
    expect(parseDoubleInt('x', 'dydx', 'x', '1', '0', '1').error).toBe('The lower limit of x must be a number (it cannot use x or y).');
    expect(parseDoubleInt('x', 'dydx', '0', '200', '0', '1').error).toBe('Keep the limits between −100 and 100.');
    expect(parseDoubleInt('x', 'dydx', '1', '0', '0', '1').error).toBe('The lower limit of x must be less than the upper limit.');
    expect(parseDoubleInt('x', 'dydx', '0', '1', '', '1').error).toBe('Type the lower limit of y as a function of x, such as 0 or x^2.');
    expect(parseDoubleInt('x', 'dydx', '0', '1', 'y', '1').error).toBe('The lower limit of y can use only x, not y.');
    expect(parseDoubleInt('x', 'dxdy', '0', '1', 'x', '1').error).toBe('The lower limit of x can use only y, not x.');
    expect(parseDoubleInt('x', 'dydx', '0', '1', '0', 'foo').error).toBe('The upper limit of y: "foo" is not known. Use x, numbers, + - * / ^, brackets, pi, e and functions such as sin, cos, exp, ln, sqrt.');
    expect(parseDoubleInt('x', 'dydx', '0', '2', '0', 'sqrt(1-x)').error).toBe('The limits of y are not finite numbers at x = 1.047. Keep x where both curves are defined.');
    expect(parseDoubleInt('x', 'dydx', '0', '1', '0', '2000').error).toBe('The limits of y go beyond ±1000 at x = 0.');
    expect(parseDoubleInt('x', 'dydx', '0', '1', 'x', 'x^2').error).toBe('At x = 0.0007248 the lower limit of y (0.0007248) is greater than the upper limit (5.253e−7). The lower curve must not cross the upper one in this range.');
  });
});
