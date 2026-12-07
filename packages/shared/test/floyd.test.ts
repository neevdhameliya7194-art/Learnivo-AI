import { describe, expect, it } from 'vitest';
import { floydPath, floydWarshall, parseDirected, showDist, transitiveClosure } from '../src/floyd';

const run = (text: string, twoWay = false) => floydWarshall(parseDirected(text, twoWay).graph!);

describe('Floyd–Warshall', () => {
  // CLRS figure 25.1, nodes 1..5.
  const CLRS = '1->2 3, 1->3 8, 1->5 -4, 2->4 1, 2->5 7, 3->2 4, 4->1 2, 4->3 -5, 5->4 6';
  it('the CLRS graph', () => {
    const r = run(CLRS);
    expect(r.dist).toEqual([
      [0, 1, -3, 2, -4],
      [3, 0, -4, 1, -1],
      [7, 4, 0, 5, 3],
      [2, -1, -5, 0, -2],
      [8, 5, 1, 6, 0],
    ]);
    expect(r.negativeCycle).toBe(false);
    expect(r.stages).toHaveLength(6);
    expect(r.stages[1]!.updates).toEqual(['4 to 2: 2 + 3 = 5 through 1, better than ∞.', '4 to 5: 2 + −4 = −2 through 1, better than ∞.']);
    expect(r.stages[1]!.changed).toEqual([[3, 1], [3, 4]]);
    expect(floydPath(r, '1', '3')).toEqual(['1', '5', '4', '3']);
    expect(floydPath(r, '3', '1')).toEqual(['3', '2', '4', '1']);
  });
  it('matches Bellman–Ford from every source on random graphs', () => {
    let seed = 13;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const ids = ['A', 'B', 'C', 'D', 'E', 'F'];
    for (let t = 0; t < 60; t++) {
      const n = 3 + Math.floor(rnd() * 4);
      const parts: string[] = [];
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i !== j && rnd() < 0.45) parts.push(`${ids[i]}->${ids[j]} ${1 + Math.floor(rnd() * 15)}`);
      if (!parts.length) parts.push('A->B 1');
      const g = parseDirected(parts.join(', ')).graph!;
      const r = floydWarshall(g);
      for (const s of g.nodes) {
        const dist = new Map(g.nodes.map((v) => [v, v === s ? 0 : Infinity]));
        for (let pass = 0; pass < g.nodes.length; pass++) for (const e of g.edges) if (dist.get(e.from)! + e.w < dist.get(e.to)!) dist.set(e.to, dist.get(e.from)! + e.w);
        expect(r.dist[g.nodes.indexOf(s)]).toEqual(g.nodes.map((v) => dist.get(v)));
        // Every reported path has the reported length.
        for (const v of g.nodes) {
          const p = floydPath(r, s, v);
          if (dist.get(v) === Infinity) expect(p).toBeNull();
          else expect(p!.slice(1).reduce((sum, x, i) => sum + g.edges.find((e) => e.from === p![i] && e.to === x)!.w, 0)).toBe(dist.get(v));
        }
      }
    }
  });
  it('detects a negative cycle', () => {
    const r = run('A->B 1, B->C -3, C->A 1');
    expect(r.negativeCycle).toBe(true);
    expect(floydPath(r, 'A', 'C')).toBeNull();
  });
  it('two-way edges, unreachable nodes and formatting', () => {
    const r = run('A-B 4, B-C 1, A-C 7', true);
    expect(r.dist).toEqual([[0, 4, 5], [4, 0, 1], [5, 1, 0]]);
    const one = run('A->B 2, C->B 1');
    expect(one.dist[0]).toEqual([0, 2, Infinity]);
    expect(floydPath(one, 'A', 'C')).toBeNull();
    expect([showDist(Infinity), showDist(-4), showDist(7)]).toEqual(['∞', '−4', '7']);
  });
  it('transitive closure: a chain, a cycle, and depth-first search on 80 random graphs', () => {
    const chain = transitiveClosure(parseDirected('A->B 1, B->C 1').graph!);
    expect(chain.reach).toEqual([[false, true, true], [false, false, true], [false, false, false]]);
    expect(chain.added).toEqual(['A to C']);
    expect(chain.stronglyConnected).toBe(false);
    const cycle = transitiveClosure(parseDirected('A->B 1, B->C -3, C->A 1').graph!);
    expect(cycle.reach.flat().every(Boolean)).toBe(true);
    expect(cycle.stronglyConnected).toBe(true);
    expect(cycle.added).toContain('A back to itself');
    let seed = 99;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    for (let t = 0; t < 80; t++) {
      const n = 2 + Math.floor(rnd() * 5);
      const nodes = 'ABCDEF'.slice(0, n).split('');
      const edges: { from: string; to: string; w: number }[] = [];
      for (const a of nodes) for (const b of nodes) if (a !== b && rnd() < 0.3) edges.push({ from: a, to: b, w: 1 });
      const got = transitiveClosure({ nodes, edges }).reach;
      for (let i = 0; i < n; i++) {
        const seen = new Set<string>();
        const stack = edges.filter((e) => e.from === nodes[i]).map((e) => e.to);
        while (stack.length) {
          const x = stack.pop()!;
          if (seen.has(x)) continue;
          seen.add(x);
          for (const e of edges) if (e.from === x) stack.push(e.to);
        }
        expect(got[i]).toEqual(nodes.map((x) => seen.has(x)));
      }
    }
  });
  it('explains input mistakes', () => {
    expect(parseDirected('').error).toBe('Type at least one edge, like A->B 3.');
    expect(parseDirected('A->B').error).toBe('"A->B" is not an edge with a whole-number weight. Write it like A->B 3.');
    expect(parseDirected('A->A 2').error).toMatch(/joins a node to itself/);
    expect(parseDirected('A->B 2, A->B 3').error).toBe('A->B is listed twice.');
    expect(parseDirected('A->B 2, B->A 3', true).error).toMatch(/two-way edges on/);
    expect(parseDirected('A->B 1, C->D 1, E->F 1, G->A 1').error).toMatch(/at most 6 nodes/);
    expect(parseDirected('A→B −2, B>C 3').graph!.edges).toEqual([{ from: 'A', to: 'B', w: -2 }, { from: 'B', to: 'C', w: 3 }]);
  });
});
