import { describe, expect, it } from 'vitest';
import { ORTHO_EXAMPLES, orthoTrace, parseOrtho, solveOrtho, type OrthoInput } from '../src/orthotraj';

const run = (t: { kind: OrthoInput['kind']; p: string; x: string; y: string }) => {
  const p = parseOrtho(t);
  if (!p.values) throw new Error(p.error);
  return solveOrtho(p.values);
};
/** Constants of the family and of the crossing curves at any point. */
const cOf = (k: OrthoInput['kind'], p: number, x: number, y: number) => (k === 'power' ? y / x ** p : k === 'exp' ? y / Math.exp(p * x) : (x * x + y * y) / x);
const kOf = (k: OrthoInput['kind'], p: number, x: number, y: number) => (k === 'power' ? x * x + p * y * y : k === 'exp' ? y * y + (2 * x) / p : (x * x + y * y) / y);

describe('orthogonal trajectories', () => {
  it('textbook pairs', () => {
    expect(ORTHO_EXAMPLES.map((e) => run(e)).map((r) => [r.family, r.other])).toEqual([
      ['y = c·x²', 'x² + 2y² = k'],
      ['y = c·x', 'x² + y² = k'],
      ['y = c·x⁻¹', 'x² − y² = k'],
      ['y = c·e^(0.5x)', 'y² = k − 4x'],
      ['x² + y² = c·x', 'x² + y² = k·y'],
    ]);
    expect(run(ORTHO_EXAMPLES[0]!).answer).toBe('At (1, 2), y = 2x² meets x² + 2y² = 9 at a right angle. Slopes 4 and −0.25, product −1.');
  });

  it('gradients of both curves are at right angles, by small differences', () => {
    const h = 1e-5;
    for (const kind of ['power', 'exp', 'circle'] as const)
      for (const p of [-3, -1, -0.5, 0.5, 1, 2, 3])
        for (const [x, y] of [[1, 2], [2.5, -1], [0.7, 0.6], [3, 4]] as const) {
          const grad = (f: typeof cOf) => [(f(kind, p, x + h, y) - f(kind, p, x - h, y)) / (2 * h), (f(kind, p, x, y + h) - f(kind, p, x, y - h)) / (2 * h)] as const;
          const [a, b] = [grad(cOf), grad(kOf)];
          expect((a[0] * b[0] + a[1] * b[1]) / Math.hypot(...a) / Math.hypot(...b)).toBeCloseTo(0, 6);
          const r = solveOrtho({ kind, p, x, y });
          expect(r.c).toBeCloseTo(cOf(kind, p, x, y), 9);
          expect(r.k).toBeCloseTo(kOf(kind, p, x, y), 9);
          if (r.m1 !== null && r.m2 !== null) expect(r.m1 * r.m2).toBeCloseTo(-1, 9);
          if (r.m1 !== null) expect(r.m1).toBeCloseTo(-a[0] / a[1], 4);
        }
  });

  it('the drawn curves keep their constant', () => {
    for (const e of ORTHO_EXAMPLES) {
      const { input, c, k } = run(e);
      const fam = orthoTrace(input, [input.x, input.y], false, 6);
      const cross = orthoTrace(input, [input.x, input.y], true, 6);
      expect(fam.length).toBeGreaterThan(20);
      expect(cross.length).toBeGreaterThan(20);
      for (const [x, y] of fam) if (Math.abs(x) > 0.3) expect(cOf(input.kind, input.p, x, y)).toBeCloseTo(c, 2);
      for (const [x, y] of cross) if (Math.abs(y) > 0.3) expect(kOf(input.kind, input.p, x, y)).toBeCloseTo(k, 2);
    }
  });

  it('level and upright tangents', () => {
    const r = run({ kind: 'circle', p: '1', x: '2', y: '2' });
    expect([r.m1, r.m2]).toEqual([0, null]);
    expect(r.answer).toContain('One tangent is level and the other is vertical.');
  });

  it('clear mistakes', () => {
    const bad = (kind: OrthoInput['kind'], p: string, x: string, y: string) => parseOrtho({ kind, p, x, y }).error;
    expect(bad('power', '0', '1', '1')).toBe('The power n is from 0.25 to 5, or from −5 to −0.25.');
    expect(bad('exp', '4', '1', '1')).toBe('The rate a is from 0.1 to 3, or from −3 to −0.1.');
    expect(bad('power', '2', '6', '1')).toBe('The point has x and y from −5 to 5.');
    expect(bad('power', '2', '1', '0')).toBe('Choose a point with y different from 0.');
    expect(bad('circle', '', '0', '1')).toBe('Choose a point with x different from 0.');
    expect(bad('power', '0.5', '-1', '1')).toBe('With a fractional power, x must be positive.');
    expect(bad('exp', '1', '0', '1')).toBeUndefined();
  });
});
