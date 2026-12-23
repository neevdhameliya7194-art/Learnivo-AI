import { describe, expect, it } from 'vitest';
import { bezierAt, parseBezier, solveBezier } from '../src/bezier';

const run = (p: string, t: string) => {
  const v = parseBezier(p, t);
  if (!v.values) throw new Error(v.error);
  return solveBezier(v.values);
};

describe('Bézier curve', () => {
  it('a cubic at its middle: (P0 + 3P1 + 3P2 + P3) / 8', () => {
    const r = run('0,0; 1,3; 4,3; 5,0', '0.5');
    expect(r.at).toEqual({ x: 2.5, y: 2.25 });
    expect(r.weights).toEqual([0.125, 0.375, 0.375, 0.125]);
    expect(r.levels[1]).toEqual([{ x: 0.5, y: 1.5 }, { x: 2.5, y: 3 }, { x: 4.5, y: 1.5 }]);
    expect(r.answer).toBe('At t = 0.5 this cubic curve is at (2.5, 2.25). The derivative there is (6, 0), a slope of 0.');
  });

  it('starts and ends at the outer control points, along the outer legs', () => {
    const a = run('1,2; 3,8; 9,1', '0');
    expect(a.at).toEqual({ x: 1, y: 2 });
    expect(a.slope).toEqual({ x: 4, y: 12 });
    const b = run('1,2; 3,8; 9,1', '1');
    expect(b.at).toEqual({ x: 9, y: 1 });
    expect(b.slope).toEqual({ x: 12, y: -14 });
  });

  it('vertical tangent and a point without direction', () => {
    expect(run('0,0; 0,4', '0.3').answer).toContain('so the tangent is vertical.');
    // A cusp: the two inner points cross over.
    expect(run('0,0; 4,4; 0,4; 4,0', '0.5').slope).toEqual({ x: 0, y: 0 });
    expect(run('0,0; 4,4; 0,4; 4,0', '0.5').answer).toContain('(0, 0), so it gives no direction.');
  });

  it('agrees with the weights, with a difference quotient, and both parts rebuild the curve', () => {
    let seed = 21;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let k = 0; k < 300; k++) {
      const n = 2 + Math.floor(rnd() * 5);
      const pts = Array.from({ length: n }, () => ({ x: Math.round(rnd() * 200 - 100) / 10, y: Math.round(rnd() * 200 - 100) / 10 }));
      const t = Math.round((0.05 + rnd() * 0.9) * 100) / 100;
      const r = run(pts.map((p) => `${p.x},${p.y}`).join('; '), String(t));
      expect(r.weights.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 12);
      expect(r.at.x).toBeCloseTo(pts.reduce((s, p, i) => s + p.x * r.weights[i]!, 0), 9);
      expect(r.at.y).toBeCloseTo(pts.reduce((s, p, i) => s + p.y * r.weights[i]!, 0), 9);
      const h = 1e-5;
      const [p, q] = [bezierAt(pts, t - h), bezierAt(pts, t + h)];
      expect(r.slope.x).toBeCloseTo((q.x - p.x) / (2 * h), 3);
      expect(r.slope.y).toBeCloseTo((q.y - p.y) / (2 * h), 3);
      const u = rnd();
      expect(bezierAt(r.left, u).x).toBeCloseTo(bezierAt(pts, t * u).x, 9);
      expect(bezierAt(r.right, u).y).toBeCloseTo(bezierAt(pts, t + (1 - t) * u).y, 9);
    }
  });

  it('clear mistakes', () => {
    expect(parseBezier('1,2', '0.5').error).toBe('Type at least two control points, such as 0,0; 1,3; 4,3; 5,0.');
    expect(parseBezier('1,2;2,3;3,4;4,5;5,6;6,7;7,8', '0.5').error).toBe('Use at most 6 control points.');
    expect(parseBezier('1,2; x', '0.5').error).toBe('"x" is not a point. Write x,y and put ; between points.');
    expect(parseBezier('1,2; 3,5000', '0.5').error).toBe('Keep coordinates between −1000 and 1000.');
    expect(parseBezier('1,2; 1,2', '0.5').error).toBe('All control points are the same, so there is no curve.');
    expect(parseBezier('1,2; 3,4', '1.2').error).toBe('t must be a number from 0 to 1.');
  });
});
