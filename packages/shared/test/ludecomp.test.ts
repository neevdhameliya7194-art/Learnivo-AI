import { describe, expect, it } from 'vitest';
import { parseLU, showLU, solveLU, type LUMethod } from '../src/ludecomp';

const run = (m: string, b: string, method: LUMethod = 'doolittle') => {
  const p = parseLU(m, b, method);
  if (!p.values) throw new Error(p.error);
  return solveLU(p.values);
};

const mul = (L: number[][], U: number[][]) => L.map((row, i) => U[0]!.map((_, j) => row.reduce((acc, _v, k) => acc + L[i]![k]! * U[k]![j]!, 0)));

/** Determinant by cofactor expansion, independent of LU. */
const detCof = (a: number[][]): number =>
  a.length === 1 ? a[0]![0]! : a[0]!.reduce((acc, v, j) => acc + (j % 2 ? -1 : 1) * v * detCof(a.slice(1).map((r) => r.filter((_, k) => k !== j))), 0);

describe('LU decomposition', () => {
  it('Doolittle on the textbook 3×3 system gives x = (1, 1, 2)', () => {
    const r = run('2 1 1; 4 -6 0; -2 7 2', '5 -2 9');
    expect(r.L).toEqual([
      [1, 0, 0],
      [2, 1, 0],
      [-1, -1, 1],
    ]);
    expect(r.U).toEqual([
      [2, 1, 1],
      [0, -8, -2],
      [0, 0, 1],
    ]);
    expect(r.y).toEqual([5, -12, 2]);
    expect(r.x).toEqual([1, 1, 2]);
    expect(r.det).toBe(-16);
    expect(r.answer).toBe('x = (1, 1, 2); det A = −16');
    expect(r.steps.map((s) => s.text)).toContain('l₃₂ = (a₃₂ − l₃₁u₁₂) ÷ u₂₂ = (7 − (−1)·1) ÷ (−8) = −1');
    expect(r.steps[0]!.text).toBe('u₁₁ = a₁₁ = 2');
    expect(r.lines[2]).toBe("det A = det L × det U = product of U's diagonal = 2 × (−8) × 1 = −16.");
  });

  it('Crout puts the 1s on U’s diagonal and gives the same solution', () => {
    const r = run('2 1 1; 4 -6 0; -2 7 2', '5 -2 9', 'crout');
    expect(r.U.map((row, i) => row[i])).toEqual([1, 1, 1]);
    expect(r.L.map((row, i) => row[i])).toEqual([2, -8, 1]);
    expect(r.x).toEqual([1, 1, 2]);
    expect(r.answer).toBe('x = (1, 1, 2); det A = −16');
    const r2 = run('1 1 1; 4 3 -1; 3 5 3', '1 6 4', 'crout');
    expect(r2.answer).toBe('x = (1, 0.5, −0.5); det A = 10');
    expect(r2.steps.map((s) => s.text)).toContain('u₂₃ = (a₂₃ − l₂₁u₁₃) ÷ l₂₂ = (−1 − 4·1) ÷ (−1) = 5');
  });

  it('factorises without b, and reports a singular A', () => {
    expect(run('4 3; 6 3', '').answer).toBe('A = LU (Doolittle), det A = −6');
    const s = run('1 2; 2 4', '3 6');
    expect(s.singular).toBe(true);
    expect(s.x).toBeUndefined();
    expect(s.answer).toBe('A = LU (Doolittle), det A = 0: no unique solution');
  });

  it('L·U rebuilds A, det matches cofactors and Ax = b holds, on random matrices', () => {
    let seed = 99;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    let solved = 0;
    for (let t = 0; t < 300; t++) {
      const n = 2 + (t % 3);
      const a = Array.from({ length: n }, () => Array.from({ length: n }, () => Math.round(rnd() * 18 - 9)));
      const b = Array.from({ length: n }, () => Math.round(rnd() * 20 - 10));
      const method: LUMethod = t % 2 ? 'crout' : 'doolittle';
      const p = parseLU(a.map((r) => r.join(' ')).join('; '), b.join(' '), method);
      if (!p.values) {
        expect(p.error).toMatch(/no LU factorisation without row swaps/);
        continue;
      }
      const r = solveLU(p.values);
      const back = mul(r.L, r.U);
      back.forEach((row, i) => row.forEach((v, j) => expect(v).toBeCloseTo(a[i]![j]!, 8)));
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          if (j > i) expect(r.L[i]![j]).toBe(0);
          if (j < i) expect(r.U[i]![j]).toBe(0);
        }
      expect(r.L.map((row, i) => row[i])).toEqual(method === 'doolittle' ? new Array(n).fill(1) : expect.any(Array));
      expect(r.det).toBeCloseTo(detCof(a), 6);
      if (r.x) {
        solved++;
        a.forEach((row, i) => expect(row.reduce((acc, v, j) => acc + v * r.x![j]!, 0)).toBeCloseTo(b[i]!, 6));
      }
    }
    expect(solved).toBeGreaterThan(200);
  });

  it('every error message', () => {
    expect(parseLU('', '', 'doolittle').error).toBe('Type the matrix A, one row at a time, rows separated by semicolons.');
    expect(parseLU('1 x; 2 3', '', 'doolittle').error).toBe('Row 1: "x" is not a number.');
    expect(parseLU('1 2; 3 2000', '', 'doolittle').error).toBe('Keep every entry between −1000 and 1000.');
    expect(parseLU('5', '', 'doolittle').error).toBe('A must have 2, 3 or 4 rows.');
    expect(parseLU('1 2 3; 4 5 6', '', 'doolittle').error).toBe('A must be square: row 1 has 3 numbers, but there are 2 rows.');
    expect(parseLU('1 2; 3 4', '1 y', 'doolittle').error).toBe('b: "y" is not a number.');
    expect(parseLU('1 2; 3 4', '1 2 3', 'doolittle').error).toBe('b needs 2 numbers, one for each row of A (it has 3).');
    expect(parseLU('1 2; 3 4', '1 5000', 'doolittle').error).toBe('Keep every entry between −1000 and 1000.');
    expect(parseLU('0 1; 1 0', '', 'doolittle').error).toBe('The pivot u₁₁ is 0, so this A has no LU factorisation without row swaps. Swap two rows (PA = LU) and try again.');
    expect(parseLU('1 1 1; 1 1 2; 1 2 3', '', 'crout').error).toBe('The pivot l₂₂ is 0, so this A has no LU factorisation without row swaps. Swap two rows (PA = LU) and try again.');
    expect(parseLU('1 −2\n3 4', '−1, 2', 'doolittle').values?.a).toEqual([
      [1, -2],
      [3, 4],
    ]);
  });

  it('formats numbers', () => {
    expect(showLU(-0.33333333)).toBe('−0.3333');
    expect(showLU(1e-13)).toBe('0');
    expect(showLU(0.00001234)).toBe('1.234e−5');
    expect(showLU(2180)).toBe('2180');
  });
});
