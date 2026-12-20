import { describe, expect, it } from 'vitest';
import { hullCross, parseHull, solveHull, type HullPoint } from '../src/convexhull';

const run = (t: string) => {
  const p = parseHull(t);
  if (!p.values) throw new Error(p.error);
  return solveHull(p.values);
};

/** Brute force: a point is a hull vertex unless it lies in a triangle of three others or on a segment between two others. */
function extremeIds(pts: HullPoint[]): number[] {
  const inTri = (p: HullPoint, a: HullPoint, b: HullPoint, c: HullPoint) => {
    const d1 = hullCross(a, b, p);
    const d2 = hullCross(b, c, p);
    const d3 = hullCross(c, a, p);
    const neg = d1 < 0 || d2 < 0 || d3 < 0;
    const pos = d1 > 0 || d2 > 0 || d3 > 0;
    return !(neg && pos);
  };
  const onSeg = (p: HullPoint, a: HullPoint, b: HullPoint) => hullCross(a, b, p) === 0 && Math.min(a.x, b.x) <= p.x && p.x <= Math.max(a.x, b.x) && Math.min(a.y, b.y) <= p.y && p.y <= Math.max(a.y, b.y);
  return pts
    .filter((p) => {
      const o = pts.filter((q) => q !== p);
      for (let i = 0; i < o.length; i++)
        for (let j = i + 1; j < o.length; j++) {
          if (onSeg(p, o[i]!, o[j]!)) return false;
          for (let k = j + 1; k < o.length; k++) if (hullCross(o[i]!, o[j]!, o[k]!) !== 0 && inTri(p, o[i]!, o[j]!, o[k]!)) return false;
        }
      return true;
    })
    .map((p) => p.id)
    .sort((a, b) => a - b);
}

describe('Convex hull by Graham scan', () => {
  it('a square with a point inside and one on an edge', () => {
    const r = run('0,0 4,0 4,4 0,4 2,2 2,0');
    expect(r.anchor).toBe(1);
    expect(r.hull).toEqual([1, 2, 3, 4]);
    expect(r.area).toBe(16);
    expect(r.perimeter).toBe(16);
    expect(r.answer).toBe('The convex hull has 4 vertices, anticlockwise P1 → P2 → P3 → P4; 2 of the 6 points lie inside or on an edge. Area 16, perimeter 16.');
    // P6 (2,0) shares P2's angle and P5 (2,2) shares P3's; both are nearer, so they are dropped before the scan.
    expect(r.sameAngle).toEqual([6, 5]);
  });

  it('pops on a right turn and on a straight line, step by step', () => {
    const r = run('0,0 4,1 3,3 5,4 1,5');
    expect(r.order).toEqual([2, 4, 3, 5]);
    expect(r.steps.map((s) => s.stack.join(','))).toEqual(['1', '1,2,4', '1,2,4,3', '1,2,4,5']);
    expect(r.steps[3]!.popped).toEqual([3]);
    expect(r.steps[3]!.note).toBe('P4 → P3 → P5 turns right, so pop P3; then push P5.');
    expect(r.steps[0]!.note).toBe('Anchor P1 (0, 0) is the lowest point. Sorted by angle: P2, P4, P3, P5.');
    const s = run('0,0 2,0 2,2 1,1.5 0,2');
    expect(s.hull).toEqual([1, 2, 3, 5]);
    const t = run('0,0 4,0 4,4 2,4 0,4');
    expect(t.steps.at(-1)!.note).toBe('P3 → P4 → P5 is straight, so pop P4; then push P5.');
    expect(t.hull).toEqual([1, 2, 3, 5]);
  });

  it('all points on one line', () => {
    const r = run('0,0 1,1 3,3 2,2');
    expect(r.collinear).toBe(true);
    expect(r.hull).toEqual([1, 3]);
    expect(r.answer).toBe('All 4 points lie on one line, so the hull is just the segment P1–P3 (area 0).');
  });

  it('matches a brute-force search for extreme points on random sets, and every point is inside', () => {
    let seed = 11;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let t = 0; t < 300; t++) {
      const n = 3 + Math.floor(rnd() * 10);
      const seen = new Set<string>();
      const pts: string[] = [];
      while (pts.length < n) {
        const x = Math.floor(rnd() * 9) - 4;
        const y = Math.floor(rnd() * 9) - 4;
        if (!seen.has(`${x},${y}`)) {
          seen.add(`${x},${y}`);
          pts.push(`${x},${y}`);
        }
      }
      const r = run(pts.join(' '));
      expect([...r.hull].sort((a, b) => a - b)).toEqual(extremeIds(r.points));
      if (!r.collinear) {
        for (let i = 0; i < r.hull.length; i++) {
          const a = r.points[r.hull[i]! - 1]!;
          const b = r.points[r.hull[(i + 1) % r.hull.length]! - 1]!;
          for (const p of r.points) expect(hullCross(a, b, p)).toBeGreaterThanOrEqual(0);
          const c = r.points[r.hull[(i + 2) % r.hull.length]! - 1]!;
          expect(hullCross(a, b, c)).toBeGreaterThan(0);
        }
      }
    }
  });

  it('clear mistakes', () => {
    expect(parseHull('0,0 1,1').error).toBe('Type at least 3 points, such as 0,0 4,0 2,3.');
    expect(parseHull('0,0 1,1 a,b').error).toBe('"a,b" is not a point. Type points as x,y separated by spaces or semicolons, such as 0,0 4,0 2,3.');
    expect(parseHull('0,0 1,1 0,0').error).toBe('P1 and P3 are the same point; type each point once.');
    expect(parseHull('0,0 1,1 2000,0').error).toBe('Keep every coordinate between −1000 and 1000.');
    expect(parseHull(Array.from({ length: 31 }, (_, i) => `${i},${i * i}`).join(' ')).error).toBe('Use at most 30 points.');
    expect(parseHull('(0, 0); (4,0); (2,3)').values).toHaveLength(3);
  });
});
