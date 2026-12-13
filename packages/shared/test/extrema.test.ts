import { describe, expect, it } from 'vitest';
import { extremaPlot, extremaValue, parseExtrema, solveExtrema, type ExtremaInput } from '../src/extrema';

const run = (...a: Parameters<typeof parseExtrema>) => {
  const p = parseExtrema(...a);
  if (!p.values) throw new Error(p.error);
  return solveExtrema(p.values);
};

describe('Maxima and minima of f(x, y)', () => {
  it('textbook minimum, and the minimum on a line by a Lagrange multiplier', () => {
    const r = run('1, 0, 1, −4, −6, 13', '1, 1, 1');
    expect(r.fText).toBe('x² + y² − 4x − 6y + 13');
    expect(r.fxText).toBe('2x − 4');
    expect(r.fyText).toBe('2y − 6');
    expect([r.r, r.s, r.t, r.disc]).toEqual([2, 0, 2, 4]);
    expect(r.kind).toBe('min');
    expect(r.point).toMatchObject({ x: 2, y: 3, f: 0 });
    expect(r.constrained).toMatchObject({ text: 'x + y = 1', kind: 'min', lambda: -4, bordered: -4 });
    expect(r.constrained!.point!.x).toBeCloseTo(0, 12);
    expect(r.constrained!.point!.y).toBeCloseTo(1, 12);
    expect(r.answer).toBe('Minimum f = 0 at (2, 3): rt − s² = 4 > 0 and r = 2 > 0. On x + y = 1, minimum f = 8 at (0, 1) with λ = −4.');
  });

  it('maximum and saddle', () => {
    expect(run('-1, 1, -1, 3, 0, 0', '').answer).toBe('Maximum f = 3 at (2, 1): rt − s² = 3 > 0 and r = −2 < 0.');
    expect(run('1, 3, 1, -5, -5, 0', '').answer).toBe('Saddle point at (1, 1) with f = −5: rt − s² = −5 < 0, so it is neither a maximum nor a minimum.');
  });

  it('maximise xy with x + y = 10: saddle at the origin, maximum 25 at (5, 5)', () => {
    const r = run('0 1 0 0 0 0', '1 1 10');
    expect(r.kind).toBe('saddle');
    expect(r.constrained).toMatchObject({ kind: 'max', point: { x: 5, y: 5, f: 25 }, lambda: 5, bordered: 2 });
  });

  it('degenerate cases: a line of stationary points, none at all, and constraints with no extremum', () => {
    expect(run('1, 2, 1, 0, 0, 0', '').kind).toBe('line');
    expect(run('1, 2, 1, 1, 0, 0', '').kind).toBe('none');
    expect(run('1, 2, 1, 1, 0, 0', '').answer).toBe('No stationary point: rt − s² = 0 and f_x = 0, f_y = 0 never hold together, so f has no maximum or minimum.');
    const flat = run('1, 0, 0, 0, 0, 0', '1, 0, 3');
    expect(flat.constrained).toMatchObject({ kind: 'constant', bordered: 0 });
    expect(flat.answer).toContain('On x = 3, f has the same value 9 everywhere.');
    const slope = run('1, 0, 0, 0, 1, 0', '1, 0, 3');
    expect(slope.constrained!.kind).toBe('none');
    expect(slope.answer).toContain('On x = 3, f keeps rising one way and falling the other');
  });

  it('agrees with a brute-force search on random functions', () => {
    let seed = 11;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const ri = (lo: number, hi: number) => lo + Math.floor(rnd() * (hi - lo + 1));
    let checked = 0;
    for (let k = 0; k < 200; k++) {
      const coef = [ri(-4, 4), ri(-4, 4), ri(-4, 4), ri(-9, 9), ri(-9, 9), ri(-9, 9)] as ExtremaInput['coef'];
      if (!coef[0] && !coef[1] && !coef[2]) continue;
      const line = [ri(-3, 3), ri(-3, 3), ri(-6, 6)] as [number, number, number];
      if (!line[0] && !line[1]) line[0] = 1;
      const res = solveExtrema({ coef, line });
      if (res.point) {
        const { x, y, f } = res.point;
        // The gradient vanishes there.
        expect(Math.abs(res.r * x + res.s * y + coef[3])).toBeLessThan(1e-9);
        expect(Math.abs(res.s * x + res.t * y + coef[4])).toBeLessThan(1e-9);
        // Neighbours on a small ring are all higher (min), all lower (max) or both (saddle).
        const ring = Array.from({ length: 36 }, (_, i) => extremaValue(coef, x + 0.01 * Math.cos(i / 5.73), y + 0.01 * Math.sin(i / 5.73)) - f);
        if (res.kind === 'min') expect(Math.min(...ring)).toBeGreaterThan(0);
        if (res.kind === 'max') expect(Math.max(...ring)).toBeLessThan(0);
        if (res.kind === 'saddle') expect(Math.min(...ring) < 0 && Math.max(...ring) > 0).toBe(true);
        checked++;
      }
      const c = res.constrained!;
      if (c.point) {
        // Brute force along the line: no sampled point beats the reported optimum.
        const [p, q] = line;
        const vals = Array.from({ length: 401 }, (_, i) => {
          const u = (i - 200) / 20;
          return extremaValue(coef, c.point!.x - q * u, c.point!.y + p * u);
        });
        if (c.kind === 'min') expect(Math.min(...vals)).toBeGreaterThanOrEqual(c.point.f - 1e-9);
        if (c.kind === 'max') expect(Math.max(...vals)).toBeLessThanOrEqual(c.point.f + 1e-9);
        expect(Math.abs(p * c.point.x + q * c.point.y - line[2])).toBeLessThan(1e-9);
        // ∇f = λ∇g
        expect(Math.abs(res.r * c.point.x + res.s * c.point.y + coef[3] - c.lambda! * p)).toBeLessThan(1e-8);
        expect(Math.abs(res.s * c.point.x + res.t * c.point.y + coef[4] - c.lambda! * q)).toBeLessThan(1e-8);
        // Bordered Hessian: negative for a minimum, positive for a maximum.
        expect(Math.sign(c.bordered)).toBe(c.kind === 'min' ? -1 : 1);
      }
    }
    expect(checked).toBeGreaterThan(100);
  });

  it('plot keeps the points in view and draws contours', () => {
    const r = run('0 1 0 0 0 0', '1 1 10');
    const pl = extremaPlot(r);
    expect([pl.x0, pl.x1, pl.y0, pl.y1]).toEqual([-2.5, 7.5, -2.5, 7.5]);
    expect(pl.shade).toHaveLength(24 * 24);
    expect(Math.min(...pl.shade)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...pl.shade)).toBeLessThanOrEqual(1);
    expect(pl.segments.length).toBeGreaterThan(50);
    expect(pl.line).toEqual({ x1: 2.5, y1: 7.5, x2: 7.5, y2: 2.5 });
    const far = extremaPlot(run('1, 0, 0, 0, 0, 0', '1, 0, 3'));
    expect(far.x0 <= 3 && far.x1 >= 3).toBe(true);
    expect(far.line).toBeDefined();
  });

  it('clear mistakes', () => {
    expect(parseExtrema('1, 2, 3', '').error).toBe('Type six numbers a, b, c, d, e, g for f = ax² + bxy + cy² + dx + ey + g.');
    expect(parseExtrema('1, 0, 1, x, 0, 0', '').error).toBe('"x" is not a number.');
    expect(parseExtrema('1, 0, 1, 0, 0, 0', '1, 2').error).toBe('Leave the constraint empty, or type three numbers p, q, r for px + qy = r.');
    expect(parseExtrema('1, 0, 1, 0, 0, 0', '1, k, 2').error).toBe('"k" is not a number.');
    expect(parseExtrema('1, 0, 1, 0, 0, 5000', '').error).toBe('Keep every number between −1000 and 1000.');
    expect(parseExtrema('0, 0, 0, 1, 1, 0', '').error).toBe('With a = b = c = 0, f is a flat plane with no maximum or minimum. Give at least one of a, b, c.');
    expect(parseExtrema('1, 0, 1, 0, 0, 0', '0, 0, 4').error).toBe('In px + qy = r, p and q cannot both be 0.');
    expect(parseExtrema('1, 0, 1, 0, 0, 0', '  ').values).toEqual({ coef: [1, 0, 1, 0, 0, 0] });
  });
});
