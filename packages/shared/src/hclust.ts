/**
 * Agglomerative (hierarchical) clustering by hand: start with every point as its own cluster,
 * repeatedly merge the two closest clusters and update the distance matrix with single,
 * complete or average linkage (Lance–Williams), until one cluster is left. Gives every merge
 * with its height, the matrix after each merge, the dendrogram order and the clusters left
 * when the tree is cut into k groups. Points have one or two coordinates. Deterministic, no AI.
 */

import { parsePoints, type Metric } from './kmeans';

export type HcLinkage = 'single' | 'complete' | 'average';

export const HC_LINKAGE_INFO: Record<HcLinkage, { name: string; rule: string }> = {
  single: { name: 'Single linkage', rule: 'distance between clusters = the closest pair of points (MIN)' },
  complete: { name: 'Complete linkage', rule: 'distance between clusters = the farthest pair of points (MAX)' },
  average: { name: 'Average linkage', rule: 'distance between clusters = the mean of all point-to-point distances (UPGMA)' },
};

export interface HclustInput {
  points: number[][];
  linkage: HcLinkage;
  metric: Metric;
  /** Number of clusters to cut the tree into. */
  k: number;
}

export interface HcMerge {
  /** 1-based step. */
  step: number;
  /** The two clusters joined, as sorted point indices. */
  left: number[];
  right: number[];
  height: number;
  /** Clusters (sorted point indices) and the distance matrix after this merge. */
  clusters: number[][];
  matrix: number[][];
}

export interface HclustResult {
  input: HclustInput;
  labels: string[];
  /** Starting distance matrix between points. */
  start: number[][];
  merges: HcMerge[];
  /** Leaf order for drawing the dendrogram without crossings. */
  order: number[];
  /** Clusters after cutting into k groups. */
  cut: number[][];
  /** Height range where the cut gives exactly k clusters: (lower merge, upper merge]. */
  cutBetween: [number, number];
  lines: string[];
  answer: string;
}

const s4 = (x: number) => (Math.abs(x) < 5e-10 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
export const showHclust = s4;

export const hcLabel = (i: number) => String.fromCharCode(65 + i);
export const hcName = (members: number[]) => (members.length === 1 ? hcLabel(members[0]!) : `{${members.map(hcLabel).join(', ')}}`);

export function parseHclust(points: string, linkage: HcLinkage, metric: Metric, k: string): { values?: HclustInput; error?: string } {
  const p = parsePoints(points);
  if (p.error) return { error: p.error };
  const pts = p.points!;
  if (pts.length < 3) return { error: 'Type at least 3 points.' };
  const t = k.trim();
  const kk = Number(t);
  if (!t || !Number.isInteger(kk)) return { error: 'Enter the number of clusters as a whole number.' };
  if (kk < 1 || kk > pts.length) return { error: `Cut into 1 to ${pts.length} clusters (there are ${pts.length} points).` };
  return { values: { points: pts, linkage, metric, k: kk } };
}

export function hcDistance(p: number[], q: number[], metric: Metric): number {
  if (metric === 'manhattan') return p.reduce((s, v, i) => s + Math.abs(v - q[i]!), 0);
  return Math.sqrt(p.reduce((s, v, i) => s + (v - q[i]!) ** 2, 0));
}

export function solveHclust(input: HclustInput): HclustResult {
  const { points, linkage, metric, k } = input;
  const n = points.length;
  const labels = points.map((_, i) => hcLabel(i));
  const start = points.map((p) => points.map((q) => hcDistance(p, q, metric)));
  let clusters: number[][] = points.map((_, i) => [i]);
  let dist = start.map((row) => [...row]);
  const merges: HcMerge[] = [];
  // Children of each cluster, by members key, for the dendrogram order.
  const tree = new Map<string, [number[], number[]]>();
  while (clusters.length > 1) {
    let bi = 0;
    let bj = 1;
    for (let i = 0; i < clusters.length; i++) {
      for (let j = i + 1; j < clusters.length; j++) {
        // Ties go to the pair met first (clusters are kept sorted by their smallest point).
        if (dist[i]![j]! < dist[bi]![bj]! - 1e-12) [bi, bj] = [i, j];
      }
    }
    const A = clusters[bi]!;
    const B = clusters[bj]!;
    const height = dist[bi]![bj]!;
    const merged = [...A, ...B].sort((x, y) => x - y);
    tree.set(merged.join(','), [A, B]);
    // Lance–Williams update: distance from the merged cluster to every other cluster.
    const toMerged = clusters.map((_, m) => {
      const da = dist[bi]![m]!;
      const db = dist[bj]![m]!;
      if (linkage === 'single') return Math.min(da, db);
      if (linkage === 'complete') return Math.max(da, db);
      return (A.length * da + B.length * db) / (A.length + B.length);
    });
    const keep = clusters.map((_, m) => m).filter((m) => m !== bi && m !== bj);
    const next = [...keep.map((m) => clusters[m]!), merged];
    const nextDist = next.map((_, x) =>
      next.map((__, y) => {
        if (x === y) return 0;
        const last = next.length - 1;
        if (x === last) return toMerged[keep[y]!]!;
        if (y === last) return toMerged[keep[x]!]!;
        return dist[keep[x]!]![keep[y]!]!;
      }),
    );
    // Keep clusters ordered by their smallest point so the tables read naturally.
    const idx = next.map((_, i) => i).sort((x, y) => next[x]![0]! - next[y]![0]!);
    clusters = idx.map((i) => next[i]!);
    dist = idx.map((x) => idx.map((y) => nextDist[x]![y]!));
    merges.push({ step: merges.length + 1, left: A, right: B, height, clusters: clusters.map((c) => [...c]), matrix: dist.map((r) => [...r]) });
  }
  const order: number[] = [];
  const walk = (members: number[]) => {
    const kids = tree.get(members.join(','));
    if (!kids) {
      order.push(members[0]!);
      return;
    }
    walk(kids[0]);
    walk(kids[1]);
  };
  walk(clusters[0]!);
  // Cutting into k clusters undoes the last k − 1 merges.
  const cut = k === n ? points.map((_, i) => [i]) : merges[n - k - 1]!.clusters;
  const lower = k === n ? 0 : merges[n - k - 1]!.height;
  const upper = k === 1 ? Infinity : merges[n - k]!.height;
  const info = HC_LINKAGE_INFO[linkage];
  const lines = [
    `${info.name}: ${info.rule}. Points are ${labels.join(', ')}, with ${metric === 'manhattan' ? 'Manhattan' : 'Euclidean'} distances`,
    ...merges.map((m) => `Step ${m.step}: merge ${hcName(m.left)} and ${hcName(m.right)} at distance ${s4(m.height)}`),
    k === 1
      ? 'Cut into 1 cluster: everything is together'
      : `Cut into ${k} clusters: any height between ${s4(lower)} and ${s4(upper)} gives ${cut.map(hcName).join(', ')}`,
  ];
  const answer = `Merge heights ${merges.map((m) => s4(m.height)).join(', ')}; ${k} cluster${k === 1 ? '' : 's'}: ${cut.map(hcName).join(', ')}.`;
  return { input, labels, start, merges, order, cut, cutBetween: [lower, upper], lines, answer };
}
