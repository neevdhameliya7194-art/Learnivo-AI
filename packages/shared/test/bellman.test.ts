import { describe, expect, it } from 'vitest';
import { bellmanFord, bellmanPath, distanceVector, type DvResult } from '../src/bellman';
import { floydWarshall, parseDirected } from '../src/floyd';

const g = (text: string, twoWay = false) => parseDirected(text, twoWay).graph!;

describe('Bellman–Ford', () => {
  it('a graph with negative edges (CLRS style)', () => {
    const r = bellmanFord(g('S->T 6, S->Y 7, T->X 5, T->Y 8, T->Z -4, X->T -2, Y->X -3, Y->Z 9, Z->S 2, Z->X 7'), 'S');
    expect(r.nodes).toEqual(['S', 'T', 'X', 'Y', 'Z']);
    expect(r.dist).toEqual([0, 2, 4, 7, -2]);
    expect(bellmanPath(r, 'Z')).toEqual(['S', 'Y', 'X', 'T', 'Z']);
    expect(r.negativeCycle).toBeNull();
    expect(r.passes[0]!.updates[0]).toBe('S->T: 0 + 6 = 6, better than ∞, so d(T) = 6.');
  });
  it('stops early when a pass changes nothing', () => {
    const r = bellmanFord(g('A->B 1, B->C 1, C->D 1'), 'A');
    expect(r.passes).toHaveLength(2);
    expect(r.stoppedEarly).toBe(true);
    expect(r.dist).toEqual([0, 1, 2, 3]);
  });
  it('finds a negative cycle and leaves unreachable nodes at infinity', () => {
    const r = bellmanFord(g('A->B 1, B->C -3, C->B 1, D->A 2'), 'A');
    expect(r.negativeCycle).not.toBeNull();
    expect(bellmanPath(r, 'C')).toBeNull();
    const ok = bellmanFord(g('A->B 1, D->A 2'), 'A');
    expect(ok.dist[2]).toBe(Infinity);
    expect(bellmanPath(ok, 'D')).toBeNull();
  });
  it('random graphs agree with Floyd–Warshall', () => {
    let seed = 3;
    const rnd = (n: number) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
    for (let t = 0; t < 300; t++) {
      const names = ['A', 'B', 'C', 'D', 'E', 'F'].slice(0, 3 + rnd(4));
      const edges = new Map<string, number>();
      for (let k = 0; k < names.length * 2; k++) {
        const [a, b] = [names[rnd(names.length)]!, names[rnd(names.length)]!];
        if (a !== b) edges.set(`${a}->${b}`, rnd(12) - 3);
      }
      if (!edges.size) continue;
      const graph = g([...edges].map(([e, w]) => `${e} ${w}`).join(', '));
      const fw = floydWarshall(graph);
      const src = graph.nodes[0]!;
      const r = bellmanFord(graph, src);
      // A negative cycle reachable from the source shows up in Floyd as a negative diagonal reachable from it.
      const reachableNeg = graph.nodes.some((_, i) => fw.dist[0]![i]! < Infinity && fw.dist[i]![i]! < 0);
      expect(r.negativeCycle !== null).toBe(reachableNeg);
      if (!reachableNeg) expect(r.dist).toEqual(fw.dist[0]);
    }
  });
});

describe('distance-vector routing', () => {
  it('four routers converge in two rounds', () => {
    const r = distanceVector(g('A-B 1, B-C 2, C-D 1, A-D 7', true)) as DvResult;
    expect(r.rounds[0]!.tables[0]).toEqual([0, 1, Infinity, 7]);
    expect(r.rounds[1]!.tables[0]).toEqual([0, 1, 3, 7]);
    expect(r.rounds[2]!.tables[0]).toEqual([0, 1, 3, 4]);
    expect(r.converged).toBe(2);
    expect(r.rounds[2]!.hops[0]![3]).toBe(1);
    expect(r.rounds[2]!.changes).toContain('A to D: 7 → 4 via B (1 + 3).');
  });
  it('final tables equal the true shortest paths', () => {
    let seed = 9;
    const rnd = (n: number) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
    for (let t = 0; t < 200; t++) {
      const names = ['A', 'B', 'C', 'D', 'E', 'F'].slice(0, 3 + rnd(4));
      const edges = new Map<string, number>();
      for (let k = 0; k < names.length + rnd(names.length); k++) {
        const [a, b] = [names[rnd(names.length)]!, names[rnd(names.length)]!];
        if (a !== b && !edges.has(`${b}-${a}`)) edges.set(`${a}-${b}`, 1 + rnd(9));
      }
      if (!edges.size) continue;
      const graph = g([...edges].map(([e, w]) => `${e} ${w}`).join(', '), true);
      const r = distanceVector(graph) as DvResult;
      expect(r.rounds[r.rounds.length - 1]!.tables).toEqual(floydWarshall(graph).dist);
      expect(r.converged).toBeLessThanOrEqual(graph.nodes.length - 1);
    }
  });
  it('rejects a non-positive cost', () => {
    expect(distanceVector(g('A-B 0', true))).toEqual({ error: 'Link costs in distance-vector routing must be positive.' });
  });
});
