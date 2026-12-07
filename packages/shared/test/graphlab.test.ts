import { describe, expect, it } from 'vitest';
import { dijkstraFrames, edgeWeight, parseGraph, SAMPLE_GRAPH_TEXT, SAMPLE_WEIGHTED, shortestPath, traversalFrames } from '../src';

describe('parseGraph', () => {
  it('reads edges with and without weights in several spellings', () => {
    const { graph, error } = parseGraph('a-b 4\nB C 2; C–D, d—a 1.5');
    expect(error).toBeUndefined();
    expect(graph!.nodes.map((n) => n.id)).toEqual(['A', 'B', 'C', 'D']);
    expect(graph!.edges).toEqual([
      ['A', 'B'],
      ['B', 'C'],
      ['C', 'D'],
      ['D', 'A'],
    ]);
    expect(graph!.weights).toEqual([4, 2, 1, 1.5]);
    for (const n of graph!.nodes) {
      expect(n.x).toBeGreaterThanOrEqual(0);
      expect(n.x).toBeLessThanOrEqual(1);
    }
  });

  it('the sample text describes the sample weighted graph', () => {
    const { graph } = parseGraph(SAMPLE_GRAPH_TEXT);
    expect(graph!.edges).toEqual(SAMPLE_WEIGHTED.edges);
    expect(graph!.weights).toEqual(SAMPLE_WEIGHTED.weights);
  });

  it('explains problems in plain words', () => {
    expect(parseGraph('').error).toMatch(/at least one edge/);
    expect(parseGraph('A-A 2').error).toMatch(/itself/);
    expect(parseGraph('A-B -3').error).toMatch(/negative/);
    expect(parseGraph('A-B 1, B-A 2').error).toMatch(/twice/);
    expect(parseGraph('A->B').error).toMatch(/isn’t an edge/);
    const many = Array.from({ length: 13 }, (_, i) => `N${i}-N${i + 1}`).join(', ');
    expect(parseGraph(many).error).toMatch(/Up to 12 nodes/);
  });

  it('works with BFS on a typed graph', () => {
    const { graph } = parseGraph('1-2, 1-3, 2-4');
    expect(traversalFrames(graph!, '1', 'bfs').at(-1)!.visited).toEqual(['1', '2', '3', '4']);
  });
});

describe('dijkstraFrames', () => {
  it('finds the textbook shortest distances on the sample graph', () => {
    const frames = dijkstraFrames(SAMPLE_WEIGHTED, 'A');
    const last = frames.at(-1)!;
    // A-C 2, C-E 3 → E 5; C-G 8 vs E-G 4 → G 9; A-B 4, B-D 5 → D 9; D-F 2 → F 11 (vs G-F 15).
    expect(last.dist).toEqual({ A: 0, B: 4, C: 2, D: 9, E: 5, F: 11, G: 9 });
    expect(shortestPath(last.prev, 'A', 'F')).toEqual(['A', 'B', 'D', 'F']);
    expect(shortestPath(last.prev, 'A', 'G')).toEqual(['A', 'C', 'E', 'G']);
    expect(last.note).toMatch(/^Done\./);
    expect(last.settled).toHaveLength(7);
  });

  it('settles nodes in order of distance, and never changes a settled distance', () => {
    const frames = dijkstraFrames(SAMPLE_WEIGHTED, 'A');
    const order = frames.filter((f) => f.note.startsWith('Take ')).map((f) => f.current!);
    const final = frames.at(-1)!.dist;
    for (let i = 1; i < order.length; i++) expect(final[order[i]!]!).toBeGreaterThanOrEqual(final[order[i - 1]!]!);
    for (let i = 1; i < frames.length; i++) for (const s of frames[i - 1]!.settled) expect(frames[i]!.dist[s]).toBe(frames[i - 1]!.dist[s]);
  });

  it('explains each relaxation, including the ones that change nothing', () => {
    const notes = dijkstraFrames(SAMPLE_WEIGHTED, 'A').map((f) => f.note);
    expect(notes).toContain('C→G: 2 + 8 = 10, shorter than ∞. Update G to 10 via C.');
    expect(notes).toContain('E→G: 5 + 4 = 9, shorter than 10. Update G to 9 via E.');
    expect(notes.some((n) => /not shorter than/.test(n))).toBe(true);
  });

  it('agrees with a brute-force check on typed graphs, and reports unreachable nodes', () => {
    const { graph } = parseGraph('A-B 7, A-C 9, A-F 14, B-C 10, B-D 15, C-D 11, C-F 2, D-E 6, E-F 9, X-Y 1');
    const last = dijkstraFrames(graph!, 'A').at(-1)!;
    expect(last.dist).toMatchObject({ A: 0, B: 7, C: 9, D: 20, E: 20, F: 11 });
    expect(last.dist.X).toBe(Infinity);
    expect(last.note).toMatch(/Not reachable: X, Y\./);
    expect(shortestPath(last.prev, 'A', 'X')).toEqual([]);
    // Every final distance satisfies the triangle rule along every edge.
    graph!.edges.forEach(([a, b]) => {
      const w = edgeWeight(graph!, a, b);
      if (last.dist[a] !== Infinity) expect(last.dist[b]!).toBeLessThanOrEqual(last.dist[a]! + w);
    });
  });

  it('handles a missing start node', () => {
    expect(dijkstraFrames(SAMPLE_WEIGHTED, 'Z')[0]!.note).toMatch(/no node Z/);
  });
});
