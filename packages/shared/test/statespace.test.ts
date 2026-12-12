import { describe, expect, it } from 'vitest';
import { matrixRank, parseStateSpace, solveStateSpace } from '../src/statespace';

const run = (...a: Parameters<typeof parseStateSpace>) => {
  const p = parseStateSpace(...a);
  if (!p.values) throw new Error(p.error);
  return solveStateSpace(p.values);
};

describe('State space: controllability and observability', () => {
  it('textbook second-order system in controllable canonical form', () => {
    const r = run('0 1; -2 -3', '0; 1', '1 0');
    expect(r.qc).toEqual([
      [0, 1],
      [1, -3],
    ]);
    expect(r.qo).toEqual([
      [1, 0],
      [0, 1],
    ]);
    expect(r.charPoly).toEqual([1, 3, 2]);
    expect(r.num).toEqual([0, 1]);
    expect(r.poles).toEqual([
      { re: -1, im: 0 },
      { re: -2, im: 0 },
    ]);
    expect(r.gText).toBe('G(s) = (1) ÷ (s² + 3s + 2)');
    expect(r.answer).toBe('Controllable (rank Qc = 2 of 2) and observable (rank Qo = 2 of 2); the system is stable.');
  });

  it('an uncontrollable mode shows up as a pole–zero cancellation', () => {
    const r = run('-1 0; 0 -2', '1; 0', '1 1');
    expect(r.rankC).toBe(1);
    expect(r.observable).toBe(true);
    expect(r.gText).toBe('G(s) = (s + 2) ÷ (s² + 3s + 2)');
    expect(r.cancelled).toEqual([{ re: -2, im: 0 }]);
    expect(r.steps[4]).toBe('The zero at −2 cancels the pole there: that mode is uncontrollable, so it never shows in G(s), which has lower order than A.');
  });

  it('an unobservable mode and a third-order system', () => {
    const u = run('0 1; -2 -3', '0; 1', '1 1');
    expect(u.rankO).toBe(1);
    expect(u.controllable).toBe(true);
    expect(u.cancelled).toEqual([{ re: -1, im: 0 }]);
    const r = run('0 1 0; 0 0 1; -6 -11 -6', '0; 0; 1', '1 0 0');
    expect(r.charPoly).toEqual([1, 6, 11, 6]);
    expect(r.poles.map((p) => p.re)).toEqual([-1, -2, -3]);
    expect(r.controllable && r.observable).toBe(true);
    expect(r.steps[0]).toBe('Qc = [B AB A²B] = [0 0 1; 0 1 −6; 1 −6 25], rank 3 of 3: controllable.');
  });

  it('stability: unstable and marginal cases', () => {
    expect(run('0 1; 2 -1', '0; 1', '1 0').stability).toBe('unstable');
    const m = run('0 1; -4 0', '0; 1', '1 0');
    expect(m.stability).toBe('marginal');
    expect(m.poles).toEqual([
      { re: 0, im: 2 },
      { re: 0, im: -2 },
    ]);
    expect(m.answer).toBe('Controllable (rank Qc = 2 of 2) and observable (rank Qo = 2 of 2); the system is marginally stable at best.');
  });

  it('on random systems: G(s) = C(sI − A)⁻¹B at test points, and no cancellation exactly when controllable and observable', () => {
    let seed = 21;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const ri = () => Math.floor(rnd() * 7) - 3;
    let both = 0;
    let notBoth = 0;
    for (let t = 0; t < 300; t++) {
      const n = 2 + (t % 2);
      const A = Array.from({ length: n }, () => Array.from({ length: n }, ri));
      // Make some B and C sparse so that uncontrollable and unobservable systems turn up.
      const B = Array.from({ length: n }, () => (rnd() < 0.4 ? 0 : ri()));
      const C = Array.from({ length: n }, () => (rnd() < 0.4 ? 0 : ri()));
      const r = solveStateSpace({ A, B, C });
      // Check the transfer function at s = 0.7 + 1.3j by solving (sI − A)x = B directly (complex Gauss).
      const s = { re: 0.7, im: 1.3 };
      const M = A.map((row, i) => row.map((a, j) => ({ re: (i === j ? s.re : 0) - a, im: i === j ? s.im : 0 })));
      const x = B.map((b) => ({ re: b, im: 0 }));
      const mul = (p: { re: number; im: number }, q: { re: number; im: number }) => ({ re: p.re * q.re - p.im * q.im, im: p.re * q.im + p.im * q.re });
      const div = (p: { re: number; im: number }, q: { re: number; im: number }) => {
        const d = q.re * q.re + q.im * q.im;
        return { re: (p.re * q.re + p.im * q.im) / d, im: (p.im * q.re - p.re * q.im) / d };
      };
      for (let k = 0; k < n; k++) {
        let p = k;
        for (let i = k + 1; i < n; i++) if (Math.hypot(M[i]![k]!.re, M[i]![k]!.im) > Math.hypot(M[p]![k]!.re, M[p]![k]!.im)) p = i;
        [M[k], M[p]] = [M[p]!, M[k]!];
        [x[k], x[p]] = [x[p]!, x[k]!];
        for (let i = k + 1; i < n; i++) {
          const f = div(M[i]![k]!, M[k]![k]!);
          for (let j = k; j < n; j++) {
            const v = mul(f, M[k]![j]!);
            M[i]![j] = { re: M[i]![j]!.re - v.re, im: M[i]![j]!.im - v.im };
          }
          const v = mul(f, x[k]!);
          x[i] = { re: x[i]!.re - v.re, im: x[i]!.im - v.im };
        }
      }
      for (let k = n - 1; k >= 0; k--) {
        let acc = x[k]!;
        for (let j = k + 1; j < n; j++) {
          const v = mul(M[k]![j]!, x[j]!);
          acc = { re: acc.re - v.re, im: acc.im - v.im };
        }
        x[k] = div(acc, M[k]![k]!);
      }
      const direct = x.reduce((a, xi, j) => ({ re: a.re + C[j]! * xi.re, im: a.im + C[j]! * xi.im }), { re: 0, im: 0 });
      const evalPoly = (p: number[]) => p.reduce((a, c) => ({ re: a.re * s.re - a.im * s.im + c, im: a.re * s.im + a.im * s.re }), { re: 0, im: 0 });
      const g = div(evalPoly(r.num), evalPoly(r.charPoly));
      expect(g.re).toBeCloseTo(direct.re, 6);
      expect(g.im).toBeCloseTo(direct.im, 6);
      if (r.num.every((v) => v === 0)) continue;
      const minimal = r.controllable && r.observable;
      expect(r.cancelled.length === 0).toBe(minimal);
      if (minimal) both++;
      else notBoth++;
    }
    expect(both).toBeGreaterThan(20);
    expect(notBoth).toBeGreaterThan(20);
  });

  it('matrix rank', () => {
    expect(matrixRank([[1, 2], [2, 4]])).toBe(1);
    expect(matrixRank([[0, 0], [0, 0]])).toBe(0);
    expect(matrixRank([[1, 2, 3], [4, 5, 6], [7, 8, 10]])).toBe(3);
    expect(matrixRank([[1, 2, 3], [4, 5, 6], [7, 8, 9]])).toBe(2);
  });

  it('clear mistakes', () => {
    expect(parseStateSpace('1 2 3', '1', '1').error).toBe('A must have 2 or 3 rows, separated by semicolons, such as 0 1; −2 −3.');
    expect(parseStateSpace('0 1; x 2', '0; 1', '1 0').error).toBe('"x 2" in A is not a row of numbers.');
    expect(parseStateSpace('0 1; 2', '0; 1', '1 0').error).toBe('A must be square: 2 rows of 2 numbers each.');
    expect(parseStateSpace('0 1; −2 −3', '0; 1; 2', '1 0').error).toBe('B must be a column of 2 numbers, such as 0; 1.');
    expect(parseStateSpace('0 1 0; 0 0 1; 1 2 3', '0; 0; 1', '1 0').error).toBe('C must be a row of 3 numbers, such as 1 0 0.');
    expect(parseStateSpace('0 1; -2 -3000', '0; 1', '1 0').error).toBe('Keep every entry between −1000 and 1000.');
  });
});
