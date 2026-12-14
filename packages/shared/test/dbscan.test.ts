import { describe, expect, it } from 'vitest';
import { distance } from '../src/kmeans';
import { dbShow, parseDbscan, solveDbscan } from '../src/dbscan';

const run = (...a: Parameters<typeof parseDbscan>) => {
  const p = parseDbscan(...a);
  if (!p.values) throw new Error(p.error);
  return solveDbscan(p.values);
};

const TWELVE = '(3,7), (4,6), (5,5), (6,4), (7,3), (6,2), (7,2), (8,4), (3,3), (2,6), (3,5), (2,4)';

describe('DBSCAN', () => {
  it('points on a line: two clusters with border points and one noise point (worked by hand)', () => {
    const r = run('1 2 3 10 11 12 20', '1', '3', 'euclidean');
    expect(r.kinds).toEqual(['border', 'core', 'border', 'border', 'core', 'border', 'noise']);
    expect(r.answer).toBe('2 clusters: C1 = {P1, P2, P3}, C2 = {P4, P5, P6}. 2 core, 4 border, 1 noise (P7).');
    expect(r.events[0]!.note).toBe('P1 has 2 points within ε (P1, P2), fewer than MinPts = 3, and no cluster has reached it: noise for now.');
    expect(r.events[2]!.note).toBe('P1 joins cluster 1 as a border point: it is within ε of a core point but has only 2 of 3 points itself (it was marked noise earlier).');
  });

  it('the twelve-point example with ε = 1.9 and MinPts = 4', () => {
    const r = run(TWELVE, '1.9', '4', 'euclidean');
    expect(r.answer).toBe('2 clusters: C1 = {P1, P2, P3, P10, P11, P12}, C2 = {P4, P5, P6, P7, P8}. 3 core, 8 border, 1 noise (P9).');
    expect(r.neighbours[4]!.map((j) => j + 1)).toEqual([4, 5, 6, 7, 8]);
    expect(r.events[4]!.note).toBe("P11 joins cluster 1. It has 4 points within ε (P2, P10, P11, P12), so it is a core point too and adds P10, P12 to the cluster's queue.");
    expect(r.events.length).toBe(14);
  });

  it('Manhattan distance and MinPts = 2 (every point with a neighbour is core)', () => {
    const r = run('(1,1), (1,2), (2,1), (2,2), (8,8), (8,9), (9,8), (5,5)', '1.5', '3', 'manhattan');
    expect(r.answer).toBe('2 clusters: C1 = {P1, P2, P3, P4}, C2 = {P5, P6, P7}. 5 core, 2 border, 1 noise (P8).');
    const e = run('(2,10), (2,5), (8,4), (5,8), (7,5), (6,4), (1,2), (4,9)', '2', '2', 'euclidean');
    expect(e.answer).toBe('2 clusters: C1 = {P3, P5, P6}, C2 = {P4, P8}. 5 core, 0 border, 3 noise (P1, P2, P7).');
  });

  it('no clusters when ε is tiny; one cluster when ε is huge; ε exactly on a distance counts', () => {
    expect(run('0 5 10', '1', '2', 'euclidean').answer).toBe('No clusters: no point has MinPts neighbours, so every point is noise.');
    expect(run('0 5 10', '100', '3', 'euclidean').answer).toBe('1 cluster: C1 = {P1, P2, P3}. 3 core, 0 border, 0 noise.');
    expect(run('(0,0), (1,1)', '1.414213562', '2', 'euclidean').clusters).toEqual([[0, 1]]);
  });

  it('agrees with the definition on random inputs: core by count, clusters = linked core points, border next to a core', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 150; t++) {
      const n = 3 + Math.floor(rnd() * 14);
      const pts = Array.from({ length: n }, () => [Math.floor(rnd() * 12), Math.floor(rnd() * 12)]);
      const eps = 1 + Math.floor(rnd() * 3);
      const minPts = 2 + Math.floor(rnd() * 3);
      const metric = rnd() < 0.5 ? 'euclidean' : 'manhattan';
      const r = solveDbscan({ points: pts, eps, minPts, metric });
      const near = (a: number, b: number) => distance(pts[a]!, pts[b]!, metric) <= eps + 1e-9;
      const core = pts.map((_, i) => pts.filter((_, j) => near(i, j)).length >= minPts);
      // Union core points that are within ε of each other.
      const parent = pts.map((_, i) => i);
      const find = (x: number): number => (parent[x] === x ? x : (parent[x] = find(parent[x]!)));
      for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) if (core[a] && core[b] && near(a, b)) parent[find(a)] = find(b);
      for (let i = 0; i < n; i++) {
        expect(r.kinds[i] === 'core').toBe(core[i]);
        const hasCoreNeighbour = pts.some((_, j) => core[j] && near(i, j));
        if (!core[i]) expect(r.kinds[i]).toBe(hasCoreNeighbour ? 'border' : 'noise');
        if (r.kinds[i] === 'border') expect(pts.some((_, j) => core[j] && near(i, j) && r.labels[j] === r.labels[i])).toBe(true);
      }
      for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) if (core[a] && core[b]) expect(r.labels[a] === r.labels[b]).toBe(find(a) === find(b));
      expect(r.clusters.flat().length + r.noise.length).toBe(n);
    }
  });

  it('formats with 4 significant figures and a proper minus sign', () => {
    expect(dbShow(Math.SQRT2)).toBe('1.414');
    expect(dbShow(-2.5)).toBe('−2.5');
  });

  it('clear mistakes', () => {
    expect(parseDbscan('', '1', '2', 'euclidean').error).toBe('Type the points, like (2, 10), (2, 5), (8, 4), or plain numbers for points on a line.');
    expect(parseDbscan('(1, 2), (3)', '1', '2', 'euclidean').error).toBe('"3" is not a point. Write each point as two numbers, like (2, 10).');
    expect(parseDbscan('1 x', '1', '2', 'euclidean').error).toBe('"x" is not a number.');
    expect(parseDbscan('4', '1', '2', 'euclidean').error).toBe('Type at least 2 points.');
    expect(parseDbscan(Array.from({ length: 21 }, (_, i) => i).join(' '), '1', '2', 'euclidean').error).toBe('Use at most 20 points.');
    expect(parseDbscan('1 2000', '1', '2', 'euclidean').error).toBe('Keep the coordinates between −1000 and 1000.');
    expect(parseDbscan('1 2', '0', '2', 'euclidean').error).toBe('ε (the neighbourhood radius) must be a number above 0.');
    expect(parseDbscan('1 2', '', '2', 'euclidean').error).toBe('ε (the neighbourhood radius) must be a number above 0.');
    expect(parseDbscan('1 2', '3000', '2', 'euclidean').error).toBe('Keep ε at most 2000.');
    expect(parseDbscan('1 2', '1', '2.5', 'euclidean').error).toBe('MinPts must be a whole number from 1 to 20.');
    expect(parseDbscan('1 2', '1', '0', 'euclidean').error).toBe('MinPts must be a whole number from 1 to 20.');
  });
});
