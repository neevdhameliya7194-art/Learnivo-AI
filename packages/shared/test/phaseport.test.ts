import { describe, expect, it } from 'vitest';
import { parsePhase, phaseAt, solvePhase } from '../src/phaseport';

const base = { a: '1', b: '1', c: '4', d: '1', x0: '1', y0: '0' };
const run = (m: string, start = '1 0') => {
  const [a, b, c, d] = m.split(' ') as [string, string, string, string];
  const [x0, y0] = start.split(' ') as [string, string];
  const p = parsePhase({ a, b, c, d, x0, y0 });
  if (!p.values) throw new Error(p.error);
  return solvePhase(p.values);
};
const error = (f: Partial<typeof base>) => parsePhase({ ...base, ...f }).error;

describe('Phase portrait of a linear system', () => {
  it('by hand: a saddle with eigenvalues 3 and −1', () => {
    const r = run('1 1 4 1');
    expect(r.real).toEqual([3, -1]);
    expect(r.kind).toBe('saddle');
    expect(r.lines[1]).toBe('λ² − 2λ − 3 = 0, with discriminant trace² − 4 × determinant = 16.');
    expect(r.lines[4]).toBe('Straight-line paths: along (0.5, 1) for λ = 3, and along (−0.5, 1) for λ = −1.');
    expect(r.answer).toBe('The origin is a saddle. Almost every path runs away.');
  });

  it('every kind', () => {
    const kinds: [string, string][] = [
      ['-2 0 0 -1', 'stable node'],
      ['3 1 0 2', 'unstable node'],
      ['-1 -2 2 -1', 'stable spiral'],
      ['0.5 -2 2 0.5', 'unstable spiral'],
      ['0 1 -4 0', 'centre'],
      ['-1 0 0 0', 'line of rest points'],
      ['0 1 0 0', 'shear'],
      ['0 0 0 0', 'rest everywhere'],
      ['-1 1 0 -1', 'stable node'],
      ['2 0 0 2', 'unstable node'],
    ];
    for (const [m, kind] of kinds) expect(run(m).kind).toBe(kind);
    expect(run('2 0 0 2').lines[4]).toContain('Every direction is a straight-line path');
    expect(run('-1 1 0 -1').lines[2]).toBe('λ = −1, twice.');
    expect(run('0 1 -4 0').lines[4]).toBe('One turn round the origin takes 2π ÷ 2 = 3.142, clockwise.');
    expect(run('0 1 -4 0').lines.slice(1, 3)).toEqual(['λ² + 4 = 0, with discriminant trace² − 4 × determinant = −16.', 'λ = ±2i.']);
    expect(run('0.3 1 -1 0.3').lines[2]).toBe('λ = 0.3 ± i.');
    expect(run('-1 0 0 0').lines[4]).toBe('Straight-line paths: along (0, 1) for λ = 0 (points of rest), and along (1, 0) for λ = −1.');
  });

  it('paths obey the equations and agree with small Runge–Kutta steps', () => {
    let seed = 3;
    const rnd = () => Math.round(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * 12 - 6) / 2;
    for (let k = 0; k < 150; k++) {
      const m = { a: rnd(), b: rnd(), c: rnd(), d: rnd() };
      const f = (x: number, y: number) => [m.a * x + m.b * y, m.c * x + m.d * y] as const;
      const [x0, y0] = [rnd(), rnd()];
      let [x, y] = [x0, y0];
      const h = 0.001;
      for (let i = 0; i < 1000; i++) {
        const [a1, b1] = f(x, y);
        const [a2, b2] = f(x + (h / 2) * a1, y + (h / 2) * b1);
        const [a3, b3] = f(x + (h / 2) * a2, y + (h / 2) * b2);
        const [a4, b4] = f(x + h * a3, y + h * b3);
        x += (h / 6) * (a1 + 2 * a2 + 2 * a3 + a4);
        y += (h / 6) * (b1 + 2 * b2 + 2 * b3 + b4);
      }
      const [ex, ey] = phaseAt(m, x0, y0, 1);
      const scale = 1 + Math.hypot(ex, ey);
      expect(Math.abs(ex - x) / scale).toBeLessThan(1e-8);
      expect(Math.abs(ey - y) / scale).toBeLessThan(1e-8);
    }
  });

  it('eigenvalues, directions and the verdict match what the paths do', () => {
    let seed = 9;
    const rnd = () => Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * 7) - 3;
    const seen = new Set<string>();
    for (let k = 0; k < 600; k++) {
      const m = { a: rnd(), b: rnd(), c: rnd(), d: rnd() };
      const r = solvePhase({ ...m, x0: 1, y0: 1 });
      seen.add(r.kind);
      for (const v of r.directions) {
        expect(m.a * v.x + m.b * v.y).toBeCloseTo(v.value * v.x, 9);
        expect(m.c * v.x + m.d * v.y).toBeCloseTo(v.value * v.y, 9);
        expect(Math.hypot(v.x, v.y)).toBeCloseTo(1, 12);
      }
      // Eight starts on a small circle, watched for a long time.
      const far = Array.from({ length: 8 }, (_, i) => [Math.cos(0.3 + i), Math.sin(0.3 + i)] as const).map(([x, y]) => Math.max(...[30, 40, 50, 60].map((t) => Math.hypot(...phaseAt(m, x, y, t)))));
      if (r.stability === 'ends at the origin') expect(Math.max(...far)).toBeLessThan(0.01);
      if (r.stability === 'runs away') expect(Math.max(...far)).toBeGreaterThan(8);
      if (r.stability === 'stays near') {
        expect(Math.max(...far)).toBeLessThan(20);
        expect(Math.max(...far)).toBeGreaterThan(0.1);
      }
      if (r.complex) {
        const T = (2 * Math.PI) / r.complex.im;
        const [x, y] = phaseAt(m, 1, 0, T);
        expect(x / Math.exp(r.complex.re * T)).toBeCloseTo(1, 8);
        expect(y / Math.exp(r.complex.re * T)).toBeCloseTo(0, 8);
        // Just after the start on the positive x axis, y grows for an anticlockwise turn.
        expect(r.lines[4]).toContain(phaseAt(m, 1, 0, T / 100)[1] > 0 ? ' anticlockwise' : ' clockwise');
      }
    }
    expect(seen.size).toBeGreaterThanOrEqual(8);
  });

  it('mistakes', () => {
    expect(error({ a: 'x' })).toBe('The four numbers a, b, c and d must be from −10 to 10.');
    expect(error({ d: '11' })).toBe('The four numbers a, b, c and d must be from −10 to 10.');
    expect(error({ x0: '6' })).toBe('The start must lie between −5 and 5 in both directions.');
    expect(parsePhase({ ...base, a: '−2' }).values!.a).toBe(-2);
  });
});
