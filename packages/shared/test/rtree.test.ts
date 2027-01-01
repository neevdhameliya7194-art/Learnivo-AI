import { describe, expect, it } from 'vitest';
import { parseRt, rtGrowth, solveRt, type RTreeNode } from '../src/rtree';

const run = (points: string, window = '0 0 100 100', max = 4) => {
  const p = parseRt({ points, window, max });
  if (!p.values) throw new Error(p.error);
  return solveRt(p.values);
};
const error = (points: string, window = '0 0 50 50') => parseRt({ points, window, max: 4 }).error;
const flat = (n: RTreeNode): RTreeNode[] => [n, ...n.children.flatMap(flat)];

describe('R-tree', () => {
  it('two clusters by hand', () => {
    const r = run('10 10, 20 15, 80 80, 90 85, 15 20', '0 0 30 30');
    // A and D waste most area together (80 × 75), so they are the seeds.
    expect(r.frames[4]!.note).toBe('Insert E (15, 20). Its leaf would hold 5 points, more than 4, so it is split into A B E and D C. The tree gets a new root and is one level higher.');
    expect(r.answer).toBe('The window holds A, B, E. The search opens 2 of 3 nodes.');
    expect(r.lines[1]).toBe('Skipped, because the rectangle does not meet the window: R2. Everything below them is skipped too.');
    expect(r.lines[2]).toBe('3 of 5 points are compared with the window; a full scan compares all 5.');
    const root = r.frames[4]!.root;
    expect(root.children.map((c) => c.box)).toEqual([{ x1: 10, y1: 10, x2: 20, y2: 20 }, { x1: 80, y1: 80, x2: 90, y2: 85 }]);
  });

  it('growth of a rectangle', () => {
    expect(rtGrowth({ x1: 0, y1: 0, x2: 10, y2: 10 }, { x: 5, y: 5 })).toBe(0);
    expect(rtGrowth({ x1: 0, y1: 0, x2: 10, y2: 10 }, { x: 20, y: 5 })).toBe(100);
  });

  it('random points: the tree keeps its rules and finds exactly the points in the window', () => {
    let seed = 6;
    const k = (n: number) => Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * n);
    let skipped = 0;
    for (let t = 0; t < 400; t++) {
      const max = 3 + (t % 2);
      const set = new Set(Array.from({ length: 2 + k(15) }, () => `${k(101)} ${k(101)}`));
      if (set.size < 2) continue;
      const [a, b, c, d] = [k(80), k(80), k(60), k(60)];
      const window = { x1: a, y1: b, x2: Math.min(100, a + c), y2: Math.min(100, b + d) };
      const r = run([...set].join(','), `${window.x1} ${window.y1} ${window.x2} ${window.y2}`, max);
      const pts = r.input.points;
      expect(r.found).toEqual(pts.filter((p) => p.x >= window.x1 && p.x <= window.x2 && p.y >= window.y1 && p.y <= window.y2).map((p) => p.name));
      r.frames.forEach((f, i) => {
        const nodes = flat(f.root);
        expect(nodes.flatMap((n) => n.points.map((p) => p.name)).sort()).toEqual(pts.slice(0, i + 1).map((p) => p.name));
        expect(new Set(nodes.filter((n) => !n.children.length).map((n) => n.depth)).size).toBe(1);
        for (const n of nodes) {
          const size = n.children.length + n.points.length;
          expect(size).toBeLessThanOrEqual(max);
          expect(size).toBeGreaterThanOrEqual(n.depth ? Math.floor(max / 2) : 1);
          // Each rectangle is the smallest one round everything below it.
          const below = flat(n).flatMap((x) => x.points);
          expect(n.box).toEqual({ x1: Math.min(...below.map((p) => p.x)), y1: Math.min(...below.map((p) => p.y)), x2: Math.max(...below.map((p) => p.x)), y2: Math.max(...below.map((p) => p.y)) });
        }
        // Without a split, the point went to the child of the root that had to grow least.
        const before = i ? r.frames[i - 1]!.root : null;
        if (before?.children.length && !f.splits) {
          const growth = before.children.map((x) => rtGrowth(x.box, pts[i]!));
          const went = f.root.children.findIndex((x) => flat(x).some((y) => y.points.some((p) => p.name === f.added)));
          expect(growth[went]).toBeCloseTo(Math.min(...growth), 9);
        }
      });
      if (r.opened.length < r.nodes) skipped++;
    }
    expect(skipped).toBeGreaterThan(150);
  });

  it('explains every mistake', () => {
    expect(error('1 2')).toBe('Type at least 2 points, such as 10 20, 35 60.');
    expect(error(Array.from({ length: 17 }, (_, i) => `${i} 1`).join(','))).toBe('Use at most 16 points.');
    expect(error('1 2, 3')).toBe('"3" is not a point. Write x and y with a space between, such as 10 20.');
    expect(error('1 2, 300 4')).toBe('The coordinates can be 0 to 100.');
    expect(error('1 2, 3 4, (1 2)')).toBe('Points A and C are at the same place.');
    expect(error('1 2, 3 4', '1 2 3')).toBe('The window needs 4 numbers from 0 to 100: left, bottom, right, top.');
    expect(error('1 2, 3 4', '50 0 10 10')).toBe('In the window, left must not be larger than right, and bottom not larger than top.');
  });
});
