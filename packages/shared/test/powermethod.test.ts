import { describe, expect, it } from 'vitest';
import { eigen } from '../src/eigen';
import { parsePowerMethod, powerVec, solvePowerMethod } from '../src/powermethod';

const run = (...a: Parameters<typeof parsePowerMethod>) => {
  const p = parsePowerMethod(...a);
  if (!p.values) throw new Error(p.error);
  return solvePowerMethod(p.values);
};

describe('Power method', () => {
  it('textbook iterations: y = A·x, λ is the largest component, x = y/λ', () => {
    const r = run('1 2\n3 4', '1 1', '0.0001', '30');
    expect(r.rows[0]).toMatchObject({ y: [3, 7], lambda: 7, change: null });
    expect(r.rows[0]!.x[0]).toBeCloseTo(3 / 7, 12);
    expect(r.rows[1]!.lambda).toBeCloseTo(37 / 7, 12);
    expect(r.converged).toBe(true);
    expect(r.lambda!).toBeCloseTo((5 + Math.sqrt(33)) / 2, 3);
    expect(r.answer).toBe(`Dominant eigenvalue ≈ 5.372 after ${r.rows.length} iterations, eigenvector ≈ ${powerVec(r.vector!)}.`);
    const t = run('25 1 2\n1 3 0\n2 0 -4', '1 0 0', '0.001', '30');
    expect(t.rows.slice(0, 2).map((x) => x.lambda)).toEqual([25, 25.2]);
    expect(t.answer).toMatch(/^Dominant eigenvalue ≈ 25\.18 after \d+ iterations/);
  });

  it('a negative dominant eigenvalue keeps its sign; the Rayleigh quotient agrees', () => {
    const r = run('-5 1\n0 2', '', '0.0001', '50');
    expect(r.converged).toBe(true);
    expect(r.lambda!).toBeCloseTo(-5, 3);
    expect(r.rayleigh!).toBeCloseTo(-5, 3);
  });

  it('equal-sized eigenvalues: the estimate looks settled but the vector flips, so it does not converge', () => {
    const r = run('0 1\n1 0', '1 0', '0.001', '10');
    expect(r.converged).toBe(false);
    expect(r.rows.map((x) => x.lambda)).toEqual(Array(10).fill(1));
    expect(r.answer).toBe('Not settled after 10 iterations: the last estimate is 1 (change 0). Allow more iterations; if the vector keeps flipping, the two largest eigenvalues are equal in size.');
    expect(run('1 1\n1 1', '1 -1', '0.001', '10').answer).toBe('A·x is the zero vector at once: the starting vector is in the null space of A. Try another starting vector.');
  });

  it('agrees with the characteristic-equation eigenvalues on random symmetric matrices', () => {
    let seed = 17;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    let checked = 0;
    for (let t = 0; t < 200; t++) {
      const n = 2 + (t % 2);
      const m = Array.from({ length: n }, () => Array(n).fill(0) as number[]);
      for (let i = 0; i < n; i++) for (let j = i; j < n; j++) m[i]![j] = m[j]![i] = Math.floor(rnd() * 19) - 9;
      const ev = eigen(m).values.map((v) => v.re).sort((a, b) => Math.abs(b) - Math.abs(a));
      // Only clearly dominant cases converge within the limit. A start orthogonal to the dominant
      // eigenvector would converge to another eigenvalue, so the start is not all ones.
      if (Math.abs(ev[1]!) / Math.abs(ev[0]!) > 0.6) continue;
      const r = run(m.map((row) => row.join(' ')).join('\n'), ['1', '0.37', '0.61'].slice(0, n).join(' '), '0.000001', '50');
      if (r.zero) continue;
      expect(r.converged).toBe(true);
      expect(r.lambda!).toBeCloseTo(ev[0]!, 3);
      // A·x ≈ λ·x for the final vector.
      const ax = m.map((row) => row.reduce((s, a, j) => s + a * r.vector![j]!, 0));
      ax.forEach((v, i) => expect(v).toBeCloseTo(r.lambda! * r.vector![i]!, 3));
      checked++;
    }
    expect(checked).toBeGreaterThan(60);
  });

  it('clear mistakes', () => {
    expect(parsePowerMethod('1 2 3', '', '0.001', '10').error).toBe('Type a 2×2 or 3×3 matrix, one row per line (or rows separated by semicolons).');
    expect(parsePowerMethod('1 2\n3', '', '0.001', '10').error).toBe('The matrix must be square: 2 rows need 2 numbers in every row.');
    expect(parsePowerMethod('1 2\n3 4', '1', '0.001', '10').error).toBe('The starting vector needs 2 numbers, such as 1 1.');
    expect(parsePowerMethod('1 2\n3 4', '0 0', '0.001', '10').error).toBe('The starting vector cannot be all zeros.');
    expect(parsePowerMethod('1 2\n3 4', '', '0', '10').error).toBe('The tolerance must be a positive number up to 1, such as 0.001.');
    expect(parsePowerMethod('1 2\n3 4', '', '', '10').error).toBe('The tolerance must be a positive number up to 1, such as 0.001.');
    expect(parsePowerMethod('1 2\n3 4', '', '0.001', '51').error).toBe('Use 1 to 50 iterations.');
    expect(parsePowerMethod('1 2\n3 4', '(1, −1)', '0.001', '5').values!.start).toEqual([1, -1]);
  });
});
