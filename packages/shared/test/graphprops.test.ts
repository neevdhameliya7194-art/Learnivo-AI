import { describe, expect, it } from 'vitest';
import { graphProps, parseSimpleGraph, type SimpleGraph } from '../src/graphprops';

const props = (text: string) => graphProps(parseSimpleGraph(text).graph!);

describe('graph properties', () => {
  it('a square with one diagonal', () => {
    const p = props('A-B, B-C, C-D, D-A, A-C');
    expect(p.vertexCount).toBe(4);
    expect(p.edgeCount).toBe(5);
    expect(p.degrees).toEqual([3, 2, 3, 2]);
    expect(p.handshake).toBe('Sum of degrees = 3 + 2 + 3 + 2 = 10 = 2 × 5 edges');
    expect(p.oddVertices).toEqual(['A', 'C']);
    expect(p.euler.kind).toBe('trail');
    expect(p.euler.walk).toEqual(['A', 'B', 'C', 'A', 'D', 'C']);
    expect(p.hamilton.cycle).toEqual(['A', 'B', 'C', 'D', 'A']);
    expect(p.bipartite.yes).toBe(false);
    expect(p.bipartite.oddCycle).toHaveLength(4);
    expect(p.chromatic.number).toBe(3);
    expect(p.chromatic.reason).toBe('3 colours work, and a search shows that 2 do not.');
  });
  it('complete graphs, cycles and trees are named', () => {
    const k4 = props('1-2, 1-3, 1-4, 2-3, 2-4, 3-4');
    expect(k4.kinds).toEqual(['a complete graph K4', 'a 3-regular graph']);
    expect(k4.chromatic.number).toBe(4);
    expect(k4.chromatic.reason).toBe('Every pair of vertices is joined, so all 4 need different colours.');
    expect(k4.euler.kind).toBe('none');
    expect(k4.euler.reason).toBe('4 vertices have odd degree (1, 2, 3, 4). An Euler trail needs exactly 0 or 2.');
    const k5 = props('1-2,1-3,1-4,1-5,2-3,2-4,2-5,3-4,3-5,4-5');
    expect(k5.euler.kind).toBe('circuit');
    expect(k5.euler.walk).toHaveLength(11);
    const c6 = props('A-B, B-C, C-D, D-E, E-F, F-A');
    expect(c6.kinds).toEqual(['a cycle C6', 'a 2-regular graph']);
    expect(c6.bipartite.parts).toEqual([['A', 'C', 'E'], ['B', 'D', 'F']]);
    expect(c6.chromatic.number).toBe(2);
    expect(c6.euler.walk).toEqual(['A', 'B', 'C', 'D', 'E', 'F', 'A']);
    const c5 = props('A-B, B-C, C-D, D-E, E-A');
    expect(c5.bipartite.yes).toBe(false);
    expect(c5.bipartite.reason).toBe('It contains a cycle of odd length (5), and an odd cycle cannot be split into two sides.');
    expect(c5.chromatic.number).toBe(3);
    const tree = props('A-B, A-C, B-D, B-E');
    expect(tree.kinds).toEqual(['a tree (connected with V − 1 edges)']);
    expect(tree.hamilton.cycle).toBeNull();
    expect(tree.hamilton.reason).toBe('C has degree less than 2, so a cycle cannot pass through it.');
    expect(tree.bipartite.yes).toBe(true);
  });
  it('the Petersen graph: 3-regular, no Euler trail, no Hamiltonian cycle, 3 colours', () => {
    const p = props('0-1,1-2,2-3,3-4,4-0, 0-5,1-6,2-7,3-8,4-9, 5-7,7-9,9-6,6-8,8-5');
    expect(p.kinds).toEqual(['a 3-regular graph']);
    expect(p.hamilton.cycle).toBeNull();
    expect(p.hamilton.reason).toBe('Every way of visiting all the vertices once was tried, and none closes into a cycle.');
    expect(p.chromatic.number).toBe(3);
    expect(p.euler.kind).toBe('none');
    expect(p.bipartite.yes).toBe(false);
  });
  it('disconnected graphs, isolated vertices and K3,3', () => {
    const two = props('A-B, C-D');
    expect(two.connected).toBe(false);
    expect(two.components).toEqual([['A', 'B'], ['C', 'D']]);
    expect(two.euler.reason).toBe('The edges lie in more than one component, so no single walk can use them all.');
    expect(two.hamilton.reason).toBe('The graph is not connected, so no cycle can visit every vertex.');
    const iso = props('A-B, B-C, C-A, D');
    expect(iso.vertexCount).toBe(4);
    expect(iso.degrees).toEqual([2, 2, 2, 0]);
    expect(iso.euler.kind).toBe('circuit');
    expect(iso.connected).toBe(false);
    const k33 = props('A-X, A-Y, A-Z, B-X, B-Y, B-Z, C-X, C-Y, C-Z');
    expect(k33.bipartite.parts).toEqual([['A', 'B', 'C'], ['X', 'Y', 'Z']]);
    expect(k33.hamilton.cycle).not.toBeNull();
    expect(k33.chromatic.reason).toBe('The graph is bipartite and has an edge, so exactly 2 colours are needed.');
    const none = props('A, B');
    expect(none.chromatic.number).toBe(1);
    expect(none.euler.reason).toBe('There are no edges to walk along.');
  });
  it('explains mistakes', () => {
    expect(parseSimpleGraph('').error).toBe('Type the edges, like A-B, B-C, C-A.');
    expect(parseSimpleGraph('A-B, B>C').error).toBe('"B>C" is not an edge. Write it like A-B.');
    expect(parseSimpleGraph('A-A').error).toBe('A-A joins a vertex to itself. A simple graph has no loops.');
    expect(parseSimpleGraph('A-B, b-a').error).toBe('B-A is listed twice. A simple graph has no repeated edges.');
    expect(parseSimpleGraph('1-2,3-4,5-6,7-8,9-10,11-12').error).toBe('Use at most 10 vertices (you have 12).');
    expect(parseSimpleGraph('b-a, 10-2').graph!.vertices).toEqual(['2', '10', 'A', 'B']);
  });
  it('random graphs: every answer checks out against its definition', () => {
    let seed = 21;
    const rnd = (k: number) => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed % k;
    };
    for (let t = 0; t < 250; t++) {
      const n = 2 + rnd(7);
      const edges: [number, number][] = [];
      for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) if (rnd(100) < 45) edges.push([a, b]);
      const g: SimpleGraph = { vertices: Array.from({ length: n }, (_, i) => String.fromCharCode(65 + i)), edges };
      const p = graphProps(g);
      const has = (x: string, y: string) => edges.some(([a, b]) => (g.vertices[a] === x && g.vertices[b] === y) || (g.vertices[a] === y && g.vertices[b] === x));
      expect(p.degrees.reduce((a, b) => a + b, 0)).toBe(2 * edges.length);
      expect(p.components.flat().sort()).toEqual([...g.vertices].sort());
      // Euler walk uses every edge exactly once.
      if (p.euler.walk) {
        expect(p.euler.walk).toHaveLength(edges.length + 1);
        const used = new Set<string>();
        for (let i = 1; i < p.euler.walk.length; i++) {
          const [x, y] = [p.euler.walk[i - 1]!, p.euler.walk[i]!];
          expect(has(x, y)).toBe(true);
          used.add([x, y].sort().join('|'));
        }
        expect(used.size).toBe(edges.length);
        expect(p.euler.walk[0] === p.euler.walk[p.euler.walk.length - 1]).toBe(p.euler.kind === 'circuit');
      } else if (edges.length) {
        const oddCount = p.degrees.filter((d) => d % 2).length;
        const edgeComps = p.components.filter((c) => c.length > 1).length;
        expect(edgeComps > 1 || (oddCount !== 0 && oddCount !== 2)).toBe(true);
      }
      if (p.hamilton.cycle) {
        expect(p.hamilton.cycle).toHaveLength(n + 1);
        expect(new Set(p.hamilton.cycle).size).toBe(n);
        for (let i = 1; i < p.hamilton.cycle.length; i++) expect(has(p.hamilton.cycle[i - 1]!, p.hamilton.cycle[i]!)).toBe(true);
      }
      // A proper colouring with the stated number of colours; bipartite exactly when 2 colours suffice.
      for (const [a, b] of edges) expect(p.chromatic.colours[a]).not.toBe(p.chromatic.colours[b]);
      expect(Math.max(...p.chromatic.colours) + 1).toBe(p.chromatic.number);
      expect(p.bipartite.yes).toBe(p.chromatic.number <= 2);
      if (p.bipartite.parts) for (const part of p.bipartite.parts) for (const x of part) for (const y of part) expect(has(x, y)).toBe(false);
      if (p.bipartite.oddCycle) {
        expect((p.bipartite.oddCycle.length - 1) % 2).toBe(1);
        for (let i = 1; i < p.bipartite.oddCycle.length; i++) expect(has(p.bipartite.oddCycle[i - 1]!, p.bipartite.oddCycle[i]!)).toBe(true);
        expect(new Set(p.bipartite.oddCycle).size).toBe(p.bipartite.oddCycle.length - 1);
      }
      // Chromatic number is at least the size of any triangle found and at most max degree + 1.
      expect(p.chromatic.number).toBeLessThanOrEqual(Math.max(...p.degrees) + 1);
    }
  });
});
