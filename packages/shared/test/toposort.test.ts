import { describe, expect, it } from 'vitest';
import { dfsTopo, kahn, kosaraju, parseTopo, type TopoGraph } from '../src/toposort';

const g = (text: string) => parseTopo(text).graph!;
const valid = (graph: TopoGraph, order: string[]) => order.length === graph.nodes.length && graph.edges.every((e) => order.indexOf(e.from) < order.indexOf(e.to));

describe('topological sort', () => {
  const dag = g('5->2, 5->0, 4->0, 4->1, 2->3, 3->1');
  it('Kahn picks the smallest node with in-degree 0', () => {
    const r = kahn(dag);
    expect(r.start).toEqual({ 0: 2, 1: 2, 2: 1, 3: 1, 4: 0, 5: 0 });
    expect(r.order).toEqual(['4', '5', '0', '2', '3', '1']);
    expect(r.steps[0]!.ready).toEqual(['4', '5']);
    expect(r.steps[0]!.indegree).toEqual({ 0: 1, 1: 1, 2: 1, 3: 1, 5: 0 });
    expect(r.steps[0]!.note).toBe('In-degree 0: 4, 5. Take the smallest, 4. Remove its edges to 0, 1.');
    expect(r.unique).toBe(false);
    expect(r.cycle).toBeNull();
    expect(valid(dag, r.order)).toBe(true);
  });
  it('depth-first search gives reverse finishing order', () => {
    const r = dfsTopo(dag);
    expect(r.finished).toEqual(['0', '1', '3', '2', '4', '5']);
    expect(r.order).toEqual(['5', '4', '2', '3', '1', '0']);
    expect(r.times['2']).toEqual({ d: 5, f: 8 });
    expect(valid(dag, r.order!)).toBe(true);
  });
  it('a chain has exactly one order', () => {
    const r = kahn(g('A->B, B->C, A->C, C->D'));
    expect(r.order).toEqual(['A', 'B', 'C', 'D']);
    expect(r.unique).toBe(true);
  });
  it('a cycle is reported by both methods', () => {
    const c = g('A->B, B->C, C->D, D->B, D->E');
    const k = kahn(c);
    expect(k.order).toEqual(['A']);
    expect(k.stuck).toEqual(['B', 'C', 'D', 'E']);
    expect(k.cycle).toEqual(['B', 'C', 'D', 'B']);
    expect(k.unique).toBe(false);
    const d = dfsTopo(c);
    expect(d.order).toBeNull();
    expect(d.cycle).toEqual(['B', 'C', 'D', 'B']);
  });
  it('random graphs: orders are valid exactly when there is no cycle', () => {
    let seed = 11;
    const rnd = (n: number) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
    let cyclic = 0;
    for (let i = 0; i < 300; i++) {
      const n = 3 + rnd(6);
      const edges = new Set<string>();
      for (let e = 0; e < n + rnd(n); e++) {
        const [a, b] = [rnd(n), rnd(n)];
        if (a !== b) edges.add(`${a}->${b}`);
      }
      if (!edges.size) continue;
      const graph = g([...edges].join(','));
      const k = kahn(graph);
      const d = dfsTopo(graph);
      const s = kosaraju(graph);
      expect(k.cycle === null).toBe(d.cycle === null);
      expect(s.acyclic).toBe(k.cycle === null);
      if (k.cycle) {
        cyclic++;
        for (const c of [k.cycle, d.cycle!]) {
          expect(c[0]).toBe(c[c.length - 1]);
          for (let j = 0; j + 1 < c.length; j++) expect(edges.has(`${c[j]}->${c[j + 1]}`)).toBe(true);
        }
      } else {
        expect(valid(graph, k.order)).toBe(true);
        expect(valid(graph, d.order!)).toBe(true);
      }
      // Components against plain reachability.
      const reach = (from: string) => {
        const seen = new Set([from]);
        const todo = [from];
        while (todo.length) {
          const u = todo.pop()!;
          for (const e of graph.edges) if (e.from === u && !seen.has(e.to)) seen.add(e.to), todo.push(e.to);
        }
        return seen;
      };
      const R = Object.fromEntries(graph.nodes.map((x) => [x, reach(x)]));
      expect(s.components.flat().sort()).toEqual([...graph.nodes].sort());
      for (const a of graph.nodes) for (const b of graph.nodes) {
        const same = s.components.some((c) => c.includes(a) && c.includes(b));
        expect(same).toBe(R[a]!.has(b) && R[b]!.has(a));
      }
    }
    expect(cyclic).toBeGreaterThan(30);
  });
});

describe('strongly connected components', () => {
  it('two triangles joined one way', () => {
    const r = kosaraju(g('A->B, B->C, C->A, B->D, D->E, E->F, F->D'));
    expect(r.finished).toEqual(['C', 'F', 'E', 'D', 'B', 'A']);
    expect(r.components).toEqual([['A', 'B', 'C'], ['D', 'E', 'F']]);
    expect(r.acyclic).toBe(false);
    expect(r.steps).toHaveLength(4);
  });
  it('a graph with no cycle has one component per node', () => {
    const r = kosaraju(g('A->B, B->C'));
    expect(r.components).toEqual([['A'], ['B'], ['C']]);
    expect(r.acyclic).toBe(true);
  });
});

describe('reading a graph', () => {
  it('accepts several arrow styles and lone nodes', () => {
    expect(parseTopo('a>b; B→c\nc d, z').graph).toEqual({ nodes: ['A', 'B', 'C', 'D', 'Z'], edges: [{ from: 'A', to: 'B' }, { from: 'B', to: 'C' }, { from: 'C', to: 'D' }] });
    expect(parseTopo('10->2, 2->1').graph!.nodes).toEqual(['1', '2', '10']);
  });
  it('rejects mistakes', () => {
    expect(parseTopo('').error).toContain('at least one edge');
    expect(parseTopo('A').error).toContain('at least one edge');
    expect(parseTopo('A->A').error).toContain('itself');
    expect(parseTopo('A->B, a>b').error).toBe('A->B is listed twice.');
    expect(parseTopo('A->B 3').error).toContain('is not an edge');
    expect(parseTopo('A>B,C>D,E>F,G>H,I>J,K>L').error).toContain('at most 10 nodes');
  });
});
