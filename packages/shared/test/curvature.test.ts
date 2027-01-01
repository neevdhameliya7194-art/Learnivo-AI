import { describe, expect, it } from 'vitest';
import { CURVATURE_EXAMPLES, curveAt, curveName, curveParam, parseCurvature, solveCurvature, type CurveKind } from '../src/curvature';

const run = (kind: CurveKind, p: string, at: string) => {
  const v = parseCurvature(kind, p, at);
  if (!v.values) throw new Error(v.error);
  return solveCurvature(v.values);
};

describe('Curvature and the circle of curvature', () => {
  it('parabola y = x²: radius 1/2 at the vertex, centre (0, 1/2)', () => {
    const r = run('poly', '1 0 0', '0');
    expect(r).toMatchObject({ rho: 0.5, centre: { x: 0, y: 0.5 }, slope: 0, bends: 'left', name: 'y = x²' });
    const q = run('poly', '1 0 0', '0.5');
    expect(q.rho).toBeCloseTo(Math.SQRT2, 12);
    // Evolute of y = x²: centre (−4x³, 3x² + 1/2).
    expect(q.centre!.x).toBeCloseTo(-0.5, 12);
    expect(q.centre!.y).toBeCloseTo(1.25, 12);
    expect(q.answer).toBe('At (0.5, 0.25) the radius of curvature is 1.414, and the circle’s centre is (−0.5, 1.25).');
  });

  it('textbook results: ellipse b²/a and a²/b, catenary y²/c, cycloid 4a sin(t/2)', () => {
    expect(run('ellipse', '5 3', '0').rho).toBeCloseTo(9 / 5, 12);
    expect(run('ellipse', '5 3', '90').rho).toBeCloseTo(25 / 3, 12);
    expect(run('ellipse', '4 4', '37').rho).toBeCloseTo(4, 12);
    expect(run('ellipse', '4 4', '37').centre!.x).toBeCloseTo(0, 10);
    const c = run('catenary', '2', '2');
    expect(c.rho).toBeCloseTo(c.point.y ** 2 / 2, 10);
    for (const t of [30, 90, 180, 250]) expect(run('cycloid', '1.5', String(t)).rho).toBeCloseTo(6 * Math.sin((t * Math.PI) / 360), 9);
  });

  it('no circle at an inflection', () => {
    const r = run('poly', '1 0 -3 0', '0');
    expect(r).toMatchObject({ rho: null, centre: null, kappa: 0, bends: 'straight', slope: -3, name: 'y = x³ − 3x' });
    expect(r.answer).toBe('At (0, 0) the curvature is 0: the curve is momentarily straight, so there is no circle.');
  });

  it('the circle through three very close points of the curve tends to the same circle', () => {
    let seed = 3;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const n = (v: number) => v.toFixed(2);
    let checked = 0;
    for (let i = 0; i < 200; i++) {
      const kind = (['poly', 'ellipse', 'catenary', 'cycloid'] as const)[i % 4]!;
      const p = kind === 'poly' ? [n(rnd() * 4 - 2), n(rnd() * 4 - 2), n(rnd() * 4 - 2), n(rnd() * 4)].join(' ') : kind === 'ellipse' ? `${n(1 + rnd() * 4)} ${n(1 + rnd() * 4)}` : n(1 + rnd() * 3);
      const at = kind === 'poly' || kind === 'catenary' ? n(rnd() * 3 - 1.5) : n(40 + rnd() * 280);
      const r = run(kind, p, at);
      if (!r.rho || r.rho > 100) continue;
      const t = curveParam(r.input);
      const h = 1e-3;
      const [a, b, c] = [-h, 0, h].map((d) => curveAt(kind, r.input.p, t + d)) as [ReturnType<typeof curveAt>, ReturnType<typeof curveAt>, ReturnType<typeof curveAt>];
      const side = (u: { x: number; y: number }, v: { x: number; y: number }) => Math.hypot(u.x - v.x, u.y - v.y);
      const area2 = Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
      const R = (side(a, b) * side(b, c) * side(c, a)) / (2 * area2);
      expect(Math.abs(R - r.rho) / r.rho, `${kind} ${p} @ ${at}`).toBeLessThan(2e-3);
      expect(side(r.point, r.centre!)).toBeCloseTo(r.rho, 8);
      // The centre lies on the normal.
      expect((r.centre!.x - r.point.x) * r.d.x1 + (r.centre!.y - r.point.y) * r.d.y1).toBeCloseTo(0, 7);
      checked++;
    }
    expect(checked).toBeGreaterThan(150);
  });

  it('names', () => {
    expect(curveName('poly', [-2, 0, 1, -1])).toBe('y = −2x³ + x − 1');
    expect(curveName('catenary', [2])).toBe('y = 2 cosh(x/2)');
    for (const e of CURVATURE_EXAMPLES) expect(run(e.kind, e.p, e.at).answer).toContain('At (');
  });

  it('clear mistakes', () => {
    const err = (k: CurveKind, p: string, at: string) => parseCurvature(k, p, at).error;
    expect(err('poly', '1 x', '0')).toBe('Type numbers separated by spaces, such as 1 0 -3 0.');
    expect(err('poly', '1 2', '0')).toBe('Give 3 to 6 coefficients: 1 0 0 means x². A straight line has no curvature.');
    expect(err('poly', '101 0 0', '0')).toBe('Keep the coefficients between −100 and 100.');
    expect(err('poly', '0 2 1', '0')).toBe('That is a straight line, so its curvature is 0 everywhere.');
    expect(err('poly', '1 0 0', 'a')).toBe('x is a number from −20 to 20.');
    expect(err('ellipse', '3', '0')).toBe('An ellipse needs two numbers, a and b.');
    expect(err('cycloid', '3 4', '0')).toBe('Give one number here.');
    expect(err('cycloid', '0', '10')).toBe('Sizes are numbers from 0.1 to 100.');
    expect(err('ellipse', '50 1', '0')).toBe('Keep one half-axis within 20 times the other.');
    expect(err('catenary', '2', '11')).toBe('x is a number from −10 to 10 here.');
    expect(err('ellipse', '3 2', '800')).toBe('The angle is a number of degrees from −720 to 720.');
    expect(err('cycloid', '1', '360')).toBe('The cycloid has a sharp point at t = 0, 360, …, so it has no circle of curvature there.');
  });
});
