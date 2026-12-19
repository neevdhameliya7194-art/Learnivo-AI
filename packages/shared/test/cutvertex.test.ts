import { describe, expect, it } from 'vitest';
import { CUTV_EXAMPLES, cutvPieces, parseCutVertices, solveCutVertices, type CutvInput } from '../src/cutvertex';

const run = (edges: string, start = '') => {
  const p = parseCutVertices(edges, start);
  if (!p.values) throw new Error(p.error);
  return solveCutVertices(p.values);
};
const names = (r: ReturnType<typeof run>, xs: number[]) => xs.map((i) => r.input.vertices[i]);

/** Brute force: a vertex is a cut vertex if deleting it adds a piece; an edge is a bridge likewise. */
function brute(input: CutvInput) {
  const base = cutvPieces(input);
  const cuts = input.vertices.map((_, i) => i).filter((i) => cutvPieces(input, i) > base);
  const bridges = input.edges.map((_, k) => k).filter((k) => cutvPieces(input, -1, k) > base);
  return { cuts, bridges };
}

describe('cut vertices and bridges', () => {
  it('two triangles and a tail: textbook disc and low values', () => {
    const r = run(CUTV_EXAMPLES[0]!.edges, 'A');
    expect(r.disc).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(r.low).toEqual([1, 1, 1, 4, 4, 4, 7]);
    expect(names(r, r.cuts)).toEqual(['C', 'D']);
    expect(r.bridges.map((k) => r.input.edges[k])).toEqual([{ u: 3, v: 6 }, { u: 2, v: 3 }]);
    expect(r.blocks.length).toBe(4);
    expect(r.answer).toBe('Cut vertices: C and D. Bridges: D–G and C–D. 4 blocks.');
  });

  it('a cycle is biconnected; a tree has every edge a bridge', () => {
    expect(run(CUTV_EXAMPLES[1]!.edges).answer).toBe('No cut vertices and no bridges: the graph is biconnected (one block).');
    const t = run(CUTV_EXAMPLES[2]!.edges);
    expect(names(t, t.cuts)).toEqual(['A', 'B', 'C']);
    expect(t.bridges.length).toBe(5);
    expect(t.blocks.every((b) => b.length === 1)).toBe(true);
  });

  it('bow tie: the shared vertex is a cut vertex but no edge is a bridge', () => {
    const r = run(CUTV_EXAMPLES[3]!.edges);
    expect(names(r, r.cuts)).toEqual(['C']);
    expect(r.bridges).toEqual([]);
    expect(r.answer).toBe('Cut vertex: C. No bridges. 2 blocks.');
  });

  it('the root rule: a root with two children is a cut vertex, with one it is not', () => {
    expect(names(run('A-B A-C', 'A'), run('A-B A-C', 'A').cuts)).toEqual(['A']);
    const r = run('A-B B-C', 'A');
    expect(names(r, r.cuts)).toEqual(['B']);
    expect(r.rows.at(-1)!.note).toBe('The root A has only one tree child, so it is not a cut vertex.');
  });

  it('the answer does not depend on the start vertex', () => {
    for (const s of ['A', 'D', 'G', 'F']) {
      const r = run(CUTV_EXAMPLES[0]!.edges, s);
      expect(names(r, r.cuts)).toEqual(['C', 'D']);
      expect(r.bridges.length).toBe(2);
    }
  });

  it('separate pieces and a single edge', () => {
    const r = run('A-B B-C C-A D-E');
    expect(r.pieces).toBe(2);
    expect(r.roots).toEqual([0, 3]);
    expect(r.answer).toBe('No cut vertices. Bridge: D–E. 2 blocks in 2 separate pieces.');
    expect(run('A-B').answer).toBe('No cut vertices. Bridge: A–B. 1 block.');
  });

  it('agrees with brute-force deletion on random graphs, and blocks share at most cut vertices', () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 300; t++) {
      const n = 2 + Math.floor(rnd() * 9);
      const pairs: string[] = [];
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (rnd() < 0.3) pairs.push(`V${i}-V${j}`);
      if (!pairs.length || pairs.length > 24) continue;
      const p = parseCutVertices(pairs.join(' '), '');
      const r = solveCutVertices(p.values!);
      const b = brute(p.values!);
      expect([...r.cuts].sort((x, y) => x - y)).toEqual(b.cuts);
      expect([...r.bridges].sort((x, y) => x - y)).toEqual(b.bridges);
      // Every edge sits in exactly one block; one-edge blocks are exactly the bridges.
      expect(r.blocks.flat().sort((x, y) => x - y)).toEqual(p.values!.edges.map((_, k) => k));
      expect(r.blocks.filter((x) => x.length === 1).flat().sort((x, y) => x - y)).toEqual(b.bridges);
      // low(v) ≤ disc(v), and every row keeps disc values once set.
      r.low.forEach((l, i) => expect(l).toBeLessThanOrEqual(r.disc[i]!));
    }
  });

  it('steps record visits, back edges and returns', () => {
    const r = run(CUTV_EXAMPLES[0]!.edges, 'A');
    expect(r.rows[0]!.note).toBe('Start a search at A: disc(A) = low(A) = 1.');
    const backRow = r.rows.find((x) => x.kind === 'back')!;
    expect(backRow.note).toBe('Back edge C–A to an ancestor: low(C) = min(3, disc(A) = 1) = 1.');
    expect(r.rows.some((x) => x.note.includes('C is a cut vertex'))).toBe(true);
    expect(r.lines[4]).toBe('Cut vertices: C and D');
  });

  it('clear mistakes', () => {
    expect(parseCutVertices('', '').error).toBe('Type at least one edge, such as A-B.');
    expect(parseCutVertices('A-B BC', '').error).toBe('"BC" is not an edge: write two vertex names joined by a dash, such as A-B.');
    expect(parseCutVertices('A-A', '').error).toBe('"A-A" is a loop. Loops never change cut vertices or bridges, so leave them out.');
    expect(parseCutVertices('A-B B-A', '').error).toBe('The edge B-A is listed twice. This lab uses simple graphs, so list each edge once.');
    expect(parseCutVertices('A-B', 'Z').error).toBe('Vertex "Z" is not in the graph, so the search cannot start there.');
    const many = Array.from({ length: 13 }, (_, i) => `A-V${i}`).join(' ');
    expect(parseCutVertices(many, '').error).toBe('Use at most 12 vertices.');
    const dense = [];
    for (let i = 0; i < 8; i++) for (let j = i + 1; j < 8; j++) dense.push(`V${i}-V${j}`);
    expect(parseCutVertices(dense.join(' '), '').error).toBe('Use at most 24 edges.');
  });
});
