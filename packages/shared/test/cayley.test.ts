import { describe, expect, it } from 'vitest';
import { parseCayley, showCharPoly, solveCayley } from '../src/cayley';

const run = (m: string, n: string) => {
  const p = parseCayley(m, n);
  if (!p.values) throw new Error(p.error);
  return solveCayley(p.values);
};

const mul = (a: number[][], b: number[][]) => a.map((row) => b[0]!.map((_, j) => row.reduce((acc, v, k) => acc + v * b[k]![j]!, 0)));
const close = (a: number[][], b: number[][]) => a.forEach((row, i) => row.forEach((v, j) => expect(v).toBeCloseTo(b[i]![j]!, 6)));

describe('Cayley–Hamilton', () => {
  it('the textbook 3×3: λ³ − 6λ² + 9λ − 4, A⁻¹ = (A² − 6A + 9I)/4', () => {
    const r = run('2 -1 1\n-1 2 -1\n1 -1 2', '4');
    expect(r.poly).toEqual([1, -6, 9, -4]);
    expect(showCharPoly(r.poly)).toBe('λ³ − 6λ² + 9λ − 4');
    expect(r.pOfA).toEqual([[0, 0, 0], [0, 0, 0], [0, 0, 0]]);
    close(r.inverse!, [[0.75, 0.25, -0.25], [0.25, 0.75, 0.25], [-0.25, 0.25, 0.75]]);
    expect(r.lines).toEqual([
      'Characteristic equation |A − λI| = λ³ − (trace)λ² + (sum of principal minors)λ − det = λ³ − 6λ² + 9λ − 4 = 0 (trace 6, minors 9, det 4)',
      'A² = [6 −5 5; −5 6 −5; 5 −5 6]',
      'A³ = [22 −21 21; −21 22 −21; 21 −21 22]',
      'Cayley–Hamilton: A³ − 6A² + 9A − 4I = [0 0 0; 0 0 0; 0 0 0], the zero matrix',
      'Multiply by A⁻¹: A⁻¹ = (A² − 6A + 9I) ÷ 4 = (1/4) [3 1 −1; 1 3 1; −1 1 3]',
      'λ^4 ÷ (λ³ − 6λ² + 9λ − 4) leaves the remainder 27λ² − 50λ + 24, so A^4 = 27A² − 50A + 24I = [86 −85 85; −85 86 −85; 85 −85 86]',
    ]);
    expect(r.answer).toBe('A³ − 6A² + 9A − 4I = 0; A⁻¹ = [0.75 0.25 −0.25; 0.25 0.75 0.25; −0.25 0.25 0.75]; A^4 = [86 −85 85; −85 86 −85; 85 −85 86].');
  });

  it('2×2: A² − 5A − 2I = 0 gives A⁻¹ = (A − 5I)/2', () => {
    const r = run('1 2; 3 4', '5');
    expect(showCharPoly(r.poly)).toBe('λ² − 5λ − 2');
    expect(r.inverse).toEqual([[-2, 1], [1.5, -0.5]]);
    expect(r.power).toEqual([[1069, 1558], [2337, 3406]]);
    expect(r.lines[3]).toBe('Multiply by A⁻¹: A⁻¹ = (A − 5I) ÷ 2 = (1/2) [−4 2; 3 −1]');
  });

  it('a singular matrix has no inverse but powers still reduce', () => {
    const r = run('1 2; 2 4', '3');
    expect(r.det).toBe(0);
    expect(r.inverse).toBeNull();
    expect(showCharPoly(r.poly)).toBe('λ² − 5λ');
    expect(r.power).toEqual([[25, 50], [50, 100]]);
    expect(r.answer).toBe('A² − 5A = 0; A is singular; A^3 = [25 50; 50 100].');
  });

  it('random integer matrices: p(A) = 0, A·A⁻¹ = I and r(A) = Aⁿ by repeated multiplication', () => {
    let seed = 13;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 200; t++) {
      const k = rnd() < 0.5 ? 2 : 3;
      const m = Array.from({ length: k }, () => Array.from({ length: k }, () => Math.floor(rnd() * 11) - 5));
      const n = 2 + Math.floor(rnd() * 9);
      const r = solveCayley({ m, n });
      r.pOfA.forEach((row) => row.forEach((v) => expect(v).toBe(0)));
      let direct = m;
      for (let p = 1; p < n; p++) direct = mul(direct, m);
      expect(r.power).toEqual(direct);
      if (r.inverse) close(mul(m, r.inverse), m.map((row, i) => row.map((_, j) => (i === j ? 1 : 0))));
      else expect(r.det).toBe(0);
    }
  });

  it('clear mistakes', () => {
    expect(parseCayley('1 2 3', '3').error).toBe('Type a 2×2 or 3×3 matrix, one row per line (or rows separated by semicolons).');
    expect(parseCayley('1 2; 3', '3').error).toBe('The matrix must be square: 2 rows need 2 numbers in every row.');
    expect(parseCayley('1 x; 3 4', '3').error).toBe('"x" is not a number.');
    expect(parseCayley('1 2; 3 4', '1').error).toBe('The power n must be a whole number from 2 to 12.');
    expect(parseCayley('1 2; 3 4', '13').error).toBe('The power n must be a whole number from 2 to 12.');
    expect(parseCayley('1 2; 3 4', '2.5').error).toBe('The power n must be a whole number from 2 to 12.');
  });
});
