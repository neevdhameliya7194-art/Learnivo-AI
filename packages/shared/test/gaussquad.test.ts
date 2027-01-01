import { describe, expect, it } from 'vitest';
import { gaussLegendre, gqErr, gqFix, parseGaussQuad, solveGaussQuad } from '../src/gaussquad';

const run = (...a: Parameters<typeof parseGaussQuad>) => {
  const p = parseGaussQuad(...a);
  if (!p.values) throw new Error(p.error);
  return solveGaussQuad(p.values);
};

describe('Gauss–Legendre quadrature', () => {
  it('nodes and weights match the textbook table', () => {
    const g1 = gaussLegendre(1);
    expect(g1.t).toEqual([0]);
    expect(g1.w[0]).toBeCloseTo(2, 14);
    const g2 = gaussLegendre(2);
    expect(g2.t[1]).toBeCloseTo(1 / Math.sqrt(3), 14);
    expect(g2.t[0]).toBe(-g2.t[1]!);
    expect(g2.w[0]).toBeCloseTo(1, 14);
    const g3 = gaussLegendre(3);
    expect(g3.t[2]).toBeCloseTo(Math.sqrt(0.6), 14);
    expect(g3.t[1]).toBe(0);
    expect(g3.w[1]).toBeCloseTo(8 / 9, 14);
    expect(g3.w[0]).toBeCloseTo(5 / 9, 14);
    const g4 = gaussLegendre(4);
    expect(g4.t[3]).toBeCloseTo(Math.sqrt(3 / 7 + (2 / 7) * Math.sqrt(6 / 5)), 14);
    expect(g4.w[3]).toBeCloseTo((18 - Math.sqrt(30)) / 36, 14);
    const g5 = gaussLegendre(5);
    expect(g5.t[4]).toBeCloseTo((1 / 3) * Math.sqrt(5 + 2 * Math.sqrt(10 / 7)), 14);
    expect(g5.w[2]).toBeCloseTo(128 / 225, 14);
    for (let n = 1; n <= 5; n++) {
      const g = gaussLegendre(n);
      expect(g.w.reduce((s, v) => s + v, 0)).toBeCloseTo(2, 13);
      for (let k = 1; k < n; k++) expect(g.t[k]!).toBeGreaterThan(g.t[k - 1]!);
    }
  });

  it('textbook: ∫ 1/(1 + x) from 0 to 1 with 2 points is 9/13', () => {
    const r = run('1/(1+x)', '0', '1', '2');
    expect(r.value).toBeCloseTo(9 / 13, 12);
    expect(r.reference).toBeCloseTo(Math.LN2, 12);
    expect(r.nc).toBeCloseTo(0.75, 12);
    expect(r.ncName).toBe('the trapezoidal rule');
    expect(r.degree).toBe(3);
    expect(r.lines).toEqual([
      'Map [−1, 1] onto [0, 1]: x = (b − a)/2 · t + (a + b)/2 = 0.5·t + 0.5',
      'Point 1: t = −0.577350, w = 1.000000, x = 0.211325, f(x) = 0.825542, w·f(x) = 0.825542',
      'Point 2: t = 0.577350, w = 1.000000, x = 0.788675, f(x) = 0.559073, w·f(x) = 0.559073',
      '∫ ≈ (b − a)/2 · Σ w·f(x) = 0.5 × 1.384615 = 0.692308',
    ]);
    expect(r.answer).toBe('∫ f(x) dx from 0 to 1 ≈ 0.692308 by 2-point Gauss–Legendre quadrature (exact for polynomials up to degree 3); the reference value is 0.693147, an error of 8.39e−4.');
  });

  it('is exact for degree 2n − 1 but not for degree 2n', () => {
    for (let n = 1; n <= 5; n++) {
      const d = 2 * n - 1;
      const exact = (2 ** (d + 1) - 1) / (d + 1);
      expect(run(`x^${d} + 1`, '1', '2', String(n)).value).toBeCloseTo(exact + 1, 9);
      const e2 = (2 ** (d + 2) - 1) / (d + 2);
      expect(Math.abs(run(`x^${d + 1}`, '1', '2', String(n)).value - e2)).toBeGreaterThan(1e-6);
    }
  });

  it('matches a direct formula and beats Newton–Cotes on random smooth integrals', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    let wins = 0;
    for (let t = 0; t < 40; t++) {
      const k = 1 + Math.floor(rnd() * 3);
      const a = Math.round(rnd() * 20 - 10) / 10;
      const b = a + 0.5 + Math.round(rnd() * 10) / 10;
      const n = 2 + Math.floor(rnd() * 4);
      const r = run(`cos(${k}x)`, String(a), String(b), String(n));
      const exact = (Math.sin(k * b) - Math.sin(k * a)) / k;
      expect(r.reference).toBeCloseTo(exact, 10);
      const { t: ts, w } = gaussLegendre(n);
      const direct = ((b - a) / 2) * ts.reduce((s, tk, i) => s + w[i]! * Math.cos(k * (((b - a) / 2) * tk + (a + b) / 2)), 0);
      expect(r.value).toBeCloseTo(direct, 12);
      if (r.error <= r.ncError) wins++;
    }
    expect(wins).toBe(40);
  });

  it('Newton–Cotes partner rules', () => {
    const f = (x: number) => Math.exp(x);
    expect(run('exp(x)', '0', '2', '1').nc).toBeCloseTo(2 * f(1), 12);
    expect(run('exp(x)', '0', '2', '1').ncName).toBe('the midpoint rule');
    expect(run('exp(x)', '0', '2', '3').nc).toBeCloseTo((1 / 3) * (f(0) + 4 * f(1) + f(2)), 12);
    expect(run('exp(x)', '0', '3', '4').nc).toBeCloseTo((3 / 8) * (f(0) + 3 * f(1) + 3 * f(2) + f(3)), 12);
    expect(run('exp(x)', '0', '4', '5').nc).toBeCloseTo((2 / 45) * (7 * f(0) + 32 * f(1) + 12 * f(2) + 32 * f(3) + 7 * f(4)), 12);
    expect(run('exp(x)', '0', '4', '5').ncName).toBe('Boole’s rule');
  });

  it('formats', () => {
    expect(gqFix(-0.0000001)).toBe('0.000000');
    expect(gqFix(-1.5)).toBe('−1.500000');
    expect(gqErr(0)).toBe('0');
    expect(gqErr(0.000839)).toBe('8.39e−4');
    const r = run('x^5 - 2x', '−1', '2', '3');
    expect(r.value).toBeCloseTo(7.5, 12);
    expect(r.lines[0]).toBe('Map [−1, 1] onto [−1, 2]: x = (b − a)/2 · t + (a + b)/2 = 1.5·t + 0.5');
    expect(run('x', '-3', '−1', '1').lines[0]).toBe('Map [−1, 1] onto [−3, −1]: x = (b − a)/2 · t + (a + b)/2 = 1·t − 2');
  });

  it('every error message', () => {
    expect(parseGaussQuad('', '0', '1', '2').error).toBe('Write a function of x, for example x^3 - 2x - 5.');
    expect(parseGaussQuad('x', '', '1', '2').error).toBe('Type the lower limit, such as 0, 1 or pi/2.');
    expect(parseGaussQuad('x', '0', ' ', '2').error).toBe('Type the upper limit, such as 0, 1 or pi/2.');
    expect(parseGaussQuad('x', 'a', '1', '2').error).toMatch(/^The lower limit is not a number: /);
    expect(parseGaussQuad('x', '0', 'x', '2').error).toBe('The upper limit must be a number (it cannot use x).');
    expect(parseGaussQuad('x', '0', '2000', '2').error).toBe('Keep the limits between −1000 and 1000.');
    expect(parseGaussQuad('x', '1', '1', '2').error).toBe('The lower limit must be less than the upper limit.');
    for (const n of ['', '0', '6', '2.5', 'two']) expect(parseGaussQuad('x', '0', '1', n).error).toBe('Use 1 to 5 Gauss points (a whole number).');
    expect(parseGaussQuad('1/x', '-1', '1', '3').error).toBe('f(x) is not a finite number at the Gauss point x = 0. Pick limits where the function is defined.');
    expect(parseGaussQuad('1/x', '-1', '1', '2').error).toBe('f(x) is not a finite number at x = 0, so the integral cannot be checked. Pick limits where the function is defined and finite, ends included.');
    expect(parseGaussQuad('ln(x)', '0', '2', '2').error).toBe('f(x) is not a finite number at x = 0, so the integral cannot be checked. Pick limits where the function is defined and finite, ends included.');
    expect(parseGaussQuad(' x^2 ', 'pi/2', 'pi', '2').values).toEqual({ f: 'x^2', a: Math.PI / 2, b: Math.PI, n: 2 });
  });
});
