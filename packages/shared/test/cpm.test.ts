import { describe, expect, it } from 'vitest';
import { deadlineChance, parseActivities, solveCpm, type CpmActivityInput } from '../src/cpm';

const solve = (text: string) => solveCpm(parseActivities(text).activities!).result!;
const row = (r: ReturnType<typeof solve>, id: string) => {
  const a = r.activities.find((x) => x.id === id)!;
  return [a.es, a.ef, a.ls, a.lf, a.totalFloat, a.freeFloat];
};

describe('critical path method and PERT', () => {
  it('a six-activity network', () => {
    const r = solve('A 3\nB 4\nC 2 A\nD 5 A\nE 1 B C\nF 2 D E');
    expect(r.duration).toBe(10);
    expect(row(r, 'A')).toEqual([0, 3, 0, 3, 0, 0]);
    expect(row(r, 'B')).toEqual([0, 4, 3, 7, 3, 1]);
    expect(row(r, 'C')).toEqual([3, 5, 5, 7, 2, 0]);
    expect(row(r, 'D')).toEqual([3, 8, 3, 8, 0, 0]);
    expect(row(r, 'E')).toEqual([5, 6, 7, 8, 2, 2]);
    expect(row(r, 'F')).toEqual([8, 10, 8, 10, 0, 0]);
    expect(r.paths).toEqual([['A', 'D', 'F']]);
    expect(r.pathLine).toBe('Critical path: A → D → F. 3 + 5 + 2 = 10.');
    expect(r.pert).toBe(false);
    expect(r.order).toEqual(['A', 'B', 'C', 'D', 'E', 'F']);
  });
  it('two critical paths and activities typed out of order', () => {
    const r = solve('D 4 B C\nB 3 A\nC 3 A\nA 2');
    expect(r.duration).toBe(9);
    expect(r.paths).toEqual([['A', 'B', 'D'], ['A', 'C', 'D']]);
    expect(r.pathLine).toBe('Critical paths: A → B → D; A → C → D. 2 + 3 + 4 = 9.');
    expect(r.activities.every((a) => a.critical)).toBe(true);
  });
  it('PERT: expected times, variance and the chance of meeting a deadline', () => {
    const r = solve('A 1-2-3\nB 2-5-8 A\nC 1-1-7 A\nD 3-6-9 B C');
    // te: A 2, B 5, C 2, D 6. Critical A-B-D = 13. Variances 1/9 + 1 + 1 = 19/9.
    expect(r.duration).toBeCloseTo(13, 12);
    expect(r.paths).toEqual([['A', 'B', 'D']]);
    expect(r.variance).toBeCloseTo(19 / 9, 12);
    expect(r.activities[1]!.teLine).toBe('B: te = (a + 4m + b)/6 = (2 + 4 × 5 + 8)/6 = 5; variance = ((b − a)/6)² = 1');
    expect(r.varianceLine).toBe('Variance along A → B → D = 0.111 + 1 + 1 = 2.111, so σ = 1.453.');
    const d = deadlineChance(r, 15);
    if ('error' in d) throw new Error(d.error);
    expect(d.z).toBeCloseTo(2 / Math.sqrt(19 / 9), 12);
    // Φ(1.3765) ≈ 0.9157
    expect(d.probability).toBeCloseTo(0.9157, 3);
    expect(d.line).toBe('z = (deadline − expected time)/σ = (15 − 13)/1.453 = 1.376, so the chance of finishing by 15 is Φ(1.376) = 91.57%.');
    const even = deadlineChance(r, 13);
    if ('error' in even) throw new Error(even.error);
    expect(even.probability).toBeCloseTo(0.5, 12);
    expect('error' in deadlineChance(solve('A 3\nB 4 A'), 8)).toBe(true);
    expect('error' in deadlineChance(solve('A 3-3-3\nB 4-4-4 A'), 8)).toBe(true);
  });
  it('reading mistakes and loops', () => {
    const p = (t: string) => parseActivities(t).error;
    expect(p('')).toContain('Type one activity per line');
    expect(p('1A 3')).toContain('must begin with a letter');
    expect(p('A 3\nA 4')).toBe('Activity A is listed twice.');
    expect(p('A')).toBe('Activity A needs a duration, like A 4.');
    expect(p('A x')).toBe('Activity A: "x" is not a duration. Write a number like 4, or three estimates like 2-4-6.');
    expect(p('A 6-4-2')).toContain('optimistic-likely-pessimistic');
    expect(p('A 3 A')).toBe('Activity A cannot follow itself.');
    expect(p('A 3\nB 2 A A')).toBe('Activity B lists a predecessor twice.');
    expect(p('A 3\nB 2 Z')).toBe('Activity B follows Z, but there is no activity called Z.');
    expect(p('A 1-2-3\nB 4 A')).toContain('three estimates for every activity or for none');
    expect(p(Array.from({ length: 21 }, (_, i) => `T${i} 1`).join('\n'))).toBe('Use at most 20 activities.');
    expect(parseActivities('A: 3, -\nB 2.5 A; C 2 A,B').activities).toEqual([
      { id: 'A', duration: 3, preds: [], estimates: undefined },
      { id: 'B', duration: 2.5, preds: ['A'], estimates: undefined },
      { id: 'C', duration: 2, preds: ['A', 'B'], estimates: undefined },
    ]);
    expect(parseActivities('A 1/2/3').activities).toEqual([{ id: 'A', duration: 2, preds: [], estimates: [1, 2, 3] }]);
    expect(solveCpm(parseActivities('A 3 C\nB 2 A\nC 1 B\nD 4').activities!).error).toBe('These activities wait for each other in a loop, so none of them can ever start: A, B, C.');
  });
  it('random networks: the duration is the longest path, and the passes obey their rules', () => {
    let seed = 41;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 400; t++) {
      const n = 1 + Math.floor(rnd() * 12);
      const acts: CpmActivityInput[] = Array.from({ length: n }, (_, i) => ({
        id: `T${i}`,
        duration: Math.floor(rnd() * 10),
        preds: Array.from({ length: i }, (_, j) => `T${j}`).filter(() => rnd() < 0.3),
      }));
      const r = solveCpm(acts).result!;
      const by = new Map(r.activities.map((a) => [a.id, a]));
      // Longest path by brute force.
      const longest = (id: string): number => by.get(id)!.duration + Math.max(0, ...by.get(id)!.preds.map(longest));
      expect(r.duration).toBe(Math.max(...acts.map((a) => longest(a.id))));
      for (const a of r.activities) {
        expect(a.es).toBe(Math.max(0, ...a.preds.map((p) => by.get(p)!.ef)));
        expect(a.ef).toBe(a.es + a.duration);
        expect(a.lf - a.ls).toBe(a.duration);
        expect(a.totalFloat).toBeGreaterThanOrEqual(0);
        expect(a.freeFloat).toBeGreaterThanOrEqual(0);
        expect(a.freeFloat).toBeLessThanOrEqual(a.totalFloat);
        expect(a.lf).toBeLessThanOrEqual(r.duration);
        // Delaying an activity by its total float does not delay the project; one more unit does.
        const delayed = solveCpm(acts.map((x) => (x.id === a.id ? { ...x, duration: x.duration + a.totalFloat } : x))).result!;
        expect(delayed.duration).toBe(r.duration);
        const late = solveCpm(acts.map((x) => (x.id === a.id ? { ...x, duration: x.duration + a.totalFloat + 1 } : x))).result!;
        expect(late.duration).toBe(r.duration + 1);
      }
      expect(r.paths.length).toBeGreaterThanOrEqual(1);
      for (const p of r.paths) {
        expect(p.reduce((acc, id) => acc + by.get(id)!.duration, 0)).toBe(r.duration);
        p.forEach((id, i) => {
          expect(by.get(id)!.critical).toBe(true);
          if (i > 0) expect(by.get(id)!.preds).toContain(p[i - 1]);
        });
      }
    }
  });
});
