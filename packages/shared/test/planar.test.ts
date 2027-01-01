import { describe, expect, it } from 'vitest';
import { graphProps } from '../src/graphprops';
import { parsePlanar, shortestCycle, solvePlanar } from '../src/planar';

const run = (text: string) => {
  const p = parsePlanar(text);
  if (!p.values) throw new Error(p.error);
  return solvePlanar(p.values);
};

const K5 = '1-2, 1-3, 1-4, 1-5, 2-3, 2-4, 2-5, 3-4, 3-5, 4-5';
const K33 = 'A-X, A-Y, A-Z, B-X, B-Y, B-Z, C-X, C-Y, C-Z';
const PETERSEN = '0-1, 1-2, 2-3, 3-4, 4-0, 0-5, 1-6, 2-7, 3-8, 4-9, 5-7, 7-9, 9-6, 6-8, 8-5';
const CUBE = 'A-B, B-C, C-D, D-A, E-F, F-G, G-H, H-E, A-E, B-F, C-G, D-H';

/** Girth by trying every simple path (fine for tiny graphs). */
function bruteGirth(n: number, edges: [number, number][]): number | null {
  const adj = Array.from({ length: n }, () => new Set<number>());
  for (const [a, b] of edges) {
    adj[a]!.add(b);
    adj[b]!.add(a);
  }
  let best: number | null = null;
  const dfs = (start: number, u: number, seen: Set<number>, len: number) => {
    for (const w of adj[u]!) {
      if (w === start && len >= 3) best = best === null ? len : Math.min(best, len);
      if (!seen.has(w) && w > start) {
        seen.add(w);
        dfs(start, w, seen, len + 1);
        seen.delete(w);
      }
    }
  };
  for (let s = 0; s < n; s++) dfs(s, s, new Set([s]), 1);
  return best;
}

describe("Euler's formula and planar graphs", () => {
  it('K5 breaks E ≤ 3V − 6', () => {
    const r = run(K5);
    expect([r.v, r.e, r.c, r.girth]).toEqual([5, 10, 1, 3]);
    expect(r.tests).toEqual([{ name: 'Every face has at least 3 edges', bound: 9, formula: '3V − 6 = 9', holds: false }]);
    expect(r.verdict).toBe('not planar');
    expect(r.answer).toBe('Not planar: E = 10 is more than 3V − 6 = 9.');
  });

  it('K3,3 passes 3V − 6 but breaks the triangle-free bound 2V − 4', () => {
    const r = run(K33);
    expect(r.girth).toBe(4);
    expect(r.tests.map((t) => [t.formula, t.holds])).toEqual([
      ['3V − 6 = 12', true],
      ['2V − 4 = 8', false],
    ]);
    expect(r.answer).toBe('Not planar: E = 9 is more than 2V − 4 = 8, the most a planar graph of girth 4 can have.');
  });

  it('the Petersen graph has girth 5 and breaks 5(V − 2)/3', () => {
    const r = run(PETERSEN);
    expect([r.v, r.e, r.girth]).toEqual([10, 15, 5]);
    expect(r.tests[1]).toMatchObject({ formula: '5(V − 2)/3 = 13.33', holds: false });
    expect(r.verdict).toBe('not planar');
  });

  it('the cube passes and has 6 faces of length 4', () => {
    const r = run(CUBE);
    expect([r.v, r.e, r.c, r.girth, r.faces, r.meanFace]).toEqual([8, 12, 1, 4, 6, 4]);
    expect(r.verdict).toBe('unknown');
    expect(r.answer).toBe('Passes the Euler tests (E = 12 ≤ 2V − 4 = 12), so they cannot rule it out. If it is planar, every drawing has F = E − V + C + 1 = 6 faces.');
  });

  it('K4 is planar because it has only 4 vertices; a forest is planar with one face', () => {
    const k4 = run('A-B, A-C, A-D, B-C, B-D, C-D');
    expect(k4.verdict).toBe('planar');
    expect(k4.faces).toBe(4);
    expect(k4.answer).toBe('Planar: every graph on 4 or fewer vertices is planar, so it has F = E − V + C + 1 = 4 faces.');
    const tree = run('A-B, A-C, B-D, B-E, F-G');
    expect([tree.c, tree.girth, tree.faces, tree.verdict]).toEqual([2, null, 1, 'planar']);
    expect(tree.answer).toBe('Planar: a forest has no cycles, so any drawing has F = E − V + C + 1 = 1 face.');
  });

  it('K3,3 with a pendant vertex passes every bound yet is not planar (the limit of the tests)', () => {
    const r = run(`${K33}, C-D`);
    expect(r.tests.every((t) => t.holds)).toBe(true);
    expect(r.verdict).toBe('unknown');
  });

  it('two components: F = E − V + C + 1', () => {
    const r = run('A-B, B-C, C-A, D-E, E-F, F-D');
    expect([r.v, r.e, r.c, r.faces]).toEqual([6, 6, 2, 3]);
  });

  it('girth, cycle and components agree with brute force on random graphs', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 150; t++) {
      const n = 3 + Math.floor(rnd() * 6);
      const p = 0.15 + rnd() * 0.6;
      const pairs: string[] = [];
      for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) if (rnd() < p) pairs.push(`${a}-${b}`);
      if (!pairs.length) continue;
      const parsed = parsePlanar(pairs.join(', '));
      const g = parsed.values!;
      const r = solvePlanar(g);
      expect(r.girth).toBe(bruteGirth(g.vertices.length, g.edges));
      expect(r.c).toBe(graphProps(g).components.length);
      if (r.cycle) {
        expect(new Set(r.cycle).size).toBe(r.cycle.length);
        const has = (x: string, y: string) => g.edges.some(([a, b]) => (g.vertices[a] === x && g.vertices[b] === y) || (g.vertices[a] === y && g.vertices[b] === x));
        r.cycle.forEach((x, i) => expect(has(x, r.cycle![(i + 1) % r.cycle!.length]!)).toBe(true));
      }
      // Euler: a failed bound is never claimed for a graph on at most 4 vertices.
      if (g.vertices.length <= 4) expect(r.verdict).not.toBe('not planar');
    }
    expect(shortestCycle(3, [[0, 1], [1, 2]])).toBeNull();
  });

  it('clear mistakes', () => {
    expect(parsePlanar('').error).toBe('Type the edges, like A-B, B-C, C-A.');
    expect(parsePlanar('A, B').error).toBe('Add at least one edge, like A-B.');
    expect(parsePlanar('A-A').error).toBe('A-A joins a vertex to itself. A simple graph has no loops.');
    expect(parsePlanar('A-B, B-A').error).toBe('B-A is listed twice. A simple graph has no repeated edges.');
    expect(parsePlanar('A=B').error).toBe('"A=B" is not an edge. Write it like A-B.');
  });
});
