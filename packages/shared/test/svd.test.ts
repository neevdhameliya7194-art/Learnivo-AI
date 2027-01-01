import { describe, expect, it } from 'vitest';
import { parseSvd, showSvd, solveSvd } from '../src/svd';

const run = (t: string) => {
  const p = parseSvd(t);
  if (!p.values) throw new Error(p.error);
  return solveSvd(p.values);
};
const dot = (a: number[], b: number[]) => a.reduce((s, v, i) => s + v * b[i]!, 0);

describe('Singular value decomposition', () => {
  it('the textbook matrix [3 0; 4 5]: σ = √45 and √5', () => {
    const r = run('3 0\n4 5');
    expect(r.gram).toEqual([[25, 20], [20, 25]]);
    expect(r.lambda[0]).toBeCloseTo(45, 10);
    expect(r.lambda[1]).toBeCloseTo(5, 10);
    expect(r.v[0][0]).toBeCloseTo(Math.SQRT1_2, 12);
    expect(r.u[0]).toEqual([expect.closeTo(1 / Math.sqrt(10), 12), expect.closeTo(3 / Math.sqrt(10), 12)]);
    expect(r.condition).toBeCloseTo(3, 10);
    expect(r.answer).toBe('σ₁ = 6.708 and σ₂ = 2.236. The rank is 2 and the condition number σ₁/σ₂ is 3.');
  });

  it('the textbook matrix [3 2 2; 2 3 −2]: σ = 5 and 3', () => {
    const r = run('3 2 2; 2 3 -2');
    expect(r.gramName).toBe('AAᵀ');
    expect(r.gram).toEqual([[17, 8], [8, 17]]);
    expect(r.sigma[0]).toBeCloseTo(5, 12);
    expect(r.sigma[1]).toBeCloseTo(3, 12);
    expect(r.v[0].map(showSvd)).toEqual(['0.7071', '0.7071', '0']);
  });

  it('U Σ Vᵀ gives A back, the vectors are orthonormal and the rank-1 matrix is the closest found', () => {
    let seed = 3;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 600; t++) {
      const [m, n] = ([[2, 2], [2, 3], [3, 2]] as const)[t % 3]!;
      const a = Array.from({ length: m }, () => Array.from({ length: n }, () => Math.floor(rnd() * 13) - 6));
      if (t % 7 === 0) a[1] = a[0]!.map((v) => 2 * v);
      if (a.flat().every((v) => v === 0)) continue;
      const r = solveSvd(a);
      const { u, v, sigma } = r;
      expect(sigma[0]).toBeGreaterThanOrEqual(sigma[1] - 1e-12);
      for (const w of [u, v]) {
        expect(dot(w[0], w[0])).toBeCloseTo(1, 9);
        expect(dot(w[1], w[1])).toBeCloseTo(1, 9);
        expect(dot(w[0], w[1])).toBeCloseTo(0, 9);
      }
      a.forEach((row, i) => row.forEach((x, j) => expect(sigma[0] * u[0][i]! * v[0][j]! + sigma[1] * u[1][i]! * v[1][j]!).toBeCloseTo(x, 9)));
      const miss = (b: number[][]) => Math.hypot(...a.flatMap((row, i) => row.map((x, j) => x - b[i]![j]!)));
      expect(miss(r.rank1)).toBeCloseTo(sigma[1], 9);
      // σ₁ is the most any unit vector is stretched, and other rank-1 matrices are no closer.
      for (let k = 0; k < 10; k++) {
        const x = Array.from({ length: n }, () => rnd() - 0.5);
        const y = Array.from({ length: m }, () => rnd() - 0.5);
        const len = Math.hypot(...x);
        expect(Math.hypot(...a.map((row) => dot(row, x) / len))).toBeLessThanOrEqual(sigma[0] + 1e-9);
        const best = dot(a.map((row) => dot(row, x)), y) / (dot(x, x) * dot(y, y));
        expect(miss(y.map((p) => x.map((q) => best * p * q)))).toBeGreaterThanOrEqual(sigma[1] - 1e-9);
      }
    }
  });

  it('rank 1, equal singular values and diagonal matrices', () => {
    const r = run('1 2\n2 4');
    expect([r.rank, r.condition, r.energy]).toEqual([1, null, 1]);
    expect(r.answer).toBe('σ₁ = 5 and σ₂ = 0. The matrix has rank 1, so it is exactly σ₁u₁v₁ᵀ.');
    expect(r.lines[5]).toBe('σ₂ = 0, so u₂ is any unit vector at right angles to u₁, such as (−0.8944, 0.4472).');
    expect(run('0 -1\n1 0').lines[3]).toContain('Both eigenvalues are equal');
    expect(run('2 0\n0 7').v[0]).toEqual([0, 1]);
    expect(run('0.1 0.2\n0.3 0.6').rank).toBe(1);
  });

  it('explains every mistake', () => {
    expect(parseSvd(' ').error).toBe('Type the matrix, one row on each line, such as 3 0 and then 4 5.');
    expect(parseSvd('1 a\n2 3').error).toBe('"a" is not a number.');
    expect(parseSvd('1 200\n2 3').error).toBe('Keep every number between −100 and 100.');
    expect(parseSvd('1 2\n3').error).toBe('Every row needs the same number of entries.');
    expect(parseSvd('1 2 3\n4 5 6\n7 8 9').error).toBe('Use a 2 × 2, 2 × 3 or 3 × 2 matrix.');
    expect(parseSvd('0 0\n0 0').error).toContain('Every entry is 0');
  });
});
