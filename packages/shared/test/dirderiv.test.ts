import { describe, expect, it } from 'vitest';
import { dirDerivPlot, parseDirDeriv, solveDirDeriv } from '../src/dirderiv';
import { extremaValue } from '../src/extrema';

const run = (...a: Parameters<typeof parseDirDeriv>) => {
  const p = parseDirDeriv(...a);
  if (!p.values) throw new Error(p.error);
  return solveDirDeriv(p.values);
};

describe('Directional derivative and gradient', () => {
  it('textbook: f = x² + y² at (1, 2) along (3, 4)', () => {
    const r = run('1, 0, 1, 0, 0, 0', '1, 2', '3, 4');
    expect(r.fText).toBe('x² + y²');
    expect([r.fx, r.fy, r.f0]).toEqual([2, 4, 5]);
    expect(r.dd).toBeCloseTo(4.4, 12);
    expect(r.mag).toBeCloseTo(Math.sqrt(20), 12);
    expect(r.kind).toBe('rises');
    expect(r.steps).toEqual([
      'f_x = 2x = 2 and f_y = 2y = 4 at (1, 2).',
      '∇f = (2, 4), |∇f| = √(4 + 16) = 4.472.',
      'Unit vector: û = (3, 4) / 5 = (0.6, 0.8).',
      'D_û f = ∇f · û = (2)(0.6) + (4)(0.8) = 4.4.',
      'Angle between ∇f and û: θ = 10.3°, and |∇f| cos θ = 4.4 again.',
      'Tangent plane at (1, 2): z = 5 + 2(x − 1) + 4(y − 2).',
    ]);
    expect(r.answer).toBe('At (1, 2), ∇f = (2, 4) and the directional derivative along (3, 4) is 4.4: f rises that way. The steepest rise is 4.472 per unit distance, along ∇f.');
  });

  it('along the level curve the derivative is 0; against the slope it is negative', () => {
    const level = run('1, 0, 1, 0, 0, 0', '3, 4', '−4, 3');
    expect(level.kind).toBe('level');
    expect(level.angle).toBeCloseTo(90, 9);
    expect(level.answer).toBe('At (3, 4), ∇f = (6, 8) and the directional derivative along (−4, 3) is 0: that way runs along the level curve, so f does not change at first. The steepest rise is 10 per unit distance, along ∇f.');
    const down = run('1, 0, −1, 0, 0, 0', '1, 2', '0, 1');
    expect(down.kind).toBe('falls');
    expect(down.dd).toBe(-4);
    expect(down.planeText).toBe('z = −3 + 2(x − 1) − 4(y − 2)');
    expect(down.answer).toBe('At (1, 2), ∇f = (2, −4) and the directional derivative along (0, 1) is −4: f falls that way. The steepest rise is 4.472 per unit distance, along ∇f.');
  });

  it('a stationary point has no slope in any direction', () => {
    const r = run('1, 0, 1, −4, −6, 13', '2, 3', '1, 1');
    expect(r.kind).toBe('stationary');
    expect(r.angle).toBeUndefined();
    expect(r.steepest).toBeUndefined();
    expect(r.planeText).toBe('z = 0');
    expect(r.answer).toBe('At (2, 3), ∇f = (0, 0): a stationary point, so the directional derivative is 0 in every direction.');
  });

  it('agrees with a central difference along the direction on random inputs, and never beats |∇f|', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const n = (k: number) => Math.round((rnd() * 2 - 1) * k * 10) / 10;
    for (let t = 0; t < 300; t++) {
      const coef = [n(5), n(5), n(5), n(9), n(9), n(9)] as [number, number, number, number, number, number];
      if (coef.slice(0, 5).every((v) => v === 0)) continue;
      const point: [number, number] = [n(6), n(6)];
      let dir: [number, number] = [n(7), n(7)];
      if (dir[0] === 0 && dir[1] === 0) dir = [1, 0];
      const r = solveDirDeriv({ coef, point, dir });
      const h = 1e-4;
      const f = (s: number) => extremaValue(coef, point[0] + s * r.unit[0], point[1] + s * r.unit[1]);
      // A central difference is exact for a quadratic, up to rounding.
      expect(r.dd).toBeCloseTo((f(h) - f(-h)) / (2 * h), 5);
      expect(Math.hypot(...r.unit)).toBeCloseTo(1, 12);
      expect(Math.abs(r.dd)).toBeLessThanOrEqual(r.mag + 1e-9);
      if (r.steepest && r.along) {
        // Along ∇f the rate is |∇f|; along the level curve it is 0.
        expect(r.fx * r.steepest[0] + r.fy * r.steepest[1]).toBeCloseTo(r.mag, 9);
        expect(r.fx * r.along[0] + r.fy * r.along[1]).toBeCloseTo(0, 9);
        expect(r.mag * Math.cos((r.angle! * Math.PI) / 180)).toBeCloseTo(r.dd, 6);
      }
      // The tangent plane touches the surface: values agree to first order.
      const e = 1e-3;
      expect(extremaValue(coef, point[0] + e, point[1] - e)).toBeCloseTo(r.f0 + r.fx * e - r.fy * e, 3);
    }
  });

  it('the plot is centred on the point and its level curve passes through it', () => {
    const r = run('1, 0, 1, 0, 0, 0', '1, 2', '3, 4');
    const pl = dirDerivPlot(r);
    expect([pl.x0, pl.x1, pl.y0, pl.y1]).toEqual([-1, 3, 0, 4]);
    expect(pl.shade).toHaveLength(24 * 24);
    expect(Math.min(...pl.shade)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...pl.shade)).toBeLessThanOrEqual(1);
    expect(pl.through.length).toBeGreaterThan(10);
    // Every piece of that curve lies on x² + y² = 5, to grid accuracy.
    for (const s of pl.through) expect(Math.abs(s.x1 * s.x1 + s.y1 * s.y1 - 5)).toBeLessThan(0.05);
    const nearest = Math.min(...pl.through.map((s) => Math.hypot(s.x1 - 1, s.y1 - 2)));
    expect(nearest).toBeLessThan(0.2);
  });

  it('clear mistakes', () => {
    expect(parseDirDeriv('1, 0, x, 0, 0, 0', '1, 2', '3, 4').error).toBe('"x" is not a number.');
    expect(parseDirDeriv('1, 0, 1', '1, 2', '3, 4').error).toBe('Type six numbers a, b, c, d, e, g for f = ax² + bxy + cy² + dx + ey + g.');
    expect(parseDirDeriv('1, 0, 1, 0, 0, 0', '1', '3, 4').error).toBe('Type the point as two numbers x, y.');
    expect(parseDirDeriv('1, 0, 1, 0, 0, 0', '1, 2', '3').error).toBe('Type the direction as two numbers, such as 3, 4.');
    expect(parseDirDeriv('1, 0, 1, 0, 0, 0', '1, 200', '3, 4').error).toBe('Keep every number between −100 and 100.');
    expect(parseDirDeriv('0, 0, 0, 0, 0, 7', '1, 2', '3, 4').error).toBe('With a to e all 0, f is a constant and its gradient is 0 everywhere. Give at least one of a to e.');
    expect(parseDirDeriv('1, 0, 1, 0, 0, 0', '1, 2', '0, 0').error).toBe('The direction cannot be (0, 0): that points nowhere.');
  });
});
