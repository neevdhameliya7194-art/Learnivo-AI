import { describe, expect, it } from 'vitest';
import { parseIter, showIter, solveIter } from '../src/iterative';

const solve = (rows: string[], tol = '0.001') => solveIter(parseIter(rows, tol).values!);

describe('Jacobi and Gauss–Seidel', () => {
  it('10x + y + z = 12 and its cyclic partners: both reach (1, 1, 1), Gauss–Seidel sooner', () => {
    const r = solve(['10 1 1 12', '1 10 1 12', '1 1 10 12']);
    expect(r.answer).toBe('x = 1, y = 1, z = 1 (Gauss–Seidel 4 iterations, Jacobi 6 iterations)');
    expect(r.formulas).toEqual(['x = (12 − y − z) / 10', 'y = (12 − x − z) / 10', 'z = (12 − x − y) / 10']);
    expect(r.dominant).toBe(true);
    // Jacobi uses only the old values, so the first iteration gives 1.2 for all three.
    expect(r.jacobi.rows[1]).toEqual([1.2, 1.2, 1.2]);
    // Gauss–Seidel uses the new x at once: y = (12 − 1.2 − 0)/10 = 1.08.
    expect(r.seidel.rows[1]!.map(showIter)).toEqual(['1.2', '1.08', '0.972']);
    expect(r.jacobi.change.slice(1).map(showIter)).toEqual(['1.2', '0.24', '0.048', '0.0096', '0.00192', '0.000384']);
    expect(r.exact).toEqual([1, 1, 1]);
  });

  it('the textbook system 20x + y − 2z = 17, 3x + 20y − z = −18, 2x − 3y + 20z = 25', () => {
    const r = solve(['20 1 -2 17', '3 20 -1 -18', '2 -3 20 25'], '0.0001');
    expect(r.answer).toBe('x = 1, y = −1, z = 1 (Gauss–Seidel 4 iterations, Jacobi 6 iterations)');
    expect(r.formulas[1]).toBe('y = (−18 − 3x + z) / 20');
    expect(r.seidel.rows[1]!.map(showIter)).toEqual(['0.85', '−1.028', '1.011']);
  });

  it('both methods agree with elimination on random diagonally dominant systems', () => {
    let seed = 3;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (let trial = 0; trial < 80; trial++) {
      const n = rnd() < 0.5 ? 2 : 3;
      const rows = Array.from({ length: n }, (_, i) => {
        const coeffs = Array.from({ length: n }, () => Math.round(rnd() * 10 - 5));
        // Diagonal at least twice the rest of the row, so both methods settle well within 50 iterations.
        coeffs[i] = 2 * coeffs.reduce((s, v, j) => (j === i ? s : s + Math.abs(v)), 0) + 1 + Math.round(rnd() * 6);
        if (rnd() < 0.5) coeffs[i] = -coeffs[i]!;
        return [...coeffs, Math.round(rnd() * 40 - 20)].join(' ');
      });
      if (n === 2) rows.push('');
      const r = solve(rows, '0.000001');
      expect(r.dominant).toBe(true);
      expect(r.jacobi.converged).toBe(true);
      expect(r.seidel.converged).toBe(true);
      for (const run of [r.jacobi, r.seidel]) run.rows.at(-1)!.forEach((v, i) => expect(Math.abs(v - r.exact![i]!)).toBeLessThan(1e-4));
      // The answer really satisfies every equation.
      const x = r.seidel.rows.at(-1)!;
      r.input.a.forEach((row, i) => expect(row.reduce((s, c, j) => s + c * x[j]!, 0)).toBeCloseTo(r.input.b[i]!, 3));
    }
  });

  it('a system that is not diagonally dominant diverges, and reordering it fixes that', () => {
    const bad = solve(['1 3 7', '4 1 6', '']);
    expect(bad.dominant).toBe(false);
    expect(bad.weakRows).toEqual([0, 1]);
    expect(bad.jacobi.diverged).toBe(true);
    expect(bad.seidel.diverged).toBe(true);
    expect(bad.answer).toBe('Neither method settles: Jacobi diverges, Gauss–Seidel diverges');
    expect(bad.exact!.map(showIter)).toEqual(['1', '2']);
    const good = solve(['4 1 6', '1 3 7', '']);
    expect(good.dominant).toBe(true);
    expect(good.answer).toBe('x = 1, y = 2 (Gauss–Seidel 5 iterations, Jacobi 8 iterations)');
    // Weak dominance (|5| = 2 + 3) still converges here.
    const weak = solve(['5 -2 3 -1', '-3 9 1 2', '2 -1 -7 3']);
    expect(weak.weakRows).toEqual([0]);
    expect(weak.answer).toBe('x = 0.1861, y = 0.3312, z = −0.4227 (Gauss–Seidel 5 iterations, Jacobi 7 iterations)');
  });

  it('a singular system has no exact solution, and a slow one stops at the limit', () => {
    const r = solve(['2 1 3', '4 2 6', '']);
    expect(r.exact).toBeUndefined();
    const slow = solve(['1 0.99 2', '0.99 1 2', ''], '0.00000001');
    expect(slow.jacobi.converged).toBe(false);
    expect(slow.jacobi.diverged).toBe(false);
    expect(slow.jacobi.iterations).toBe(50);
    expect(slow.answer).toContain('Jacobi has not settled after 50 iterations');
  });

  it('parsing and mistakes', () => {
    expect(parseIter(['4, 1 = 6', '1 3 | 7', ' '], '0.01').values).toEqual({ a: [[4, 1], [1, 3]], b: [6, 7], tol: 0.01 });
    expect(parseIter(['−4 1 6', '1 3 7', ''], '1e-3').values!.a[0]).toEqual([-4, 1]);
    expect(parseIter(['', '1 3 7', ''], '0.001').error).toBe('Equation 1 is empty. Type 3 numbers: 2 coefficients and the right-hand side.');
    expect(parseIter(['4 1 6', '1 3', ''], '0.001').error).toBe('Equation 2 has 2 numbers; with 2 unknowns type 3: 2 coefficients and the right-hand side.');
    expect(parseIter(['4 a 6', '1 3 7', ''], '0.001').error).toBe('Equation 1: "a" is not a number.');
    expect(parseIter(['4 1 6', '1 0 7', ''], '0.001').error).toBe('The coefficient of y in equation 2 is 0, so y cannot be found from it. Reorder the equations so every diagonal coefficient is non-zero.');
    expect(parseIter(['4 1 6', '1 3 7', ''], '').error).toBe('Type the tolerance as a small positive number, such as 0.001.');
    expect(parseIter(['4 1 6', '1 3 7', ''], '5').error).toBe('Use a tolerance between 0.00000001 and 1.');
    expect(parseIter(['4 1 6', '1 3 9000000', ''], '0.001').error).toBe('Equation 2: 9000000 is too large.');
  });
});
