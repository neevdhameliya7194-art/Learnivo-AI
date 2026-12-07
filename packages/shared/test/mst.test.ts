import { describe, expect, it } from 'vitest';
import { parseGraph } from '../src/graphlab';
import { kruskal, prim } from '../src/mst';

const graph = (text: string) => parseGraph(text).graph!;

describe('minimum spanning trees', () => {
  // CLRS figure 23.1: nine nodes, total weight 37.
  const CLRS = 'A-B 4, A-H 8, B-C 8, B-H 11, C-D 7, C-F 4, C-I 2, D-E 9, D-F 14, E-F 10, F-G 2, G-H 1, G-I 6, H-I 7';
  it('Kruskal on the CLRS graph', () => {
    const r = kruskal(graph(CLRS));
    expect(r.total).toBe(37);
    expect(r.connected).toBe(true);
    expect(r.edges.map((e) => `${e.a}${e.b}${e.w}`)).toEqual(['GH1', 'CI2', 'FG2', 'AB4', 'CF4', 'CD7', 'AH8', 'DE9']);
    expect(r.frames[0]!.note).toMatch(/^Sort the 14 edges by weight: G–H \(1\), C–I \(2\), F–G \(2\)/);
    expect(r.frames[1]!.note).toBe('G–H (1): G and H are in different parts, so take it. 1 of 8 edges.');
    expect(r.sorted.find((s) => s.edge.a === 'G' && s.edge.b === 'I')!.verdict).toBe('cycle');
    expect(r.sorted.at(-1)).toMatchObject({ edge: { a: 'D', b: 'F', w: 14 }, verdict: 'not needed' });
    expect(r.frames.at(-1)!.note).toBe('8 edges join all 9 nodes: the minimum spanning tree weighs 1 + 2 + 2 + 4 + 4 + 7 + 8 + 9 = 37.');
  });
  it('Prim on the CLRS graph from A', () => {
    const r = prim(graph(CLRS), 'A');
    expect(r.total).toBe(37);
    expect(r.frames[1]!.note).toBe('Edges leaving the tree: A–B (4), A–H (8). The cheapest is A–B (4), so B joins the tree.');
    expect(r.frames.at(-1)!.inTree.length).toBe(9);
  });
  it('both agree with each other and with brute force on random graphs', () => {
    let seed = 3;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const ids = ['A', 'B', 'C', 'D', 'E', 'F'];
    for (let t = 0; t < 60; t++) {
      const n = 3 + Math.floor(rnd() * 4);
      const parts: string[] = [];
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (j === i + 1 || rnd() < 0.5) parts.push(`${ids[i]}-${ids[j]} ${1 + Math.floor(rnd() * 20)}`);
      const g = graph(parts.join(', '));
      const k = kruskal(g);
      // Brute force: the cheapest set of n − 1 edges that connects everything.
      const edges = g.edges.map(([a, b], i) => ({ a, b, w: g.weights![i]! }));
      let best = Infinity;
      for (let mask = 0; mask < 1 << edges.length; mask++) {
        const chosen = edges.filter((_, i) => mask & (1 << i));
        if (chosen.length !== n - 1) continue;
        const seen = new Set([ids[0]!]);
        for (let pass = 0; pass < n; pass++) for (const e of chosen) if (seen.has(e.a) !== seen.has(e.b)) (seen.add(e.a), seen.add(e.b));
        if (seen.size === n) best = Math.min(best, chosen.reduce((s, e) => s + e.w, 0));
      }
      expect(k.total).toBe(best);
      for (const start of g.nodes) expect(prim(g, start.id).total).toBe(best);
      expect(k.edges.length).toBe(n - 1);
    }
  });
  it('says so when the graph is not connected', () => {
    const g = graph('A-B 1, C-D 2');
    expect(kruskal(g)).toMatchObject({ connected: false, total: 3 });
    expect(kruskal(g).frames.at(-1)!.note).toMatch(/not connected, so there is no spanning tree/);
    expect(prim(g, 'A').frames.at(-1)!.note).toBe('No edge leaves the tree, but C, D cannot be reached from A: the graph is not connected, so there is no spanning tree.');
  });
});
