import { describe, expect, it } from 'vitest';
import { listSpanningTrees, parseSpanTree, showSpanEdge, solveSpanTree, spanTreeDeterminant, type SpanEdge } from '../src/spantree';

const run = (...a: Parameters<typeof parseSpanTree>) => {
  const p = parseSpanTree(...a);
  if (!p.values) throw new Error(p.error);
  return solveSpanTree(p.values);
};

const complete = (n: number) => {
  const names = 'ABCDEFG'.slice(0, n).split('');
  return names.flatMap((a, i) => names.slice(i + 1).map((b) => `${a}-${b}`)).join(' ');
};

describe("Kirchhoff's matrix-tree theorem", () => {
  it('counts the 8 spanning trees of a square with one diagonal', () => {
    const r = run('A-B B-C C-D D-A A-C', 'A');
    expect(r.degree).toEqual([3, 2, 3, 2]);
    expect(r.laplacian).toEqual([
      [3, -1, -1, -1],
      [-1, 2, -1, 0],
      [-1, -1, 3, -1],
      [-1, 0, -1, 2],
    ]);
    expect(r.minor).toEqual([
      [2, -1, 0],
      [-1, 3, -1],
      [0, -1, 2],
    ]);
    expect(r.pivots).toEqual(['2', '5/2', '8/5']);
    expect(r.count).toBe(8);
    expect(r.trees).toHaveLength(8);
    expect(r.trees.map((t) => t.map((k) => showSpanEdge(r.input, k)).join(' '))[0]).toBe('A-B B-C C-D');
    expect(r.answer).toBe('8 spanning trees: delete row and column A of the Laplacian, and the 3×3 minor left has determinant 8.');
    expect(r.steps[3]).toBe('Eliminating without row swaps gives pivots 2, 5/2, 8/5; their product is the determinant, 8.');
    expect(r.steps[4]).toBe('τ(G) = 8. Listing every set of 3 edges without a cycle finds the same 8.');
  });

  it("matches Cayley's formula nⁿ⁻² for complete graphs", () => {
    for (let n = 2; n <= 7; n++) expect(run(complete(n), '').count).toBe(n ** (n - 2));
    expect(run(complete(4), 'A').pivots).toEqual(['3', '8/3', '2']);
  });

  it('matches the formulas for cycles and complete bipartite graphs', () => {
    for (let n = 3; n <= 7; n++) {
      const names = 'ABCDEFG'.slice(0, n).split('');
      expect(run(names.map((a, i) => `${a}-${names[(i + 1) % n]}`).join(' '), '').count).toBe(n);
    }
    expect(run('A-X A-Y A-Z B-X B-Y B-Z', 'A').count).toBe(12); // m^(n−1) n^(m−1) = 2² · 3
    expect(run('A-X A-Y A-Z B-X B-Y B-Z C-X C-Y C-Z', 'X').count).toBe(81);
  });

  it('counts parallel edges separately and gives 0 for a disconnected graph', () => {
    const p = run('A-B A-B B-C C-A', 'C');
    expect(p.laplacian[0]).toEqual([3, -2, -1]);
    expect(p.count).toBe(5);
    expect(p.pivots).toEqual(['3', '5/3']);
    expect(p.trees.map((t) => t.map((k) => showSpanEdge(p.input, k)).join(' '))).toEqual(['A-B #1 B-C', 'A-B #1 C-A', 'A-B #2 B-C', 'A-B #2 C-A', 'B-C C-A']);
    expect(p.steps[1]).toBe('Laplacian L = D − A: each diagonal entry is the degree, and entry (i, j) is −(number of edges between i and j), so parallel edges count more than once.');
    const d = run('A-B C-D', 'B');
    expect(d.count).toBe(0);
    expect(d.connected).toBe(false);
    expect(d.trees).toEqual([]);
    expect(d.answer).toBe('0 spanning trees: the graph is disconnected, and the 3×3 minor of the Laplacian has determinant 0.');
    expect(d.steps[4]).toBe('τ(G) = 0: the graph is disconnected, so no spanning tree exists.');
    const one = run('a-b', '');
    expect(one.answer).toBe('1 spanning tree: delete row and column A of the Laplacian, and the 1×1 minor left has determinant 1.');
  });

  it('agrees with listing every edge set, whichever vertex is deleted (random multigraphs)', () => {
    let seed = 99;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 250; t++) {
      const nv = 2 + Math.floor(rnd() * 6);
      const edges: SpanEdge[] = [];
      const m = 1 + Math.floor(rnd() * 12);
      for (let k = 0; k < m; k++) {
        const u = Math.floor(rnd() * nv);
        let v = Math.floor(rnd() * nv);
        if (v === u) v = (u + 1) % nv;
        edges.push({ u, v });
      }
      const vertices = 'ABCDEFG'.slice(0, nv).split('');
      const brute = listSpanningTrees(nv, edges).total;
      for (let removed = 0; removed < nv; removed++) expect(solveSpanTree({ vertices, edges, removed }).count).toBe(brute);
    }
  });

  it('finds determinants by elimination', () => {
    expect(spanTreeDeterminant([]).det).toBe(1);
    expect(spanTreeDeterminant([[4]]).det).toBe(4);
    expect(spanTreeDeterminant([[2, -1], [-1, 2]])).toEqual({ det: 3, leading: [2, 3] });
    expect(spanTreeDeterminant([[0, 1], [1, 0]]).det).toBe(0);
    expect(listSpanningTrees(3, [{ u: 0, v: 1 }, { u: 1, v: 2 }, { u: 0, v: 2 }], 2)).toEqual({ trees: [[0, 1], [0, 2]], total: 3 });
  });

  it('rejects bad input with friendly messages', () => {
    expect(parseSpanTree('  ', 'A').error).toBe('Type at least one edge, such as A-B.');
    expect(parseSpanTree('A-B BC', 'A').error).toBe('"BC" is not an edge: write two vertex names joined by a dash, such as A-B.');
    expect(parseSpanTree('A-B B-B', 'A').error).toBe('"B-B" is a loop; a loop is never part of a spanning tree, so leave it out.');
    expect(parseSpanTree('A-B C-D E-F G-H', 'A').error).toBe('Use at most 7 vertices.');
    expect(parseSpanTree(Array(22).fill('A-B').join(' '), 'A').error).toBe('Use at most 21 edges.');
    expect(parseSpanTree('A-B', 'Q').error).toBe('Vertex "Q" is not in the graph, so its row and column cannot be deleted.');
    expect(parseSpanTree('a-b, b–c', 'c').values).toEqual({ vertices: ['A', 'B', 'C'], edges: [{ u: 0, v: 1 }, { u: 1, v: 2 }], removed: 2 });
  });
});
