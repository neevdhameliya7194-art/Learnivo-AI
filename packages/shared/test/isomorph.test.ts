import { describe, expect, it } from 'vitest';
import { isomorphisms, parseIsomorphism, solveIsomorphism } from '../src/isomorph';
import type { SimpleGraph } from '../src/graphprops';

const run = (g: string, h: string) => {
  const p = parseIsomorphism(g, h);
  if (!p.values) throw new Error(p.error);
  return solveIsomorphism(p.values);
};

/** Count bijections that keep adjacency by trying all n! permutations. */
function brute(g: SimpleGraph, h: SimpleGraph): number {
  const n = g.vertices.length;
  if (n !== h.vertices.length) return 0;
  const key = (a: number, b: number) => `${Math.min(a, b)}|${Math.max(a, b)}`;
  const eh = new Set(h.edges.map(([a, b]) => key(a, b)));
  let count = 0;
  const perm = (p: number[], rest: number[]) => {
    if (!rest.length) {
      if (g.edges.length === h.edges.length && g.edges.every(([a, b]) => eh.has(key(p[a]!, p[b]!)))) count++;
      return;
    }
    for (const [i, x] of rest.entries()) perm([...p, x], [...rest.slice(0, i), ...rest.slice(i + 1)]);
  };
  perm([], Array.from({ length: n }, (_, i) => i));
  return count;
}

describe('Graph isomorphism', () => {
  it('finds a relabelling of a 4-cycle and all 8 isomorphisms', () => {
    const r = run('A-B, B-C, C-D, D-A', '1-3, 3-2, 2-4, 4-1');
    expect(r.answer).toBe('G and H are isomorphic: A→1, B→3, C→2, D→4 keeps every edge. There are 8 isomorphisms in all.');
    expect(r.edgeCheck.every((e) => e.ok)).toBe(true);
    expect(r.pairings).toBe(24);
  });

  it('stops at the first invariant that differs', () => {
    expect(run('A-B, B-C, C-D', '1-2, 1-3, 1-4').answer).toBe('G and H are not isomorphic: their degree sequences differ (2, 2, 1, 1 against 3, 1, 1, 1).');
    expect(run('A-B,B-C,C-A,D-E,E-F,F-D,A-D,B-E,C-F', '1-4,1-5,1-6,2-4,2-5,2-6,3-4,3-5,3-6').answer).toBe('G and H are not isomorphic: they have different numbers of triangles (2 against 0).');
    expect(run('A-B, C', '1-2').answer).toBe('G and H are not isomorphic: they have different numbers of vertices (3 against 2).');
    expect(run('A-B, B-C, C-A, D', '1-2, 2-3, 3-4, 1-4').differs).toBe('Edges');
    expect(run('A-B, C-D', '1-2, 2-3, 4').differs).toBe('Degree sequence');
    expect(run('A-B, B-C, C-A, D-E, E-F, F-D', '1-2, 2-3, 3-4, 4-5, 5-6, 6-1').answer).toBe('G and H are not isomorphic: they have different numbers of connected components (2 against 1).');
  });

  it('can prove non-isomorphism when every invariant agrees', () => {
    const r = run('A-B, B-C, C-D, D-A, A-E, B-F', '1-2, 2-3, 3-4, 4-1, 1-5, 3-6');
    expect(r.invariants.every((i) => i.same)).toBe(true);
    expect(r.answer).toBe('G and H are not isomorphic, even though every invariant agrees: none of the 8 pairings that match degrees keeps every edge.');
    expect(r.count).toBe(0);
  });

  it('matches brute force on random graphs and their shuffled copies', () => {
    let seed = 5;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 120; t++) {
      const n = 3 + Math.floor(rnd() * 4);
      const pairs: [number, number][] = [];
      for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) if (rnd() < 0.45) pairs.push([a, b]);
      const g: SimpleGraph = { vertices: Array.from({ length: n }, (_, i) => String.fromCharCode(65 + i)), edges: pairs };
      const shuffle = Array.from({ length: n }, (_, i) => i).sort(() => rnd() - 0.5);
      const h: SimpleGraph = { vertices: Array.from({ length: n }, (_, i) => String(i + 1)), edges: pairs.map(([a, b]) => [Math.min(shuffle[a]!, shuffle[b]!), Math.max(shuffle[a]!, shuffle[b]!)] as [number, number]) };
      const r = solveIsomorphism({ g, h });
      expect(r.isomorphic).toBe(true);
      expect(r.count).toBe(brute(g, h));
      expect(r.count).toBe(isomorphisms(g, g).length);
      // Move one edge: the result must agree with brute force either way.
      if (pairs.length && pairs.length < (n * (n - 1)) / 2) {
        const free: [number, number][] = [];
        for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) if (!pairs.some(([p, q]) => p === a && q === b)) free.push([a, b]);
        const moved: SimpleGraph = { vertices: h.vertices, edges: [...pairs.slice(1), free[0]!] };
        const m = solveIsomorphism({ g, h: moved });
        expect(m.count).toBe(brute(g, moved));
        expect(m.isomorphic).toBe(m.count > 0);
      }
    }
  });

  it('rejects bad input with friendly messages', () => {
    expect(parseIsomorphism('', '1-2').error).toBe('Graph G: Type the edges, like A-B, B-C, C-A.');
    expect(parseIsomorphism('A-B', '1-1').error).toBe('Graph H: 1-1 joins a vertex to itself. A simple graph has no loops.');
    expect(parseIsomorphism('A-B, A-B', '1-2').error).toBe('Graph G: A-B is listed twice. A simple graph has no repeated edges.');
    expect(parseIsomorphism('A-B, B-C, C-D, D-E, E-F, F-G, G-H, H-I', '1-2').error).toBe('Use at most 8 vertices in each graph.');
    expect(parseIsomorphism('A-B', '1=2').error).toBe('Graph H: "1=2" is not an edge. Write it like A-B.');
  });
});
