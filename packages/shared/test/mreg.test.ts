import { describe, expect, it } from 'vitest';
import { parseMreg, showMreg, solveMreg } from '../src/mreg';

const run = (...a: Parameters<typeof parseMreg>) => {
  const p = parseMreg(...a);
  if (!p.values) throw new Error(p.error);
  return solveMreg(p.values);
};

/** Cramer's rule on the raw normal equations: an independent check of the centred formulas. */
function cramer(x1: number[], x2: number[], y: number[]) {
  const n = y.length;
  const S = (f: (i: number) => number) => y.reduce((s, _, i) => s + f(i), 0);
  const a = [
    [n, S((i) => x1[i]!), S((i) => x2[i]!)],
    [S((i) => x1[i]!), S((i) => x1[i]! ** 2), S((i) => x1[i]! * x2[i]!)],
    [S((i) => x2[i]!), S((i) => x1[i]! * x2[i]!), S((i) => x2[i]! ** 2)],
  ];
  const rhs = [S((i) => y[i]!), S((i) => x1[i]! * y[i]!), S((i) => x2[i]! * y[i]!)];
  const det = (m: number[][]) => m[0]![0]! * (m[1]![1]! * m[2]![2]! - m[1]![2]! * m[2]![1]!) - m[0]![1]! * (m[1]![0]! * m[2]![2]! - m[1]![2]! * m[2]![0]!) + m[0]![2]! * (m[1]![0]! * m[2]![1]! - m[1]![1]! * m[2]![0]!);
  const d = det(a);
  return [0, 1, 2].map((k) => det(a.map((row, i) => row.map((v, j) => (j === k ? rhs[i]! : v)))) / d);
}

describe('Multiple linear regression', () => {
  it('fits sales on TV and radio advertising', () => {
    const r = run('2 3 5 6 8 9', '1 2 2 4 3 5', '8 11 14 18 20 24', '7, 3');
    expect(r.b0).toBeCloseTo(3.7, 10);
    expect(r.b1).toBeCloseTo(1.575, 10);
    expect(r.b2).toBeCloseTo(1.225, 10);
    expect(r.sse).toBeCloseTo(0.025, 10);
    expect(r.predicted).toBeCloseTo(18.4, 10);
    expect(r.normal[1]).toBe('Σx₁y = b₀Σx₁ + b₁Σx₁² + b₂Σx₁x₂:  603 = 33b₀ + 219b₁ + 111b₂');
    expect(r.steps[1]).toBe('Centred sums: S₁₁ = 37.5, S₂₂ = 10.83, S₁₂ = 17.5, S₁y = 80.5, S₂y = 40.83; D = S₁₁S₂₂ − S₁₂² = 100.');
    expect(r.steps[5]).toBe('Adjusted R² = 1 − (1 − R²)(n − 1)/(n − 3) = 0.9998; standard error s = √(SSE/(n − 3)) = 0.09129.');
    expect(r.steps[6]).toBe('At x₁ = 7, x₂ = 3: ŷ = 3.7 + 1.575(7) + 1.225(3) = 18.4.');
    expect(r.answer).toBe('ŷ = 3.7 + 1.575x₁ + 1.225x₂, R² = 0.9999. At x₁ = 7, x₂ = 3: ŷ = 18.4.');
  });

  it('recovers an exact plane with R² = 1 and zero residuals', () => {
    const r = run('1 2 3 4 5', '6 2 8 4 10', '15 15 20 20 25', '');
    expect(r.answer).toBe('ŷ = 10 + 2x₁ + 0.5x₂, R² = 1.');
    expect(r.rows.every((x) => x.residual === 0)).toBe(true);
    expect(showMreg(r.se)).toBe('0');
    expect(r.predicted).toBeNull();
  });

  it('shows a coefficient whose sign differs from the simple correlation', () => {
    const r = run('2 4 5 7 8 10 11', '8 7 6 7 5 6 4', '48 56 59 68 69 79 80', '9 6');
    expect(showMreg(r.b2)).toBe('1.332');
    expect(r.r2y).toBeLessThan(0);
    expect(showMreg(r.r2y)).toBe('−0.7764');
    expect(r.answer).toBe('ŷ = 29.86 + 4.1x₁ + 1.332x₂, R² = 0.9984. At x₁ = 9, x₂ = 6: ŷ = 74.75.');
    expect(run('1 2 3 4', '4 1 3 2', '−1 5 2 6', '').equation).toBe(solveMreg({ x1: [1, 2, 3, 4], x2: [4, 1, 3, 2], y: [-1, 5, 2, 6], at: null }).equation);
    expect(run('0 1 0 1', '0 0 1 1', '5 3 6 4', '').equation).toBe('ŷ = 5 − 2x₁ + x₂');
  });

  it('agrees with Cramer’s rule; residuals sum to 0 and are orthogonal to x₁ and x₂ (random data)', () => {
    let seed = 2026;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 300; t++) {
      const n = 4 + Math.floor(rnd() * 17);
      const x1 = Array.from({ length: n }, () => Math.round(rnd() * 40 - 10));
      const x2 = Array.from({ length: n }, () => Math.round(rnd() * 30));
      const y = x1.map((a, i) => Math.round(3 + 2 * a - 1.5 * x2[i]! + (rnd() - 0.5) * 20));
      const p = parseMreg(x1.join(' '), x2.join(' '), y.join(' '), '1 1');
      if (!p.values) continue; // a rare collinear or constant draw
      const r = solveMreg(p.values);
      const [c0, c1, c2] = cramer(x1, x2, y);
      const tol = (v: number) => 1e-6 * (1 + Math.abs(v));
      expect(Math.abs(r.b0 - c0!)).toBeLessThan(tol(c0!));
      expect(Math.abs(r.b1 - c1!)).toBeLessThan(tol(c1!));
      expect(Math.abs(r.b2 - c2!)).toBeLessThan(tol(c2!));
      const scale = 1e-7 * (1 + r.sst);
      expect(Math.abs(r.rows.reduce((s, x) => s + x.residual, 0))).toBeLessThan(scale);
      expect(Math.abs(r.rows.reduce((s, x) => s + x.residual * x.x1, 0))).toBeLessThan(scale * 40);
      expect(Math.abs(r.rows.reduce((s, x) => s + x.residual * x.x2, 0))).toBeLessThan(scale * 40);
      expect(r.r2).toBeGreaterThanOrEqual(Math.max(r.r1y ** 2, r.r2y ** 2) - 1e-9);
      expect(r.adjR2).toBeLessThanOrEqual(r.r2 + 1e-12);
      expect(r.predicted).toBeCloseTo(r.b0 + r.b1 + r.b2, 9);
    }
  });

  it('rejects bad input with friendly messages', () => {
    expect(parseMreg('', '1', '1', '').error).toBe('Type the x₁ values, separated by spaces or commas.');
    expect(parseMreg('1 2 3 4', '1 2 a 4', '1 2 3 4', '').error).toBe('"a" in the x₂ values is not a number.');
    expect(parseMreg('1 2 3 4', '1 2 3 4', '', '').error).toBe('Type the y values, separated by spaces or commas.');
    expect(parseMreg('1 2 3 4', '1 2 3', '1 2 3 4', '').error).toBe('x₁, x₂ and y need the same number of values (now 4, 3 and 4).');
    expect(parseMreg('1 2 3', '1 3 2', '1 2 3', '').error).toBe('Give at least 4 data points: three coefficients are fitted, and the error needs at least one more point.');
    const many = Array.from({ length: 21 }, (_, i) => i).join(' ');
    expect(parseMreg(many, many, many, '').error).toBe('Use at most 20 data points.');
    expect(parseMreg('2 2 2 2', '1 2 3 4', '1 2 3 5', '').error).toBe('All x₁ values are equal, so the effect of x₁ cannot be told apart from the constant b₀.');
    expect(parseMreg('1 2 3 4', '5 5 5 5', '1 2 3 5', '').error).toBe('All x₂ values are equal, so the effect of x₂ cannot be told apart from the constant b₀.');
    expect(parseMreg('1 2 3 4', '3 5 7 9', '1 2 3 5', '').error).toBe('x₁ and x₂ are collinear (x₂ is an exact straight-line function of x₁), so the normal equations have no unique solution.');
    expect(parseMreg('1 2 3 4', '4 1 3 2', '7 7 7 7', '').error).toBe('All y values are equal, so there is no variation for x₁ and x₂ to explain.');
    expect(parseMreg('1 2 3 4', '4 1 3 2', '1 2 3 5', '7').error).toBe('Type the point to predict at as two numbers, x₁ and x₂, such as 7, 3 (or leave it empty).');
    expect(parseMreg('1 2 3 4', '4 1 3 2', '1 2 3 5', '(7, −3)').values!.at).toEqual([7, -3]);
  });
});
