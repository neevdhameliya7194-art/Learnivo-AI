import { describe, expect, it } from 'vitest';
import { parseTsp, solveTsp, tspLength } from '../src/tsp';

const run = (t: string) => {
  const p = parseTsp(t);
  if (!p.values) throw new Error(p.error);
  return solveTsp(p.values);
};
const error = (t: string) => parseTsp(t).error;
const table = (dist: number[][]) => solveTsp({ names: dist.map((_, i) => 'ABCDEFGH'[i]!), points: [], dist });

function shortest(dist: number[][]): number {
  let best = Infinity;
  const go = (path: number[]) => {
    if (path.length === dist.length) best = Math.min(best, tspLength(path, dist));
    else for (let i = 1; i < dist.length; i++) if (!path.includes(i)) go([...path, i]);
  };
  go([0]);
  return best;
}

describe('Travelling salesman', () => {
  it('textbook table: 10, 15, 20, 35, 25, 30 gives 80', () => {
    const r = table([[0, 10, 15, 20], [10, 0, 35, 25], [15, 35, 0, 30], [20, 25, 30, 0]]);
    expect(r.length).toBe(80);
    expect(tspLength(r.tour, r.input.dist)).toBe(80);
    expect(r.entries).toBe(12);
    expect(r.tours).toBe(3);
  });

  it('a rectangle: round the outside', () => {
    const r = run('A 0 0\nB 4 3\nC 4 0\nD 0 3');
    expect(r.length).toBe(14);
    expect(r.answer).toBe('The shortest trip is 14 long. Always going to the nearest city finds it too.');
  });

  it('every order tried by hand gives the same length, for random maps and one-way tables', () => {
    let seed = 9;
    const int = (lo: number, hi: number) => lo + Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * (hi - lo + 1));
    let better = 0;
    for (let k = 0; k < 120; k++) {
      const n = int(3, 7);
      const dist = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 0 : int(1, 60))));
      if (k % 2) for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) dist[i]![j] = dist[j]![i]!;
      const r = table(dist);
      expect(r.length).toBe(shortest(dist));
      expect(tspLength(r.tour, dist)).toBe(r.length);
      expect([...r.tour].sort()).toEqual(dist.map((_, i) => i));
      expect(r.greedyLength).toBe(tspLength(r.greedy, dist));
      expect(r.greedyLength).toBeGreaterThanOrEqual(r.length);
      expect(r.entries).toBe((n - 1) * 2 ** (n - 2));
      // Each step is the length of the path drawn so far.
      for (const s of r.steps) expect(s.path.slice(1).reduce((sum, c, i) => sum + dist[s.path[i]!]![c]!, 0)).toBeCloseTo(s.length, 9);
      if (r.greedyLength > r.length) better++;
    }
    expect(better).toBeGreaterThan(30);
  });

  it('the best trip on a map never crosses itself', () => {
    let seed = 4;
    const int = (lo: number, hi: number) => lo + Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * (hi - lo + 1));
    const side = (p: { x: number; y: number }, q: { x: number; y: number }, r: { x: number; y: number }) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
    for (let k = 0; k < 40; k++) {
      const seen = new Set<string>();
      while (seen.size < 9) seen.add(`${int(0, 50)} ${int(0, 50)}`);
      const r = run([...seen].map((p, i) => `C${i} ${p}`).join('\n'));
      const at = r.tour.map((i) => r.input.points[i]!);
      for (let i = 0; i < 9; i++) for (let j = i + 2; j < 9; j++) {
        if (i === 0 && j === 8) continue;
        const [a, b, c, d] = [at[i]!, at[i + 1]!, at[j]!, at[(j + 1) % 9]!];
        expect(side(a, b, c) * side(a, b, d) === -1 && side(c, d, a) * side(c, d, b) === -1).toBe(false);
      }
    }
  });

  it('steps and counts', () => {
    const r = run('A 0 0\nB 4 3\nC 4 0\nD 0 3');
    expect(r.steps).toHaveLength(5);
    expect(r.steps.slice(1, 4).map((s) => /: (\d+) entries/.exec(s.note)![1])).toEqual(['3', '6', '3']);
    expect(r.steps[4]!.note).toContain('The smallest is 14.');
    expect(run('A 0 0\nB 1 0\nC 0 1').lines[2]).toBe('Trying every trip: (3 − 1)! ÷ 2 = 1 different round trip.');
  });

  it('mistakes', () => {
    expect(error('A 0 0\nB 1 1')).toBe('Write 3 to 9 cities, one on each line.');
    expect(error('A 0 0\nB 1\nC 2 2')).toBe('Line 2 needs a short name and two numbers, such as A 0 3.');
    expect(error('A 0 0\nB 1 5000\nC 2 2')).toBe('Positions must be from −1000 to 1000.');
    expect(error('A 0 0\nA 1 1\nC 2 2')).toBe('There are two cities called A.');
    expect(error('A 0 0\nB 1 1\nC 0 0')).toBe('C is at the same place as another city.');
  });
});
