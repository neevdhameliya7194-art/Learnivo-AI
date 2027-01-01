import { describe, expect, it } from 'vitest';
import { evalExact } from '../src/exactode';
import { parseGreens, solveGreens } from '../src/greens';

const run = (p: string, q: string, path: string, closed = true) => {
  const r = parseGreens({ p, q, path, closed });
  if (!r.values) throw new Error(r.error);
  return solveGreens(r.values);
};

describe('line integrals and Green’s theorem', () => {
  it('−y dx + x dy goes round to twice the area', () => {
    const r = run('-y', 'x', '0,0 3,0 3,2 0,2');
    expect(r.total).toBeCloseTo(12, 10);
    expect(r.region).toMatchObject({ area: 6, anticlockwise: true });
    expect(r.pieces.map((p) => p.value)).toEqual([0, 6, 6, 0]);
    expect(run('-y', 'x', '0,2 3,2 3,0 0,0').total).toBeCloseTo(-12, 10);
  });

  it('textbook triangle: x²y dx + x dy over (0,0), (1,0), (1,2) is 1/2', () => {
    const r = run('x^2y', 'x', '0,0 1,0 1,2');
    // ∬ (1 − x²) dA with y from 0 to 2x is ∫ (2x − 2x³) dx = 1 − 1/2.
    expect(r.total).toBeCloseTo(0.5, 10);
    expect(r.region!.integral).toBeCloseTo(0.5, 10);
    expect(r.answer).toBe('Around the closed path, ∮ P dx + Q dy = 1/2. Green’s theorem agrees.');
  });

  it('a field without curl depends on the end points only', () => {
    // F = x²y + y³ has P = 2xy and Q = x² + 3y².
    const a = run('2xy', 'x^2 + 3y^2', '0,0 2,1', false);
    const b = run('2xy', 'x^2 + 3y^2', '0,0 -1,4 5,5 2,1', false);
    expect(a.total).toBeCloseTo(5, 10);
    expect(b.total).toBeCloseTo(5, 8);
    expect(a.curl).toEqual([]);
    expect(a.answer).toBe('Along the path, ∫ P dx + Q dy = 5. Every other path between these ends gives the same.');
  });

  it('400 random paths: pieces against small steps, and both sides of Green’s theorem', () => {
    let seed = 23;
    const rand = (n: number) => Math.floor(((seed = (seed * 16807) % 2147483647) / 2147483647) * n);
    const poly = () => Array.from({ length: 1 + rand(3) }, () => `${1 + rand(4)}x^${rand(4)}y^${rand(4)}`).join(rand(2) ? '+' : '-');
    let closedOnes = 0;
    for (let k = 0; k < 400; k++) {
      const n = 3 + rand(4);
      const path = Array.from({ length: n }, () => `${rand(7) - 3},${rand(7) - 3}`).join(' ');
      const parsed = parseGreens({ p: poly(), q: poly(), path, closed: k % 4 > 0 });
      if (!parsed.values) continue;
      const r = solveGreens(parsed.values);
      const { P, Q } = r.input;
      for (const p of r.pieces) {
        const m = 400;
        const [dx, dy] = [(p.to[0] - p.from[0]) / m, (p.to[1] - p.from[1]) / m];
        let sum = 0;
        for (let i = 0; i < m; i++) {
          const [x, y] = [p.from[0] + (i + 0.5) * dx, p.from[1] + (i + 0.5) * dy];
          sum += evalExact(P, x, y) * dx + evalExact(Q, x, y) * dy;
        }
        expect(Math.abs(sum - p.value)).toBeLessThan(1e-3 * Math.max(1, ...r.pieces.map((q) => Math.abs(q.value))) + 0.05);
      }
      if (!r.region) continue;
      closedOnes++;
      const size = Math.max(1, ...r.pieces.map((q) => Math.abs(q.value)));
      expect(Math.abs(r.total - (r.region.anticlockwise ? 1 : -1) * r.region.integral) / size).toBeLessThan(1e-9);
      // The area again, from a count of points inside.
      const pts = r.input.points;
      let inside = 0;
      const g = 60;
      for (let i = 0; i < g; i++)
        for (let j = 0; j < g; j++) {
          const [x, y] = [-3 + (6 * (i + 0.5)) / g, -3 + (6 * (j + 0.5)) / g];
          let odd = false;
          pts.forEach((a, e) => {
            const b = pts[(e + 1) % pts.length]!;
            if (a[1] > y !== b[1] > y && x < a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1])) odd = !odd;
          });
          if (odd) inside++;
        }
      expect(Math.abs((36 * inside) / (g * g) - r.region.area)).toBeLessThan(0.8);
    }
    expect(closedOnes).toBeGreaterThan(80);
  });

  it('mistakes', () => {
    const e = (p: string, q: string, path: string, closed = true) => parseGreens({ p, q, path, closed }).error;
    expect(e('sin x', 'x', '0,0 1,0 1,1')).toBe('P should be a sum of terms like 3x^2y - 2y + 5.');
    expect(e('y', 'x - x', '0,0 1,0 1,1')).toBe('Q is zero. Write 0 for it.');
    expect(e('0', 'x', '0,0 1,0 1,1')).toBeUndefined();
    expect(e('y', 'x', '0,0 1 1,1')).toBe('“1” is not a point. Write points as x,y with a space between them, such as 0,0 2,0 2,1.');
    expect(e('y', 'x', '0,0 11,0 1,1')).toBe('Keep the coordinates between −10 and 10.');
    expect(e('y', 'x', '0,0 1,0')).toBe('A closed path needs at least 3 points.');
    expect(e('y', 'x', '0,0', false)).toBe('A path needs at least 2 points.');
    expect(e('y', 'x', '0,0 0,0 1,1')).toBe('Two points in a row are the same.');
    expect(e('y', 'x', '0,0 2,2 2,0 0,2')).toBe('The closed path touches or crosses itself. Green’s theorem here needs one simple region.');
    expect(e('y', 'x', '0,0 2,0 1,0')).toBe('The closed path touches or crosses itself. Green’s theorem here needs one simple region.');
    expect(e('y', 'x', '0,0 1,0 2,0 3,0 4,0 5,0 6,0 7,0 8,1', false)).toBe('Use at most 8 points.');
    expect(parseGreens({ p: 'y', q: 'x', path: '0,0 1,0 1,1 0,0', closed: true }).values!.points).toHaveLength(3);
  });
});
