import { describe, expect, it } from 'vitest';
import { newtSysCurve, newtSysShow, parseNewtSys, solveNewtSys } from '../src/newtsys';

const run = (...a: Parameters<typeof parseNewtSys>) => {
  const p = parseNewtSys(...a);
  if (!p.values) throw new Error(p.error);
  return solveNewtSys(p.values);
};

describe('Newton’s method for two equations', () => {
  it('circle and hyperbola: x² + y² = 4, xy = 1', () => {
    const r = run('x^2 + y^2 - 4', 'x*y - 1', '2', '0.5');
    // Exactly: x² = 2 + √3, y = 1/x.
    expect(r.status).toBe('converged');
    expect(r.root!.x).toBeCloseTo(Math.sqrt(2 + Math.sqrt(3)), 10);
    expect(r.root!.y).toBeCloseTo(1 / Math.sqrt(2 + Math.sqrt(3)), 10);
    // First step by hand: f = 0.25, g = 0, J = [4, 1; 0.5, 2], det = 7.5.
    const a = r.rows[0]!;
    expect([a.f, a.g, ...a.j, a.det]).toEqual([0.25, 0, 4, 1, 0.5, 2, 7.5]);
    expect(a.dx).toBeCloseTo(-0.5 / 7.5, 12);
    expect(a.dy).toBeCloseTo(0.125 / 7.5, 12);
    expect(a.note).toBe('At (2, 0.5): f = 0.25, g = 0, J = [4, 1; 0.5, 2], det J = 7.5. Step Δx = −0.06667, Δy = 0.01667 gives (1.93333, 0.516667).');
  });

  it('linear equations are solved in one step', () => {
    const r = run('2x + y - 5', 'x - 3y + 1', '10', '-7');
    expect(r.root!.x).toBeCloseTo(2, 12);
    expect(r.root!.y).toBeCloseTo(1, 12);
    expect(r.rows[0]!.x + r.rows[0]!.dx!).toBeCloseTo(2, 12);
  });

  it('partial derivatives match central differences, and each step solves J·Δ = −F', () => {
    const cases: [string, string, string, string][] = [
      ['x^2 + y^2 - 4', 'exp(x) + y - 1', '1', '-1.7'],
      ['sin(x) + y^2 - 1', 'x*y - 0.5', '0.6', '0.7'],
      ['x^3 - 3x*y^2 - 1', '3x^2*y - y^3', '-0.6', '0.6'],
      ['ln(x) + y - 1', 'x - y^2', '1.5', '1'],
    ];
    const fns = [
      [(x: number, y: number) => x * x + y * y - 4, (x: number, y: number) => Math.exp(x) + y - 1],
      [(x: number, y: number) => Math.sin(x) + y * y - 1, (x: number, y: number) => x * y - 0.5],
      [(x: number, y: number) => x ** 3 - 3 * x * y * y - 1, (x: number, y: number) => 3 * x * x * y - y ** 3],
      [(x: number, y: number) => Math.log(x) + y - 1, (x: number, y: number) => x - y * y],
    ];
    const h = 1e-6;
    cases.forEach((c, i) => {
      const r = run(...c);
      const [f, g] = fns[i]!;
      expect(r.status).toBe('converged');
      expect(Math.abs(f!(r.root!.x, r.root!.y))).toBeLessThan(1e-9);
      expect(Math.abs(g!(r.root!.x, r.root!.y))).toBeLessThan(1e-9);
      for (const w of r.rows) {
        expect(w.f).toBeCloseTo(f!(w.x, w.y), 10);
        expect(w.j[0]).toBeCloseTo((f!(w.x + h, w.y) - f!(w.x - h, w.y)) / (2 * h), 4);
        expect(w.j[1]).toBeCloseTo((f!(w.x, w.y + h) - f!(w.x, w.y - h)) / (2 * h), 4);
        expect(w.j[2]).toBeCloseTo((g!(w.x + h, w.y) - g!(w.x - h, w.y)) / (2 * h), 4);
        expect(w.j[3]).toBeCloseTo((g!(w.x, w.y + h) - g!(w.x, w.y - h)) / (2 * h), 4);
        if (w.dx === undefined) continue;
        expect(w.j[0] * w.dx + w.j[1] * w.dy!).toBeCloseTo(-w.f, 9);
        expect(w.j[2] * w.dx + w.j[3] * w.dy!).toBeCloseTo(-w.g, 9);
      }
    });
  });

  it('singular, undefined, never-settling and exact starts are reported', () => {
    const s = run('x^2 + y^2 - 4', 'x*y - 1', '1', '1');
    expect(s.status).toBe('singular');
    expect(s.answer).toBe('Newton’s method stops at (1, 1) after 0 steps: the Jacobian is singular there (det J = 0). Start somewhere else.');
    const u = run('ln(x) - 3', 'y - x', '100', '0');
    expect(u.status).toBe('undefined');
    expect(u.answer).toContain('where the functions are not defined');
    const n = run('x^2 + 1', 'y - x', '0.7', '0');
    expect(n.status).toBe('slow');
    expect(n.answer).toContain('the points do not settle');
    const e = run('x - 1', 'y - 2', '1', '2');
    expect(e.answer).toBe('From (1, 2) Newton’s method reaches the solution x = 1, y = 2 in 0 steps.');
  });

  it('the traced curve lies on f = 0, and a pole is not drawn as a curve', () => {
    const segs = newtSysCurve('x^2 + y^2 - 4', { x0: -3, x1: 3, y0: -3, y1: 3 });
    expect(segs.length).toBeGreaterThan(50);
    for (const [a, b, c, d] of segs) {
      expect(Math.hypot(a, b)).toBeCloseTo(2, 1);
      expect(Math.hypot(c, d)).toBeCloseTo(2, 1);
    }
    expect(newtSysCurve('1/(x - 0.01)', { x0: -1, x1: 1, y0: -1, y1: 1 })).toEqual([]);
  });

  it('small and large numbers', () => {
    expect(newtSysShow(-0.0000123)).toBe('−1.23×10^−5');
    expect(newtSysShow(1234567)).toBe('1.23×10^6');
    expect(newtSysShow(0)).toBe('0');
  });

  it('clear mistakes', () => {
    expect(parseNewtSys('', 'x', '1', '1').error).toBe('Write f(x, y), for example x^2 + y^2 - 4.');
    expect(parseNewtSys('x', ' ', '1', '1').error).toBe('Write g(x, y), for example x*y - 1.');
    expect(parseNewtSys('x+'.repeat(31), 'x', '1', '1').error).toBe('f(x, y) is too long: use at most 60 characters.');
    expect(parseNewtSys('x + z', 'x', '1', '1').error).toContain('In f(x, y): "z" is not known.');
    expect(parseNewtSys('x', 'y', 'a', '1').error).toBe('The starting x must be a number between −100 and 100.');
    expect(parseNewtSys('x', 'y', '1', '101').error).toBe('The starting y must be a number between −100 and 100.');
    expect(parseNewtSys('ln(x)', 'y', '0', '1').error).toBe('The functions or their derivatives are not defined at the starting point: choose another one.');
  });
});
