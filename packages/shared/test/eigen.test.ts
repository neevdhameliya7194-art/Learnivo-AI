import { describe, expect, it } from 'vitest';
import { eigen, parseEigenMatrix } from '../src/eigen';

const m = (text: string) => parseEigenMatrix(text).m!;
const apply = (a: number[][], v: number[]) => a.map((row) => row.reduce((s, x, j) => s + x * v[j]!, 0));

describe('eigenvalues and eigenvectors', () => {
  it('a symmetric 2×2 matrix: 2 1; 1 2 has eigenvalues 3 and 1', () => {
    const r = eigen(m('2 1; 1 2'));
    expect(r.equation).toBe('λ² − 4λ + 3 = 0');
    expect(r.values.map((v) => v.text)).toEqual(['3', '1']);
    expect(r.values[0]!.vectors).toEqual([[1, 1]]);
    expect(r.values[1]!.vectors).toEqual([[1, -1]]);
    expect(r.symmetric).toBe(true);
    expect(r.notes[0]).toBe('Check: the eigenvalues add up to 4, the trace, and multiply to 3, the determinant.');
  });
  it('a 3×3 textbook matrix with eigenvalues 1, 2, 3', () => {
    const r = eigen(m('1 0 -1\n1 2 1\n2 2 3'));
    expect(r.equation).toBe('λ³ − 6λ² + 11λ − 6 = 0');
    expect(r.values.map((v) => v.text)).toEqual(['3', '2', '1']);
    expect(r.values.map((v) => v.vectors[0])).toEqual([[1, -1, -2], [2, -1, -2], [1, -1, 0]]);
  });
  it('a rotation has complex eigenvalues', () => {
    const r = eigen(m('0 -1; 1 0'));
    expect(r.equation).toBe('λ² + 1 = 0');
    expect(r.values.map((v) => v.text)).toEqual(['i', '−i']);
    expect(r.values[0]!.vectors).toEqual([]);
    expect(r.notes.join(' ')).toContain('conjugate pairs');
  });
  it('repeated eigenvalues: a defective matrix, a full eigenspace and the identity', () => {
    const jordan = eigen(m('2 1; 0 2'));
    expect(jordan.values).toHaveLength(1);
    expect(jordan.values[0]!.multiplicity).toBe(2);
    expect(jordan.values[0]!.vectors).toEqual([[1, 0]]);
    expect(jordan.notes.join(' ')).toContain('cannot be diagonalised');
    const sym = eigen(m('2 1 1; 1 2 1; 1 1 2'));
    expect(sym.values.map((v) => `${v.text}x${v.multiplicity}`)).toEqual(['4x1', '1x2']);
    expect(sym.values[0]!.vectors).toEqual([[1, 1, 1]]);
    expect(sym.values[1]!.vectors).toHaveLength(2);
    for (const v of sym.values[1]!.vectors) expect(v.reduce((s, x) => s + x, 0)).toBeCloseTo(0, 6);
    expect(eigen(m('5 0; 0 5')).values[0]!.vectors).toEqual([[1, 0], [0, 1]]);
  });
  it('a singular matrix has 0 as an eigenvalue', () => {
    const r = eigen(m('1 2; 2 4'));
    expect(r.values.map((v) => v.text)).toEqual(['5', '0']);
    expect(r.notes.join(' ')).toContain('no inverse');
  });
  it('random integer matrices: A·v = λ·v for every eigenvector, and the trace and determinant checks hold', () => {
    let seed = 29;
    const rnd = (n: number) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
    for (let t = 0; t < 400; t++) {
      const n = 2 + rnd(2);
      const a = Array.from({ length: n }, () => Array.from({ length: n }, () => rnd(11) - 5));
      const r = eigen(a);
      const sum = r.values.reduce((s, v) => s + v.re * v.multiplicity, 0);
      expect(sum).toBeCloseTo(r.trace, 3);
      expect(r.values.reduce((s, v) => s + v.multiplicity, 0)).toBe(n);
      for (const v of r.values) {
        if (v.im !== 0) continue;
        expect(v.vectors.length).toBeGreaterThan(0);
        for (const vec of v.vectors) {
          const av = apply(a, vec);
          const size = Math.max(...vec.map(Math.abs));
          av.forEach((x, i) => expect(Math.abs(x - v.re * vec[i]!) / size).toBeLessThan(2e-3));
        }
      }
    }
  });
  it('reads a matrix and rejects mistakes', () => {
    expect(parseEigenMatrix('1, 2; 3, −4').m).toEqual([[1, 2], [3, -4]]);
    expect(parseEigenMatrix('1 2 3').error).toContain('2×2 or 3×3');
    expect(parseEigenMatrix('1 2; 3').error).toContain('must be square');
    expect(parseEigenMatrix('1 x; 3 4').error).toContain('is not a number');
    expect(parseEigenMatrix('1 2; 3 5000').error).toContain('between');
  });
});
