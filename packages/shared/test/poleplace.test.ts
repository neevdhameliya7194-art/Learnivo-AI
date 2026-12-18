import { describe, expect, it } from 'vitest';
import { POLEPLACE_EXAMPLES, parsePolePlace, polePlaceCharPoly, solvePolePlace } from '../src/poleplace';

const run = (A: string, B: string, poles: string) => {
  const p = parsePolePlace(A, B, poles);
  if (!p.values) throw new Error(p.error);
  return solvePolePlace(p.values);
};
const ex = (i: number) => {
  const e = POLEPLACE_EXAMPLES[i]!;
  return run(e.A, e.B, e.poles);
};

const rng = (seed: number) => () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};

describe('Pole placement by Ackermann’s formula', () => {
  it('double integrator to −2 ± 2j: K = [8 4]', () => {
    const r = ex(0);
    expect(r.K).toEqual([8, 4]);
    expect(r.desiredPoly).toEqual([1, 4, 8]);
    expect(r.answer).toBe('K = [8 4] places the closed-loop poles at −2 + 2j and −2 − 2j: det(sI − (A − BK)) = s² + 4s + 8.');
  });

  it('companion form: K = α − a, here [25 − 2, 10 − 3] = [23 7]', () => {
    const r = ex(1);
    expect(r.K).toEqual([23, 7]);
    expect(r.openPoly).toEqual([1, 3, 2]);
    expect(r.steps[4]).toBe('φ(A) = A² + α1·A + α2·I with α = 10, 25: [23 7; −14 2].');
  });

  it('Ogata’s third-order example: K = [199 55 8]', () => {
    const r = ex(2);
    expect(r.K).toEqual([199, 55, 8]);
    expect(r.desiredPoly).toEqual([1, 14, 60, 200]);
    expect(r.closedPoly).toEqual([1, 14, 60, 200]);
    expect(r.steps[3]).toBe('Co⁻¹ = [5 6 1; 6 1 0; 1 0 0]; its last row is [1 0 0].');
  });

  it('a matrix not in companion form still gets the right gains', () => {
    const r = ex(3);
    expect(r.K).toEqual([8, 12]);
    expect(r.acl).toEqual([
      [-7, -10],
      [3, 4],
    ]);
  });

  it('an uncontrollable pair has no K', () => {
    const r = ex(4);
    expect(r.controllable).toBe(false);
    expect(r.rank).toBe(1);
    expect(r.K).toBeNull();
    expect(r.answer).toBe('Not controllable (rank Co = 1 of 2): no state feedback can place both poles, because an uncontrollable mode keeps its open-loop pole.');
  });

  it('random controllable systems: A − BK always has the wanted characteristic polynomial', () => {
    const r = rng(3);
    let tried = 0;
    for (let t = 0; t < 300; t++) {
      const n = t % 2 ? 2 : 3;
      const A = Array.from({ length: n }, () => Array.from({ length: n }, () => Math.round(r() * 10 - 5)));
      const B = Array.from({ length: n }, () => Math.round(r() * 4 - 2));
      const reals = Array.from({ length: n }, () => -Math.round(r() * 8 + 1));
      const p = parsePolePlace(A.map((x) => x.join(' ')).join('; '), B.join('; '), reals.join(', '));
      expect(p.error).toBeUndefined();
      const res = solvePolePlace(p.values!);
      if (!res.controllable) continue;
      tried++;
      res.closedPoly!.forEach((c, i) => expect(c).toBeCloseTo(res.desiredPoly[i]!, 4));
    }
    expect(tried).toBeGreaterThan(150);
  });

  it('for order 2, Ackermann agrees with matching coefficients of det(sI − A + BK)', () => {
    const r = rng(9);
    for (let t = 0; t < 200; t++) {
      const A = [0, 1].map(() => [0, 1].map(() => Math.round(r() * 10 - 5)));
      const B = [Math.round(r() * 4 - 2), Math.round(r() * 4 - 2)];
      const res = run(A.map((x) => x.join(' ')).join('; '), B.join('; '), '−2, −3');
      if (!res.controllable) continue;
      // det(sI − A + BK) = s² + c1 s + c0 is affine in K: find c for K = 0, e1 and e2, then solve.
      const coeffs = (k: number[]) => polePlaceCharPoly(A.map((row, i) => row.map((v, j) => v - B[i]! * k[j]!)));
      const c0 = coeffs([0, 0]);
      const c1 = coeffs([1, 0]);
      const c2 = coeffs([0, 1]);
      const M = [
        [c1[1]! - c0[1]!, c2[1]! - c0[1]!],
        [c1[2]! - c0[2]!, c2[2]! - c0[2]!],
      ];
      const rhs = [5 - c0[1]!, 6 - c0[2]!];
      const det = M[0]![0]! * M[1]![1]! - M[0]![1]! * M[1]![0]!;
      const k1 = (rhs[0]! * M[1]![1]! - M[0]![1]! * rhs[1]!) / det;
      const k2 = (M[0]![0]! * rhs[1]! - rhs[0]! * M[1]![0]!) / det;
      expect(res.K![0]).toBeCloseTo(k1, 6);
      expect(res.K![1]).toBeCloseTo(k2, 6);
    }
  });

  it('reads poles in several forms', () => {
    const forms = ['−2 ± 4j, −10', '-2+4j, -2-4j, -10', '−2 + j4, −2 − j4, −10', '-10; -2-4j; -2+4j'];
    for (const f of forms) expect(run('0 1 0; 0 0 1; −1 −5 −6', '0; 0; 1', f).K).toEqual([199, 55, 8]);
    expect(run('0 1; 0 0', '0; 1', '2j, −2j').K).toEqual([4, 0]);
    expect(run('0 1; 0 0', '0; 1', 'j, -j').K).toEqual([1, 0]);
  });

  it('rejects bad input with friendly messages', () => {
    expect(parsePolePlace('1', '1', '−1').error).toBe('A must have 2 or 3 rows, separated by semicolons, such as 0 1; −2 −3.');
    expect(parsePolePlace('0 x; 1 2', '0; 1', '−1, −2').error).toBe('"0 x" in A is not a row of numbers.');
    expect(parsePolePlace('0 1; 1', '0; 1', '−1, −2').error).toBe('A must be square: 2 rows of 2 numbers each.');
    expect(parsePolePlace('0 1; 0 0', '0; 1; 2', '−1, −2').error).toBe('B must be a column of 2 numbers, such as 0; 1.');
    expect(parsePolePlace('0 1 0; 0 0 1; 1 1 1', '1', '−1, −2, −3').error).toBe('B must be a column of 3 numbers, such as 0; 0; 1.');
    expect(parsePolePlace('0 1; 0 2000', '0; 1', '−1, −2').error).toBe('Keep every entry of A and B between −1000 and 1000.');
    expect(parsePolePlace('0 1; 0 0', '0; 1', '−1, abc').error).toBe('"abc" is not a pole: write a real number such as −3 or a complex one such as −2 + 4j.');
    expect(parsePolePlace('0 1; 0 0', '0; 1', '−1').error).toBe('Give exactly 2 desired poles, one for each state (you gave 1).');
    expect(parsePolePlace('0 1; 0 0', '0; 1', '−2 + 4j, −2 − 3j').error).toBe('Complex poles must come in conjugate pairs, such as −2 + 4j, −2 − 4j (or −2 ± 4j).');
    expect(parsePolePlace('0 1; 0 0', '0; 1', '−200, −1').error).toBe('Keep every pole within 100 of the origin.');
  });
});
