/**
 * DBSCAN (density-based spatial clustering of applications with noise), done the textbook way:
 *   N(p) = every point q with dist(p, q) ≤ ε, p itself included.
 *   p is a core point when |N(p)| ≥ MinPts.
 *   Visit points in order P1, P2, …; an unvisited core point starts a new cluster, which grows by
 *   adding every neighbour of every core point in it (a queue of seeds). A non-core point reached
 *   from a core point is a border point; a point that no cluster reaches is noise.
 * Border points next to two clusters go to the cluster that reaches them first, so the result
 * depends on the visiting order only for those points. Deterministic, no AI.
 */
import { distance, showPoint, type Metric } from './kmeans';

export const DBSCAN_LIMITS = { maxPoints: 20, maxValue: 1000, maxMinPts: 20 } as const;

export type DbKind = 'core' | 'border' | 'noise';

export interface DbscanInput {
  points: number[][];
  eps: number;
  minPts: number;
  metric: Metric;
}

export interface DbscanEvent {
  /** 0-based index of the point this step is about. */
  point: number;
  /** Cluster number (1-based) the point is in after this step; 0 = noise or not yet placed. */
  cluster: number;
  note: string;
  /** Cluster of every point after this step (0 = none yet / noise). */
  labels: number[];
}

export interface DbscanResult {
  input: DbscanInput;
  names: string[];
  /** Neighbourhood of every point (0-based indices, the point itself included). */
  neighbours: number[][];
  kinds: DbKind[];
  /** Final cluster of every point, 1-based; 0 = noise. */
  labels: number[];
  clusters: number[][];
  noise: number[];
  events: DbscanEvent[];
  answer: string;
}

export const dbName = (i: number) => `P${i + 1}`;
const list = (ids: readonly number[]) => ids.map(dbName).join(', ');

export function parseDbscan(pointsText: string, epsText: string, minPtsText: string, metric: Metric): { values?: DbscanInput; error?: string } {
  const clean = pointsText.replace(/[−–]/g, '-').trim();
  if (!clean) return { error: 'Type the points, like (2, 10), (2, 5), (8, 4), or plain numbers for points on a line.' };
  const number = '-?(?:\\d+\\.?\\d*|\\.\\d+)';
  let points: number[][];
  if (/[();\n]/.test(clean)) {
    const groups = clean.includes('(') ? [...clean.matchAll(/\(([^()]*)\)/g)].map((m) => m[1]!) : clean.split(/[;\n]+/);
    points = [];
    for (const raw of groups.map((g) => g.trim()).filter(Boolean)) {
      const m = new RegExp(`^(${number})\\s*[,\\s]\\s*(${number})$`).exec(raw);
      if (!m) return { error: `"${raw.slice(0, 16)}" is not a point. Write each point as two numbers, like (2, 10).` };
      points.push([Number(m[1]), Number(m[2])]);
    }
  } else {
    const parts = clean.split(/[\s,]+/).filter(Boolean);
    const bad = parts.find((p) => !new RegExp(`^${number}$`).test(p));
    if (bad !== undefined) return { error: `"${bad.slice(0, 16)}" is not a number.` };
    points = parts.map((p) => [Number(p)]);
  }
  if (points.length < 2) return { error: 'Type at least 2 points.' };
  if (points.length > DBSCAN_LIMITS.maxPoints) return { error: `Use at most ${DBSCAN_LIMITS.maxPoints} points.` };
  if (points.flat().some((v) => Math.abs(v) > DBSCAN_LIMITS.maxValue)) return { error: `Keep the coordinates between −${DBSCAN_LIMITS.maxValue} and ${DBSCAN_LIMITS.maxValue}.` };
  const eps = Number(epsText.trim());
  if (!epsText.trim() || !Number.isFinite(eps) || eps <= 0) return { error: 'ε (the neighbourhood radius) must be a number above 0.' };
  if (eps > 2 * DBSCAN_LIMITS.maxValue) return { error: `Keep ε at most ${2 * DBSCAN_LIMITS.maxValue}.` };
  const minPts = Number(minPtsText.trim());
  if (!Number.isInteger(minPts) || minPts < 1 || minPts > DBSCAN_LIMITS.maxMinPts) return { error: `MinPts must be a whole number from 1 to ${DBSCAN_LIMITS.maxMinPts}.` };
  return { values: { points, eps, minPts, metric } };
}

/** Distances are compared with a tiny tolerance so that, say, √2 ≤ 1.414213562 behaves as a person expects. */
const within = (d: number, eps: number) => d <= eps + 1e-9;

export function solveDbscan(input: DbscanInput): DbscanResult {
  const { points, eps, minPts, metric } = input;
  const n = points.length;
  const names = points.map((_, i) => dbName(i));
  const neighbours = points.map((p) => points.flatMap((q, j) => (within(distance(p, q, metric), eps) ? [j] : [])));
  const isCore = neighbours.map((nb) => nb.length >= minPts);
  const labels = Array<number>(n).fill(0);
  const visited = Array<boolean>(n).fill(false);
  const events: DbscanEvent[] = [];
  const push = (point: number, note: string) => events.push({ point, cluster: labels[point]!, note, labels: [...labels] });
  const count = (nb: number[]) => `${nb.length} point${nb.length === 1 ? '' : 's'} within ε (${list(nb)})`;
  let c = 0;
  for (let i = 0; i < n; i++) {
    if (visited[i]) continue;
    visited[i] = true;
    const nb = neighbours[i]!;
    if (!isCore[i]) {
      push(i, `${dbName(i)} has ${count(nb)}, fewer than MinPts = ${minPts}, and no cluster has reached it: noise for now.`);
      continue;
    }
    c++;
    labels[i] = c;
    push(i, `${dbName(i)} has ${count(nb)}, at least MinPts = ${minPts}: a core point, so it starts cluster ${c}.`);
    const queue = nb.filter((j) => j !== i);
    const queued = new Set(queue);
    queued.add(i);
    while (queue.length) {
      const j = queue.shift()!;
      const was = labels[j]!;
      const wasVisited = visited[j]!;
      if (was !== 0) continue; // already in a cluster (cannot happen for queued points of this cluster, kept for safety)
      labels[j] = c;
      visited[j] = true;
      if (isCore[j]) {
        const fresh = neighbours[j]!.filter((q) => !queued.has(q) && labels[q] === 0);
        for (const q of fresh) {
          queue.push(q);
          queued.add(q);
        }
        push(j, `${dbName(j)} joins cluster ${c}. It has ${count(neighbours[j]!)}, so it is a core point too${fresh.length ? ` and adds ${list(fresh)} to the cluster's queue` : ''}.`);
      } else {
        push(j, `${dbName(j)} joins cluster ${c} as a border point: it is within ε of a core point but has only ${neighbours[j]!.length} of ${minPts} points itself${wasVisited ? ' (it was marked noise earlier)' : ''}.`);
      }
    }
  }
  const kinds: DbKind[] = labels.map((l, i) => (isCore[i] ? 'core' : l ? 'border' : 'noise'));
  const clusters = Array.from({ length: c }, (_, k) => labels.flatMap((l, i) => (l === k + 1 ? [i] : [])));
  const noise = labels.flatMap((l, i) => (l === 0 ? [i] : []));
  const nCore = kinds.filter((k) => k === 'core').length;
  const nBorder = kinds.filter((k) => k === 'border').length;
  const head = c === 0 ? 'No clusters: no point has MinPts neighbours, so every point is noise.' : `${c} cluster${c === 1 ? '' : 's'}: ${clusters.map((m, k) => `C${k + 1} = {${list(m)}}`).join(', ')}.`;
  const tail = c === 0 ? '' : ` ${nCore} core, ${nBorder} border, ${noise.length} noise${noise.length ? ` (${list(noise)})` : ''}.`;
  return { input, names, neighbours, kinds, labels, clusters, noise, events, answer: head + tail };
}

/** The table row text for one point, e.g. "(2, 10)". */
export const dbPoint = (p: readonly number[]) => showPoint(p);
/** 4 significant figures, with a proper minus sign. */
export const dbShow = (v: number) => String(Number(v.toPrecision(4))).replace('-', '−');
