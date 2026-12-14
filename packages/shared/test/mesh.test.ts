import { describe, expect, it } from 'vitest';
import { meshDet, parseMesh, solveMesh } from '../src/mesh';

const run = (v: string, own: string, shared: string) => {
  const r = parseMesh(v, own, shared);
  if (!r.values) throw new Error(r.error);
  return solveMesh(r.values);
};

/** Independent check: Gaussian elimination with partial pivoting. */
function gauss(a: number[][], b: number[]): number[] {
  const n = b.length;
  const m = a.map((row, i) => [...row, b[i]!]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(m[r]![c]!) > Math.abs(m[p]![c]!)) p = r;
    [m[c], m[p]] = [m[p]!, m[c]!];
    for (let r = c + 1; r < n; r++) {
      const f = m[r]![c]! / m[c]![c]!;
      for (let k = c; k <= n; k++) m[r]![k]! -= f * m[c]![k]!;
    }
  }
  const x = new Array<number>(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let s = m[r]![n]!;
    for (let k = r + 1; k < n; k++) s -= m[r]![k]! * x[k]!;
    x[r] = s / m[r]![r]!;
  }
  return x;
}

describe('Mesh analysis', () => {
  it('two meshes: 10 V, own 4 Ω and 2 Ω, shared 2 Ω', () => {
    const r = run('10, 0', '4, 2', '2');
    expect(r.matrix).toEqual([
      [6, -2],
      [-2, 4],
    ]);
    expect(r.det).toBe(20);
    expect(r.dets).toEqual([40, 20]);
    expect(r.currents).toEqual([2, 1]);
    expect(r.equations).toEqual(['Mesh 1: 6·I1 − 2·I2 = 10', 'Mesh 2: −2·I1 + 4·I2 = 0']);
    expect(r.branches.map((b) => b.current)).toEqual([2, 1, 1]);
    expect(r.totalSource).toBe(20);
    expect(r.totalLoss).toBe(20);
    expect(r.answer).toBe('I1 = 2 A, I2 = 1 A clockwise. Δ = 20; the sources deliver 20 W.');
  });

  it('three meshes with an opposing source', () => {
    const r = run('15, 10, -5', '5, 10, 5', '5, 5');
    expect(r.matrix).toEqual([
      [10, -5, 0],
      [-5, 20, -5],
      [0, -5, 10],
    ]);
    expect(r.det).toBe(1500);
    expect(r.currents[0]).toBeCloseTo(2, 12);
    expect(r.currents[1]).toBeCloseTo(1, 12);
    expect(r.currents[2]).toBeCloseTo(0, 12);
    expect(r.branches[3]!.current).toBeCloseTo(1, 12);
    expect(r.branches[4]!.current).toBeCloseTo(1, 12);
    expect(r.sourcePower[2]).toBeCloseTo(0, 12);
    expect(r.answer).toBe('I1 = 2 A, I2 = 1 A, I3 = 0 A clockwise. Δ = 1500; the sources deliver 40 W.');
  });

  it('determinant matches known values', () => {
    expect(meshDet([[3]])).toBe(3);
    expect(meshDet([[2, -1, 0], [-1, 2, -1], [0, -1, 2]])).toBe(4);
    expect(meshDet([[2, -1, 0, 0], [-1, 2, -1, 0], [0, -1, 2, -1], [0, 0, -1, 2]])).toBe(5);
  });

  it('agrees with Gaussian elimination and balances power on random ladders', () => {
    let seed = 11;
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    for (let t = 0; t < 300; t++) {
      const n = 2 + Math.floor(rnd() * 3);
      const v = Array.from({ length: n }, () => Math.round(rnd() * 60 - 30));
      const own: number[] = Array.from({ length: n }, () => Math.round(rnd() * 20));
      if (!own.some((x) => x > 0)) own[0] = 1;
      const shared = Array.from({ length: n - 1 }, () => 1 + Math.round(rnd() * 15));
      const r = solveMesh({ v, own, shared });
      const g = gauss(r.matrix, v);
      g.forEach((x, k) => expect(r.currents[k]).toBeCloseTo(x, 9));
      expect(r.det).toBeGreaterThan(0);
      expect(r.totalSource).toBeCloseTo(r.totalLoss, 8);
      // KVL holds round every mesh.
      r.matrix.forEach((row, i) => expect(row.reduce((s, a, j) => s + a * r.currents[j]!, 0)).toBeCloseTo(v[i]!, 9));
    }
  });

  it('accepts the − sign and spaces', () => {
    expect(parseMesh('10 −5', '1 2', '3').values).toEqual({ v: [10, -5], own: [1, 2], shared: [3] });
  });

  it('rejects bad input with friendly messages', () => {
    expect(parseMesh('', '1, 2', '3').error).toBe('Enter the source voltages as numbers separated by commas, such as 10, 0, −5.');
    expect(parseMesh('1, x', '1, 2', '3').error).toBe('Enter the source voltages as numbers separated by commas, such as 10, 0, −5.');
    expect(parseMesh('1', '1', '').error).toBe('Use 2 to 4 meshes: give 2 to 4 source voltages, one for each mesh.');
    expect(parseMesh('1,2,3,4,5', '1,1,1,1,1', '1,1,1,1').error).toBe('Use 2 to 4 meshes: give 2 to 4 source voltages, one for each mesh.');
    expect(parseMesh('1, 2', '', '3').error).toBe('Enter the own resistances as numbers separated by commas, such as 4, 2.');
    expect(parseMesh('1, 2', '1', '3').error).toBe('Give one own resistance for each of the 2 meshes.');
    expect(parseMesh('1, 2', '1, 2', 'a').error).toBe('Enter the shared resistances as numbers separated by commas, such as 2.');
    expect(parseMesh('1, 2', '1, 2', '3, 4').error).toBe('Give 1 shared resistance, one between each pair of neighbouring meshes.');
    expect(parseMesh('1, 2, 3', '1, 2, 3', '3').error).toBe('Give 2 shared resistances, one between each pair of neighbouring meshes.');
    expect(parseMesh('1001, 2', '1, 2', '3').error).toBe('Source voltages must be between −1000 V and 1000 V.');
    expect(parseMesh('1, 2', '-1, 2', '3').error).toBe('Own resistances must be between 0 and 1,000,000 Ω.');
    expect(parseMesh('1, 2', '1, 2', '0').error).toBe('Shared resistances must be above 0 and at most 1,000,000 Ω.');
    expect(parseMesh('1, 2', '0, 0', '3').error).toBe('At least one own resistance must be above 0, or the outer loop is a short circuit.');
  });
});
