import { describe, expect, it } from 'vitest';
import { parseHavel, solveHavel } from '../src/havel';

const run = (t: string) => {
  const p = parseHavel(t);
  if (!p.values) throw new Error(p.error);
  return solveHavel(p.values);
};

// Every degree sequence (sorted) of a simple graph on n vertices, by listing all 2^(n(n−1)/2) graphs.
function allGraphic(n: number): Set<string> {
  const pairs: [number, number][] = [];
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) pairs.push([i, j]);
  const out = new Set<string>();
  for (let mask = 0; mask < 1 << pairs.length; mask++) {
    const d = new Array<number>(n).fill(0);
    pairs.forEach(([a, b], k) => {
      if (mask & (1 << k)) {
        d[a]!++;
        d[b]!++;
      }
    });
    out.add(d.sort((x, y) => y - x).join(','));
  }
  return out;
}

describe('Havel–Hakimi graphic sequences', () => {
  it('3 3 2 2 1 1 is graphic, step by step', () => {
    const r = run('3 3 2 2 1 1');
    expect(r.graphic).toBe(true);
    expect(r.steps.map((s) => s.sortedAfter.join(','))).toEqual(['2,1,1,1,1', '1,1,0,0', '0,0,0']);
    expect(r.steps[0]!.note).toBe('Take v1 (degree 3) and join it to v2, v3, v4, the 3 vertices with the next largest degrees; each loses 1. Left: 2, 1, 1, 1, 1.');
    expect(r.edges.length).toBe(6);
    expect(r.answer).toBe('Graphic: 3, 3, 2, 2, 1, 1 is the degree sequence of a simple graph with 6 vertices and 6 edges.');
  });

  it('fails clearly: odd total, too few vertices left, and a degree too large', () => {
    expect(run('3 3 3').answer).toBe('Not graphic: The degrees add up to 9, an odd number, but every edge adds 2 to the total (handshake lemma).');
    const r = run('4 4 4 1 1');
    expect(r.graphic).toBe(false);
    expect(r.steps.at(-1)!.note).toBe('Take v2 (degree 3): v2 still needs 3 neighbours, but only 1 other vertex has degree left. Not graphic.');
    expect(run('5 1 1 1 1 1').graphic).toBe(true);
    expect(run('5 2 1 1 1 0').answer).toBe('Not graphic: v1 still needs 5 neighbours, but only 4 other vertices have degree left.');
    expect(run('0 0 0').answer).toBe('Graphic: 0, 0, 0 is the degree sequence of a simple graph with 3 vertices and 0 edges.');
  });

  it('agrees with listing every graph on up to 6 vertices, and the graph built has the right degrees', () => {
    let seed = 3;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const known = new Map<number, Set<string>>();
    let yes = 0;
    for (let t = 0; t < 300; t++) {
      const n = 2 + Math.floor(rnd() * 5);
      const d = Array.from({ length: n }, () => Math.floor(rnd() * n));
      if (!known.has(n)) known.set(n, allGraphic(n));
      const r = solveHavel({ degrees: d });
      const expected = known.get(n)!.has([...d].sort((a, b) => b - a).join(','));
      expect(r.graphic).toBe(expected);
      expect(r.erdosGallai.every((x) => x.ok) && d.reduce((a, b) => a + b, 0) % 2 === 0).toBe(expected);
      if (r.graphic) {
        yes++;
        const got = new Array<number>(n).fill(0);
        const seen = new Set<string>();
        for (const [a, b] of r.edges) {
          expect(a).not.toBe(b);
          const key = `${Math.min(a, b)}-${Math.max(a, b)}`;
          expect(seen.has(key)).toBe(false);
          seen.add(key);
          got[a]!++;
          got[b]!++;
        }
        expect(got).toEqual(d);
      }
    }
    expect(yes).toBeGreaterThan(30);
  });

  it('clear mistakes', () => {
    expect(parseHavel('  ').error).toBe('Type the degrees, such as 3 3 2 2 1 1.');
    expect(parseHavel('1 2 x').error).toBe('"x" is not a whole number.');
    expect(parseHavel('2 -1').error).toBe('A degree cannot be negative.');
    expect(parseHavel('10 1').error).toBe('Keep each degree at most 9.');
    expect(parseHavel('1 1 1 1 1 1 1 1 1 1 1').error).toBe('Use at most 10 vertices.');
  });
});
