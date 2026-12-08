/**
 * k-means clustering by hand: distances from every point to every centroid, the assignment,
 * the new centroids, repeated until nothing moves. Deterministic, no AI. Points have one or
 * two coordinates, as in exam questions.
 */

export const KMEANS_LIMITS = { maxPoints: 12, maxK: 4, maxIterations: 12, maxValue: 10000 } as const;

export type Metric = 'euclidean' | 'manhattan';
export const METRIC_INFO: Record<Metric, { name: string; formula: string }> = {
  euclidean: { name: 'Euclidean', formula: 'd = √((x₁ − x₂)² + (y₁ − y₂)²)' },
  manhattan: { name: 'Manhattan', formula: 'd = |x₁ − x₂| + |y₁ − y₂|' },
};

/** "2 10; 2 5; 8 4" or "(2,10), (2,5), (8,4)" for 2-D; "2 4 10 12" for 1-D. */
export function parsePoints(text: string): { points?: number[][]; error?: string } {
  const clean = text.replace(/[−–]/g, '-').trim();
  if (!clean) return { error: 'Type the points, like (2, 10), (2, 5), (8, 4), or plain numbers for one dimension.' };
  const number = '-?(?:\\d+\\.?\\d*|\\.\\d+)';
  let points: number[][];
  if (/[();\n]/.test(clean)) {
    const groups = clean.includes('(') ? [...clean.matchAll(/\(([^()]*)\)/g)].map((m) => m[1]!) : clean.split(/[;\n]+/);
    const parts = groups.map((g) => g.trim()).filter(Boolean);
    points = [];
    for (const p of parts) {
      const m = new RegExp(`^(${number})\\s*[,\\s]\\s*(${number})$`).exec(p);
      if (!m) return { error: `"${p.slice(0, 16)}" is not a point. Write each point as two numbers, like (2, 10).` };
      points.push([Number(m[1]), Number(m[2])]);
    }
  } else {
    const parts = clean.split(/[\s,]+/).filter(Boolean);
    const bad = parts.find((p) => !new RegExp(`^${number}$`).test(p));
    if (bad !== undefined) return { error: `"${bad.slice(0, 16)}" is not a number.` };
    points = parts.map((p) => [Number(p)]);
  }
  if (points.length < 2) return { error: 'Type at least 2 points.' };
  if (points.length > KMEANS_LIMITS.maxPoints) return { error: `Use at most ${KMEANS_LIMITS.maxPoints} points.` };
  if (points.flat().some((v) => Math.abs(v) > KMEANS_LIMITS.maxValue)) return { error: `Keep the values between −${KMEANS_LIMITS.maxValue} and ${KMEANS_LIMITS.maxValue}.` };
  return { points };
}

/** "1 4 7": the numbers of the points used as the first centroids. */
export function parseStarts(text: string, pointCount: number): { starts?: number[]; error?: string } {
  const parts = text.split(/[\s,;]+/).filter(Boolean);
  if (parts.length < 2) return { error: 'Choose at least 2 starting points, like 1 4.' };
  if (parts.length > KMEANS_LIMITS.maxK) return { error: `Use at most ${KMEANS_LIMITS.maxK} clusters.` };
  if (parts.some((p) => !/^\d+$/.test(p))) return { error: 'Write the starting centroids as point numbers, like 1 4 7.' };
  const starts = parts.map(Number);
  const bad = starts.find((s) => s < 1 || s > pointCount);
  if (bad !== undefined) return { error: `There is no point ${bad}; the points are numbered 1 to ${pointCount}.` };
  if (new Set(starts).size !== starts.length) return { error: 'Each starting point can be used only once.' };
  if (starts.length >= pointCount) return { error: 'Use fewer clusters than points.' };
  return { starts };
}

const r3 = (v: number) => {
  const x = Number(v.toFixed(3));
  return Object.is(x, -0) ? 0 : x;
};
export const showCoord = (v: number) => String(r3(v)).replace('-', '−');
export const showPoint = (p: readonly number[]) => (p.length === 1 ? showCoord(p[0]!) : `(${p.map(showCoord).join(', ')})`);

export function distance(a: readonly number[], b: readonly number[], metric: Metric): number {
  const diffs = a.map((v, i) => Math.abs(v - b[i]!));
  return metric === 'manhattan' ? diffs.reduce((s, d) => s + d, 0) : Math.hypot(...diffs);
}

export interface KMeansIteration {
  iteration: number;
  /** Centroids used for this assignment. */
  centroids: number[][];
  /** distances[point][cluster]. */
  distances: number[][];
  /** Cluster index of every point. */
  assign: number[];
  /** Centroids after the update. */
  updated: number[][];
  /** Points that changed cluster compared with the previous iteration (1-based). */
  moved: number[];
  notes: string[];
}
export interface KMeansResult {
  k: number;
  iterations: KMeansIteration[];
  /** Final clusters as lists of point numbers (1-based). */
  clusters: number[][];
  centroids: number[][];
  converged: boolean;
  /** Sum of squared Euclidean distances from each point to its centroid. */
  sse: number;
}

/**
 * Standard k-means. A point equally near two centroids goes to the lower-numbered cluster.
 * A cluster that loses all its points keeps its old centroid. Stops when no point changes cluster.
 */
export function kmeans(points: readonly number[][], starts: readonly number[], metric: Metric): KMeansResult {
  const k = starts.length;
  let centroids = starts.map((s) => [...points[s - 1]!]);
  let previous: number[] | null = null;
  const iterations: KMeansIteration[] = [];
  let converged = false;
  for (let it = 1; it <= KMEANS_LIMITS.maxIterations; it++) {
    const distances = points.map((p) => centroids.map((c) => distance(p, c, metric)));
    const notes: string[] = [];
    const assign = distances.map((row, i) => {
      const best = Math.min(...row);
      const first = row.findIndex((d) => Math.abs(d - best) < 1e-9);
      if (row.filter((d) => Math.abs(d - best) < 1e-9).length > 1) notes.push(`Point ${i + 1} is equally near more than one centroid; it goes to the lower-numbered cluster, C${first + 1}.`);
      return first;
    });
    const updated = centroids.map((c, j) => {
      const members = points.filter((_, i) => assign[i] === j);
      if (!members.length) {
        notes.push(`C${j + 1} has no points, so its centroid stays at ${showPoint(c)}.`);
        return [...c];
      }
      return c.map((_, d) => members.reduce((s, p) => s + p[d]!, 0) / members.length);
    });
    const moved = previous ? assign.flatMap((a, i) => (a !== previous![i] ? [i + 1] : [])) : assign.map((_, i) => i + 1);
    iterations.push({ iteration: it, centroids: centroids.map((c) => [...c]), distances, assign, updated, moved: previous ? moved : [], notes });
    if (previous && moved.length === 0) {
      converged = true;
      break;
    }
    previous = assign;
    centroids = updated;
  }
  const last = iterations[iterations.length - 1]!;
  const clusters = Array.from({ length: k }, (_, j) => last.assign.flatMap((a, i) => (a === j ? [i + 1] : [])));
  const sse = points.reduce((s, p, i) => s + distance(p, last.updated[last.assign[i]!]!, 'euclidean') ** 2, 0);
  return { k, iterations, clusters, centroids: last.updated, converged, sse };
}
