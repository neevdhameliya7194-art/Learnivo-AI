import { describe, expect, it } from 'vitest';
import { parseWalks, solveWalks } from '../src/walks';

const run = (...a: Parameters<typeof parseWalks>) => {
  const p = parseWalks(...a);
  if (!p.values) throw new Error(p.error);
  return solveWalks(p.values);
};

describe('Walks and adjacency matrix powers', () => {
  it('a square with one diagonal', () => {
    const r = run('1-2 2-3 3-4 4-1 1-3', '1', '3', '3');
    expect(r.adjacency).toEqual([
      [0, 1, 1, 1],
      [1, 0, 1, 0],
      [1, 1, 0, 1],
      [1, 0, 1, 0],
    ]);
    expect(r.steps.map((s) => s.value)).toEqual([1, 2, 5]);
    expect(r.steps[2]!.matrix).toEqual([
      [4, 5, 5, 5],
      [5, 2, 5, 2],
      [5, 5, 4, 5],
      [5, 2, 5, 2],
    ]);
    expect(r.listed.map((w) => w.join(''))).toEqual(['1213', '1313', '1323', '1343', '1413']);
    expect(r.triangles).toBe(2);
    expect(r.answer).toBe('5 walks of length 3 from 1 to 3 (entry (1, 3) of A³). The graph has 2 triangles (trace of A³ / 6 = 12 / 6).');
    expect(r.steps[2]!.note).toBe('A³ = A² · A: entry (1, 3) = Σ A²[1][m] · A[m][3] = 3·1 (via 1) + 1·1 (via 2) + 1·1 (via 4) = 5. Every walk of length 3 is a walk of length 2 to some m, then the step m → 3.');
  });

  it('K4 and a directed graph', () => {
    const k4 = run('1-2 1-3 1-4 2-3 2-4 3-4', '1', '2', '2');
    expect(k4.count).toBe(2);
    expect(k4.triangles).toBe(4);
    const d = run('1>2 2>3 3>1 3>4 4>1', '1', '1', '3');
    expect(d.answer).toBe('1 walk of length 3 from 1 to 1 (entry (1, 1) of A³). The graph has 1 directed 3-cycle (trace of A³ / 3 = 3 / 3).');
    expect(d.steps[1]!.note).toBe('A² = A¹ · A: entry (1, 1) = Σ A¹[1][m] · A[m][1] = no vertex m has both terms non-zero = 0. Every walk of length 2 is a walk of length 1 to some m, then the step m → 1.');
    expect(run('A-B B-C C-A C-D', 'A', 'D', '4').count).toBe(4);
  });

  it('agrees with counting walks one by one, and with the closed formula on a cycle', () => {
    let seed = 21;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let t = 0; t < 120; t++) {
      const n = 2 + Math.floor(rnd() * 5);
      const directed = t % 2 === 1;
      const edges: string[] = [];
      for (let i = 1; i <= n; i++)
        for (let j = directed ? 1 : i + 1; j <= n; j++) if (i !== j && rnd() < 0.45) edges.push(`${i}${directed ? '>' : '-'}${j}`);
      if (!edges.length) continue;
      const names = [...new Set(edges.flatMap((e) => e.split(/[->]/)))];
      const a = names[Math.floor(rnd() * names.length)]!;
      const b = names[Math.floor(rnd() * names.length)]!;
      const k = 1 + Math.floor(rnd() * 4);
      const r = run(edges.join(' '), a, b, String(k));
      // Brute force over every sequence of k steps.
      const adj = new Map<string, string[]>();
      for (const e of edges) {
        const [x, y] = e.split(/[->]/) as [string, string];
        adj.set(x, [...(adj.get(x) ?? []), y]);
        if (!directed) adj.set(y, [...(adj.get(y) ?? []), x]);
      }
      const count = (v: string, left: number): number => (left === 0 ? (v === b ? 1 : 0) : (adj.get(v) ?? []).reduce((s, w) => s + count(w, left - 1), 0));
      expect(r.count).toBe(count(a, k));
      expect(r.listed.length).toBe(Math.min(12, r.count));
      for (const w of r.listed) expect(w.length).toBe(k + 1);
      // Brute-force triangles.
      let tri = 0;
      for (const x of names) for (const y of adj.get(x) ?? []) for (const z of adj.get(y) ?? []) if ((adj.get(z) ?? []).includes(x) && x !== y && y !== z && z !== x) tri++;
      expect(r.triangles).toBe(tri / (directed ? 3 : 6));
      if (!directed) for (const s of r.steps) expect(s.matrix).toEqual(s.matrix.map((row, i) => row.map((_, j) => s.matrix[j]![i]!)));
    }
    // Closed walks on the cycle C5: 2 of length 2 (the degree) and 6 of length 4 (trace of A⁴ = 30, shared by 5 vertices).
    const c5 = run('1-2 2-3 3-4 4-5 5-1', '1', '1', '4');
    expect(c5.steps[1]!.value).toBe(2);
    expect(c5.count).toBe(6);
  });

  it('clear mistakes', () => {
    expect(parseWalks('', '1', '2', '2').error).toBe('Type the edges, such as 1-2 2-3 3-1 (a-b goes both ways, a>b one way).');
    expect(parseWalks('1=2', '1', '2', '2').error).toBe('"1=2" is not an edge. Write a-b for an edge or a>b for an arc.');
    expect(parseWalks('1-ABCD', '1', '2', '2').error).toBe('"ABCD" is too long; use vertex names of up to 3 letters or digits.');
    expect(parseWalks('1-1', '1', '1', '2').error).toBe('1-1 is a loop; this lab has no loops.');
    expect(parseWalks('1-2 2-1', '1', '2', '2').error).toBe('The edge between 2 and 1 is listed twice.');
    expect(parseWalks('1-2 2>3', '1', '2', '2').error).toBe('Use only a-b edges (undirected) or only a>b arcs (directed), not both.');
    expect(parseWalks('1-2 3-4 5-6 7-8 9-10', '1', '2', '2').error).toBe('Use at most 8 vertices.');
    expect(parseWalks('1-2', '7', '2', '2').error).toBe('Start vertex "7" is not in the graph.');
    expect(parseWalks('1-2', '1', '', '2').error).toBe('End vertex "" is not in the graph.');
    expect(parseWalks('1-2', '1', '2', '9').error).toBe('The walk length must be a whole number from 1 to 8.');
  });
});
