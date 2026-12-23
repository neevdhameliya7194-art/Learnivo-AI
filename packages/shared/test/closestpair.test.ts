import { describe, expect, it } from 'vitest';
import { parseClosest, solveClosest } from '../src/closestpair';

const run = (t: string) => {
  const p = parseClosest(t);
  if (!p.values) throw new Error(p.error);
  return solveClosest(p.values);
};

describe('Closest pair of points', () => {
  it('the textbook set: (2,3) and (3,4)', () => {
    const r = run('2,3; 12,30; 40,50; 5,1; 12,10; 3,4');
    expect([r.best.a.name, r.best.b.name].sort()).toEqual(['P1', 'P6']);
    expect(r.best.d).toBeCloseTo(Math.SQRT2, 12);
    expect(r.all).toBe(15);
  });

  it('finds a pair that crosses the dividing line', () => {
    const r = run('0,0; 1,9; 4.9,5; 5.1,5; 9,0; 10,9');
    const last = r.steps.at(-1)!;
    expect(last.kind).toBe('strip');
    expect(last.best.d).toBeCloseTo(0.2, 9);
    expect(last.before!).toBeGreaterThan(0.2);
    expect(last.note).toContain('Better: P3 and P4, d = 0.2.');
  });

  it('two and three points are compared directly', () => {
    expect(run('0,0; 3,4').answer).toBe('The closest points are P1 (0, 0) and P2 (3, 4), 5 apart. 1 distance was worked out; comparing every pair needs 1.');
    expect(run('0,0; 3,4; 0,1').count).toBe(3);
  });

  it('agrees with comparing every pair on random sets, also with many equal x', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 600; t++) {
      const n = 2 + Math.floor(rnd() * 15);
      const range = t % 3 === 0 ? 5 : 60;
      const set = new Set<string>();
      while (set.size < n) set.add(`${Math.floor(rnd() * range) - 2},${Math.floor(rnd() * range)}`);
      const r = run([...set].join('; '));
      let min = Infinity;
      for (const p of r.input) for (const q of r.input) if (p !== q) min = Math.min(min, Math.hypot(p.x - q.x, p.y - q.y));
      expect(r.best.d).toBeCloseTo(min, 12);
      expect(r.count).toBe(r.steps.reduce((s, x) => s + x.compared.length, 0));
      expect(r.count).toBeLessThanOrEqual(r.all);
    }
  });

  it('clear mistakes', () => {
    expect(parseClosest('1,2').error).toBe('Type at least two points, such as 2,3; 5,1; 6,4.');
    expect(parseClosest(Array.from({ length: 17 }, (_, i) => `${i},0`).join(';')).error).toBe('Use at most 16 points.');
    expect(parseClosest('1,2; 3').error).toBe('"3" is not a point. Write x,y and put ; between points.');
    expect(parseClosest('1,2; 3,2000').error).toBe('Keep coordinates between −1000 and 1000.');
    expect(parseClosest('1,2; 3,4; 1,2').error).toBe('Point 3 is the same as point 1. Two equal points are always the closest pair.');
  });
});
