import { describe, expect, it } from 'vitest';
import { parseSpline, solveSpline, splineAt, splinePieceText, splinePolynomial, type SplineEnds, type SplineInput } from '../src/spline';

const form = { points: '0 0\n1 1\n2 0', ends: 'natural' as SplineEnds, left: '0', right: '0', at: '0.5' };
const run = (f: Partial<typeof form>) => {
  const p = parseSpline({ ...form, ...f });
  if (!p.values) throw new Error(p.error);
  return solveSpline(p.values);
};

describe('Cubic spline', () => {
  it('three points worked by hand', () => {
    // 4M₁ = 6(−1 − 1) = −12, so M₁ = −3; S = 1.5t − 0.5t³ on the first piece.
    const r = run({});
    expect(r.m[0]).toBeCloseTo(0, 12);
    expect(r.m[1]).toBeCloseTo(-3, 12);
    expect(r.m[2]).toBeCloseTo(0, 12);
    expect(r.equations.map((e) => e.text)).toEqual(['M₀ = 0', 'M₀ + 4M₁ + M₂ = −12', 'M₂ = 0']);
    expect(r.pieces.map(splinePieceText)).toEqual(['1.5t − 0.5t³', '1 − 1.5t² + 0.5t³']);
    expect(r.answer).toBe('S(0.5) = 0.6875 on the natural cubic spline.');
    expect(r.polynomial).toBeCloseTo(0.75, 12);
  });

  it('a textbook natural spline: (1, 1), (2, 5), (3, 11), (4, 8)', () => {
    // 4M₁ + M₂ = 12 and M₁ + 4M₂ = −54, so M₁ = 6.8 and M₂ = −15.2.
    const r = run({ points: '1 1\n2 5\n3 11\n4 8', at: '1.5' });
    expect(r.m[1]).toBeCloseTo(6.8, 10);
    expect(r.m[2]).toBeCloseTo(-15.2, 10);
    expect(r.value).toBeCloseTo(2.575, 10);
  });

  it('a clamped spline reproduces any cubic exactly', () => {
    const g = (x: number) => 2 - 3 * x + 0.5 * x ** 2 + 0.25 * x ** 3;
    const dg = (x: number) => -3 + x + 0.75 * x ** 2;
    const xs = [-2, -0.5, 1, 1.75, 4];
    const input: SplineInput = { points: xs.map((x) => ({ x, y: g(x) })), ends: 'clamped', slopes: [dg(-2), dg(4)], at: 3 };
    const r = solveSpline(input);
    for (let x = -2; x <= 4; x += 0.1) {
      expect(splineAt(r.pieces, x).value).toBeCloseTo(g(x), 9);
      expect(splineAt(r.pieces, x).slope).toBeCloseTo(dg(x), 9);
    }
  });

  it('random points: passes through them, joins smoothly, meets the end conditions and bends least', () => {
    let seed = 11;
    const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    for (let k = 0; k < 120; k++) {
      const n = 3 + Math.floor(rnd() * 6);
      let x = -5;
      const points = Array.from({ length: n }, () => ({ x: (x += 0.3 + 2 * rnd()), y: 10 * rnd() - 5 }));
      const ends: SplineEnds = rnd() < 0.5 ? 'natural' : 'clamped';
      const slopes: [number, number] = [4 * rnd() - 2, 4 * rnd() - 2];
      const r = solveSpline({ points, ends, slopes, at: points[0]!.x });
      const end = (i: number, side: 0 | 1) => {
        const p = r.pieces[i]!;
        const t = side ? p.x1 - p.x0 : 0;
        return [p.a + p.b * t + p.c * t ** 2 + p.d * t ** 3, p.b + 2 * p.c * t + 3 * p.d * t ** 2, 2 * p.c + 6 * p.d * t] as const;
      };
      r.pieces.forEach((_, i) => {
        expect(end(i, 0)[0]).toBeCloseTo(points[i]!.y, 8);
        expect(end(i, 1)[0]).toBeCloseTo(points[i + 1]!.y, 8);
        if (i) for (const d of [1, 2] as const) expect(end(i, 0)[d]).toBeCloseTo(end(i - 1, 1)[d], 7);
      });
      const last = r.pieces.length - 1;
      if (ends === 'natural') {
        expect(end(0, 0)[2]).toBeCloseTo(0, 8);
        expect(end(last, 1)[2]).toBeCloseTo(0, 8);
        // Least bending: ∫S″² is no more than for the polynomial through the same points.
        const bend = (f: (q: number) => number) => {
          const a = points[0]!.x;
          const b = points[n - 1]!.x;
          const w = (b - a) / 2000;
          let sum = 0;
          for (let i = 0; i < 2000; i++) sum += f(a + (i + 0.5) * w) ** 2 * w;
          return sum;
        };
        const e = 1e-3;
        const poly = (q: number) => (splinePolynomial(points, q + e) - 2 * splinePolynomial(points, q) + splinePolynomial(points, q - e)) / e ** 2;
        expect(bend((q) => splineAt(r.pieces, q).second)).toBeLessThanOrEqual(bend(poly) * 1.001);
      } else {
        expect(end(0, 0)[1]).toBeCloseTo(slopes[0], 8);
        expect(end(last, 1)[1]).toBeCloseTo(slopes[1], 8);
      }
    }
  });

  it('points on a line give the line, and a flat zero piece reads 0', () => {
    const r = run({ points: '0 1\n1 3\n4 9', at: '4' });
    expect(r.pieces.map(splinePieceText)).toEqual(['1 + 2t', '3 + 2t']);
    expect(r.value).toBeCloseTo(9, 12);
    expect(run({ points: '0 0\n1 0\n2 0' }).pieces.map(splinePieceText)).toEqual(['0', '0']);
  });

  it('explains every mistake', () => {
    const err = (f: Partial<typeof form>) => parseSpline({ ...form, ...f }).error;
    expect(err({ points: '0 0\n1 1' })).toBe('Type 3 to 8 points, one "x y" pair on each line.');
    expect(err({ points: '0 0\n1\n2 0' })).toBe('Line 2 must be two numbers, x then y.');
    expect(err({ points: '0 0\n1 a\n2 0' })).toBe('Line 2 must be two numbers, x then y.');
    expect(err({ points: '0 0\n2 1\n2 0' })).toBe('The x values must increase: line 3 does not come after line 2.');
    expect(err({ ends: 'clamped', left: '' })).toBe('Clamped ends need a slope at each end.');
    expect(err({ at: '2.1' })).toBe('The x to read must lie from 0 to 2: a spline is not meant for going outside the points.');
    expect(err({ at: '' })).toContain('The x to read');
    expect(parseSpline({ ...form, points: '−1, 0\n0, 1\n2, −3' }).error).toBeUndefined();
  });
});
