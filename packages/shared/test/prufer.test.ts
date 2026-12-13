import { describe, expect, it } from 'vitest';
import { parsePrufer, solvePrufer, type PruferMode } from '../src/prufer';

const run = (mode: PruferMode, text: string) => {
  const p = parsePrufer(mode, text);
  if (!p.values) throw new Error(p.error);
  return solvePrufer(p.values);
};

describe('Prüfer codes', () => {
  it('encodes the textbook star-and-path tree', () => {
    const r = run('encode', '1-4, 2-4, 3-4, 4-5, 5-6');
    expect(r.code).toEqual([4, 4, 4, 5]);
    expect(r.steps.map((s) => s.leaf)).toEqual([1, 2, 3, 4]);
    expect(r.steps[0]!.note).toBe('The smallest leaf is 1. Write down its neighbour 4 and remove 1. Code so far: (4).');
    expect(r.steps[3]!.note).toBe('The smallest leaf is 4. Write down its neighbour 5 and remove 4. Code so far: (4, 4, 4, 5). Two vertices are left, 5 and 6, so stop.');
    expect(r.answer).toBe('The Prüfer code of this tree on 6 vertices is (4, 4, 4, 5). It is one of 6^4 = 1296 labelled trees on 6 vertices.');
    expect(r.degree.slice(1)).toEqual([1, 1, 1, 4, 2, 1]);
  });

  it('decodes a sequence back to its tree', () => {
    const r = run('decode', '3 3 4');
    expect(r.n).toBe(5);
    expect(r.edges).toEqual([[1, 3], [2, 3], [3, 4], [4, 5]]);
    expect(r.steps[0]!.note).toBe('Entry 1 is 3. The smallest vertex of degree 1 is 1, so join 1–3; 1 is used up and 3 now has degree 2.');
    expect(r.steps.at(-1)!.note).toBe('The sequence is used up. The two vertices left with degree 1, 4 and 5, are joined: 4–5.');
    expect(r.answer).toBe('The sequence (3, 3, 4) gives the tree on 5 vertices with edges 1–3, 2–3, 3–4, 4–5.');
  });

  it('a path and a star', () => {
    expect(run('encode', '1-2, 2-3, 3-4, 4-5').code).toEqual([2, 3, 4]);
    expect(run('encode', '1-5, 2-5, 3-5, 4-5').code).toEqual([5, 5, 5]);
    expect(run('decode', '1 1 1 1').edges).toEqual([[1, 2], [1, 3], [1, 4], [1, 5], [1, 6]]);
  });

  it('a single edge has an empty code', () => {
    const r = run('encode', '1-2');
    expect(r.code).toEqual([]);
    expect(r.cayley).toBe(1);
    expect(r.answer).toContain('is (). It is one of 2^0 = 1');
  });

  it('every sequence of length 3 on 5 vertices decodes to a different tree that encodes back (Cayley: 125)', () => {
    const trees = new Set<string>();
    for (let a = 1; a <= 5; a++)
      for (let b = 1; b <= 5; b++)
        for (let c = 1; c <= 5; c++) {
          const d = run('decode', `${a} ${b} ${c}`);
          expect(d.edges).toHaveLength(4);
          // Degree = 1 + appearances in the code.
          for (let v = 1; v <= 5; v++) expect(d.edges.filter((e) => e.includes(v)).length).toBe(d.degree[v]);
          const e = run('encode', d.edges.map((x) => x.join('-')).join(', '));
          expect(e.code).toEqual([a, b, c]);
          trees.add(JSON.stringify(d.edges));
        }
    expect(trees.size).toBe(125);
  });

  it('round-trips random trees on up to 12 vertices', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 200; t++) {
      const n = 3 + Math.floor(rnd() * 10);
      // Random tree: attach each vertex to an earlier one, then shuffle labels.
      const label = Array.from({ length: n }, (_, i) => i + 1).sort(() => rnd() - 0.5);
      const edges = Array.from({ length: n - 1 }, (_, i) => `${label[i + 1]}-${label[Math.floor(rnd() * (i + 1))]}`);
      const e = run('encode', edges.join(', '));
      expect(e.code).toHaveLength(n - 2);
      const d = run('decode', e.code.join(' '));
      expect(d.edges).toEqual(e.edges);
    }
  });

  it('clear mistakes', () => {
    expect(parsePrufer('encode', ' ').error).toBe('Type the edges of a tree, such as 1-4, 2-4, 3-4.');
    expect(parsePrufer('encode', '1-2, 2x3').error).toBe('"2x3" is not an edge. Write each edge as two vertex numbers, such as 2-4.');
    expect(parsePrufer('encode', '1-13').error).toBe('Number the vertices from 1 up to at most 12.');
    expect(parsePrufer('encode', '1-2, 2-2').error).toBe('2-2 joins a vertex to itself; a tree has no loops.');
    expect(parsePrufer('encode', '1-2, 2-1').error).toBe('The edge 1-2 is given twice.');
    expect(parsePrufer('encode', '1-2, 2-4').error).toBe('Vertex 3 is missing: label the vertices 1 to 4 with no gaps.');
    expect(parsePrufer('encode', '1-2, 2-3, 3-4, 1-4').error).toBe('A tree on 4 vertices has exactly 3 edges, not 4.');
    expect(parsePrufer('encode', '1-2, 2-3, 1-3, 4-5').error).toBe('Those edges contain a cycle, so they do not form a tree.');
    expect(parsePrufer('decode', '').error).toBe('Type a Prüfer sequence, such as 4 4 4 5.');
    expect(parsePrufer('decode', '4 a').error).toBe('"a" is not a vertex number.');
    expect(parsePrufer('decode', '1 1 1 1 1 1 1 1 1 1 1').error).toBe('Use a sequence of at most 10 numbers (a tree of up to 12 vertices).');
    expect(parsePrufer('decode', '6 1').error).toBe('Every number must be from 1 to 4: a sequence of length 2 describes a tree on 2 + 2 = 4 vertices.');
    expect(parsePrufer('decode', '(4, 4, 4, 5)').values?.code).toEqual([4, 4, 4, 5]);
  });
});
