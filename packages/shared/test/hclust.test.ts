import { describe, expect, it } from 'vitest';
import { hcDistance, parseHclust, solveHclust, type HcLinkage } from '../src/hclust';
import type { Metric } from '../src/kmeans';

const run = (pts: string, linkage: HcLinkage, k = '2', metric: Metric = 'euclidean') => {
  const p = parseHclust(pts, linkage, metric, k);
  if (!p.values) throw new Error(p.error);
  return solveHclust(p.values);
};

const SIX = '(1, 1), (1.5, 1.5), (5, 5), (3, 4), (4, 4), (3, 3.5)';
let seed = 5;
const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;

describe('Hierarchical clustering', () => {
  it('textbook six points with single linkage', () => {
    const r = run(SIX, 'single');
    expect(r.merges.map((m) => Number(m.height.toFixed(4)))).toEqual([0.5, 0.7071, 1, 1.4142, 2.5]);
    expect(r.lines[1]).toBe('Step 1: merge D and F at distance 0.5');
    expect(r.lines[3]).toBe('Step 3: merge {D, F} and E at distance 1');
    expect(r.answer).toBe('Merge heights 0.5, 0.7071, 1, 1.414, 2.5; 2 clusters: {A, B}, {C, D, E, F}.');
    expect(r.lines.at(-1)).toBe('Cut into 2 clusters: any height between 1.414 and 2.5 gives {A, B}, {C, D, E, F}');
    // The dendrogram order keeps every cluster's leaves together.
    expect([...r.order].sort()).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it('complete and average linkage on the same points', () => {
    const c = run(SIX, 'complete', '3');
    expect(c.merges[2]!.height).toBeCloseTo(Math.hypot(1, 0.5), 12); // E to F, the farther of E–D and E–F
    expect(c.merges[3]!.height).toBeCloseTo(2.5, 12); // C to F, the farthest of C–D, C–E and C–F
    expect(c.answer).toBe('Merge heights 0.5, 0.7071, 1.118, 2.5, 5.657; 3 clusters: {A, B}, C, {D, E, F}.');
    const a = run(SIX, 'average', '1');
    expect(a.merges[2]!.height).toBeCloseTo((1 + Math.hypot(1, 0.5)) / 2, 12);
    expect(a.lines.at(-1)).toBe('Cut into 1 cluster: everything is together');
    expect(run(SIX, 'single', '6').cut).toEqual([[0], [1], [2], [3], [4], [5]]);
  });

  it('one dimension with Manhattan distance and the matrix after each merge', () => {
    const r = run('2 4 10 12 3 20 30 11 25', 'complete', '3', 'manhattan');
    expect(r.labels.length).toBe(9);
    expect(r.merges[0]!.height).toBe(1);
    const m = r.merges[0]!;
    expect(m.matrix.length).toBe(8);
    expect(m.clusters.length).toBe(8);
  });

  it('random points: single linkage heights equal the minimum spanning tree edges (Kruskal)', () => {
    for (let t = 0; t < 150; t++) {
      const n = 3 + Math.floor(rnd() * 10);
      const pts = Array.from({ length: n }, () => [Math.round(rnd() * 200) / 10, Math.round(rnd() * 200) / 10]);
      const r = solveHclust({ points: pts, linkage: 'single', metric: 'euclidean', k: 2 });
      const edges: [number, number, number][] = [];
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) edges.push([hcDistance(pts[i]!, pts[j]!, 'euclidean'), i, j]);
      edges.sort((x, y) => x[0] - y[0]);
      const parent = pts.map((_, i) => i);
      const find = (x: number): number => (parent[x] === x ? x : (parent[x] = find(parent[x]!)));
      const mst: number[] = [];
      for (const [w, i, j] of edges) {
        const a = find(i);
        const b = find(j);
        if (a !== b) {
          parent[a] = b;
          mst.push(w);
        }
      }
      r.merges.forEach((m, i) => expect(m.height).toBeCloseTo(mst[i]!, 9));
    }
  });

  it('random points: complete and average linkage match a recount from the points at every step', () => {
    for (let t = 0; t < 150; t++) {
      const n = 3 + Math.floor(rnd() * 10);
      const metric: Metric = rnd() < 0.5 ? 'euclidean' : 'manhattan';
      const linkage: HcLinkage = rnd() < 0.5 ? 'complete' : 'average';
      const pts = Array.from({ length: n }, () => [Math.round(rnd() * 1000) / 10, Math.round(rnd() * 1000) / 10]);
      const r = solveHclust({ points: pts, linkage, metric, k: 1 });
      const between = (A: number[], B: number[]) => {
        const ds = A.flatMap((i) => B.map((j) => hcDistance(pts[i]!, pts[j]!, metric)));
        return linkage === 'complete' ? Math.max(...ds) : ds.reduce((s, d) => s + d, 0) / ds.length;
      };
      let clusters = pts.map((_, i) => [i]);
      r.merges.forEach((m) => {
        let best = Infinity;
        for (let i = 0; i < clusters.length; i++) for (let j = i + 1; j < clusters.length; j++) best = Math.min(best, between(clusters[i]!, clusters[j]!));
        expect(m.height).toBeCloseTo(best, 9);
        expect(between(m.left, m.right)).toBeCloseTo(best, 9);
        clusters = m.clusters;
        m.clusters.forEach((A, i) => m.clusters.forEach((B, j) => expect(m.matrix[i]![j]!).toBeCloseTo(i === j ? 0 : between(A, B), 9)));
      });
      // Heights never go down for these three linkages.
      r.merges.forEach((m, i) => i && expect(m.height).toBeGreaterThanOrEqual(r.merges[i - 1]!.height - 1e-9));
    }
  });

  it('clear mistakes', () => {
    expect(parseHclust('', 'single', 'euclidean', '2').error).toBe('Type the points, like (2, 10), (2, 5), (8, 4), or plain numbers for one dimension.');
    expect(parseHclust('1 2', 'single', 'euclidean', '2').error).toBe('Type at least 3 points.');
    expect(parseHclust('1 2 3', 'single', 'euclidean', 'two').error).toBe('Enter the number of clusters as a whole number.');
    expect(parseHclust('1 2 3', 'single', 'euclidean', '4').error).toBe('Cut into 1 to 3 clusters (there are 3 points).');
    expect(parseHclust('(1, 2), (x, 3)', 'single', 'euclidean', '2').error).toBe('"x, 3" is not a point. Write each point as two numbers, like (2, 10).');
  });
});
