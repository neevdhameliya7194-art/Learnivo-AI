/**
 * Graphic degree sequences by the Havel–Hakimi algorithm. A list of degrees is graphic when some
 * simple graph (no loops, no repeated edges) has exactly those degrees. Each step takes the vertex
 * with the largest remaining degree d, joins it to the d vertices with the next largest degrees,
 * and lowers each of their degrees by 1. The list is graphic exactly when this ends with all
 * zeros; the joins made along the way build such a graph. Ties go to the earlier vertex.
 * Deterministic, no AI.
 */

export const HAVEL_LIMITS = { maxVertices: 10, maxDegree: 9 } as const;

export interface HavelInput {
  degrees: number[];
}

export interface HavelStep {
  /** Index of the vertex taken (0-based, in input order). */
  vertex: number;
  degree: number;
  /** Vertices it is joined to. */
  joined: number[];
  /** Remaining degree of every vertex before and after the step. */
  before: number[];
  after: number[];
  /** The sorted remaining sequence after the step, without the vertex taken. */
  sortedAfter: number[];
  note: string;
}

export interface HavelResult {
  input: HavelInput;
  graphic: boolean;
  steps: HavelStep[];
  edges: [number, number][];
  /** Why it failed, when it did. */
  reason: string;
  /** Erdős–Gallai: for each k, the left side, the right side and whether it holds (on the sorted list). */
  erdosGallai: { k: number; left: number; right: number; ok: boolean }[];
  answer: string;
}

export const havelName = (i: number) => `v${i + 1}`;

export function parseHavel(text: string): { values?: HavelInput; error?: string } {
  const parts = text.replace(/[()[\]{}]/g, ' ').split(/[\s,;]+/).filter(Boolean);
  if (!parts.length) return { error: 'Type the degrees, such as 3 3 2 2 1 1.' };
  if (parts.length > HAVEL_LIMITS.maxVertices) return { error: `Use at most ${HAVEL_LIMITS.maxVertices} vertices.` };
  const degrees: number[] = [];
  for (const p of parts) {
    const v = Number(p.replace(/[−–]/g, '-'));
    if (!Number.isInteger(v)) return { error: `"${p}" is not a whole number.` };
    if (v < 0) return { error: 'A degree cannot be negative.' };
    if (v > HAVEL_LIMITS.maxDegree) return { error: `Keep each degree at most ${HAVEL_LIMITS.maxDegree}.` };
    degrees.push(v);
  }
  return { values: { degrees } };
}

const byDegree = (rem: number[], alive: boolean[]) =>
  rem
    .map((d, i) => ({ d, i }))
    .filter((x) => alive[x.i])
    .sort((a, b) => b.d - a.d || a.i - b.i);

export function erdosGallai(degrees: readonly number[]): { k: number; left: number; right: number; ok: boolean }[] {
  const d = [...degrees].sort((a, b) => b - a);
  const n = d.length;
  const out: { k: number; left: number; right: number; ok: boolean }[] = [];
  let left = 0;
  for (let k = 1; k <= n; k++) {
    left += d[k - 1]!;
    let right = k * (k - 1);
    for (let i = k; i < n; i++) right += Math.min(d[i]!, k);
    out.push({ k, left, right, ok: left <= right });
  }
  return out;
}

export function solveHavel(input: HavelInput): HavelResult {
  const { degrees } = input;
  const n = degrees.length;
  const rem = degrees.slice();
  const alive = degrees.map(() => true);
  const steps: HavelStep[] = [];
  const edges: [number, number][] = [];
  const sum = degrees.reduce((a, b) => a + b, 0);
  let reason = '';
  if (sum % 2) reason = `The degrees add up to ${sum}, an odd number, but every edge adds 2 to the total (handshake lemma).`;
  else {
    for (;;) {
      const order = byDegree(rem, alive);
      if (!order.length || order[0]!.d === 0) break;
      const top = order[0]!;
      const others = order.slice(1);
      const before = rem.slice();
      const usable = others.filter((x) => x.d > 0).length;
      if (top.d > usable) {
        reason = `${havelName(top.i)} still needs ${top.d} neighbour${top.d === 1 ? '' : 's'}, but only ${usable} other ${usable === 1 ? 'vertex has' : 'vertices have'} degree left.`;
        steps.push({ vertex: top.i, degree: top.d, joined: [], before, after: before, sortedAfter: order.map((x) => x.d), note: `Take ${havelName(top.i)} (degree ${top.d}): ${reason} Not graphic.` });
        break;
      }
      const joined = others.slice(0, top.d).map((x) => x.i);
      alive[top.i] = false;
      rem[top.i] = 0;
      for (const j of joined) {
        rem[j]!--;
        edges.push([top.i, j]);
      }
      const sortedAfter = byDegree(rem, alive).map((x) => x.d);
      steps.push({
        vertex: top.i,
        degree: top.d,
        joined,
        before,
        after: rem.slice(),
        sortedAfter,
        note: `Take ${havelName(top.i)} (degree ${top.d}) and join it to ${joined.map(havelName).join(', ')}, the ${top.d === 1 ? 'vertex with the next largest degree' : `${top.d} vertices with the next largest degrees`}; each loses 1. Left: ${sortedAfter.join(', ') || 'nothing'}.`,
      });
    }
  }
  const graphic = !reason;
  const eg = erdosGallai(degrees);
  const sorted = [...degrees].sort((a, b) => b - a).join(', ');
  const answer = graphic
    ? `Graphic: ${sorted} is the degree sequence of a simple graph with ${n} vertices and ${edges.length} edge${edges.length === 1 ? '' : 's'}.`
    : `Not graphic: ${reason}`;
  return { input, graphic, steps, edges, reason, erdosGallai: eg, answer };
}
