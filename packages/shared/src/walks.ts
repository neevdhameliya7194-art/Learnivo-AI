/**
 * Counting walks with powers of the adjacency matrix. For a graph with adjacency matrix A,
 * entry (i, j) of A^k is the number of walks of length k from i to j (vertices and edges may
 * repeat). Each power is the previous one times A:
 *   A^k[i][j] = Σ_m A^(k−1)[i][m] · A[m][j]
 * Also: closed walks of length 3 give the triangles, trace(A³)/6 in an undirected graph and
 * trace(A³)/3 directed 3-cycles in a directed one. Edges "a-b" go both ways, arcs "a>b" one way.
 * No loops or repeated edges. Deterministic, no AI.
 */

export const WALKS_LIMITS = { maxVertices: 8, maxK: 8, maxName: 3, maxListed: 12 } as const;

export interface WalksInput {
  vertices: string[];
  /** Arcs as index pairs; an undirected edge appears in both directions. */
  arcs: [number, number][];
  directed: boolean;
  from: number;
  to: number;
  k: number;
}

export interface WalksStep {
  power: number;
  matrix: number[][];
  /** The sum for entry (from, to) of this power. */
  terms: { via: number; left: number; right: number }[];
  value: number;
  note: string;
}

export interface WalksResult {
  input: WalksInput;
  adjacency: number[][];
  steps: WalksStep[];
  count: number;
  /** Up to WALKS_LIMITS.maxListed walks from `from` to `to` of length k, as vertex names. */
  listed: string[][];
  /** trace(A³) and the triangles (undirected) or directed 3-cycles it gives. */
  trace3: number;
  triangles: number;
  answer: string;
}

export function parseWalks(edgesText: string, fromText: string, toText: string, kText: string): { values?: WalksInput; error?: string } {
  const L = WALKS_LIMITS;
  const tokens = edgesText.split(/[\s,;]+/).filter(Boolean);
  if (!tokens.length) return { error: 'Type the edges, such as 1-2 2-3 3-1 (a-b goes both ways, a>b one way).' };
  const vertices: string[] = [];
  const add = (v: string) => {
    if (!vertices.includes(v)) vertices.push(v);
    return vertices.indexOf(v);
  };
  const arcs: [number, number][] = [];
  let directed = false;
  let undirected = false;
  for (const t of tokens) {
    const m = /^([A-Za-z0-9]+)([->])([A-Za-z0-9]+)$/.exec(t);
    if (!m) return { error: `"${t.slice(0, 12)}" is not an edge. Write a-b for an edge or a>b for an arc.` };
    const [, a, op, b] = m;
    for (const v of [a!, b!]) if (v.length > L.maxName) return { error: `"${v}" is too long; use vertex names of up to ${L.maxName} letters or digits.` };
    if (a === b) return { error: `${t} is a loop; this lab has no loops.` };
    const i = add(a!);
    const j = add(b!);
    if (vertices.length > L.maxVertices) return { error: `Use at most ${L.maxVertices} vertices.` };
    if (op === '>') directed = true;
    else undirected = true;
    const pairs: [number, number][] = op === '>' ? [[i, j]] : [
      [i, j],
      [j, i],
    ];
    for (const [x, y] of pairs) {
      if (arcs.some(([p, q]) => p === x && q === y)) return { error: `The edge between ${a} and ${b} is listed twice.` };
      arcs.push([x, y]);
    }
  }
  if (directed && undirected) return { error: 'Use only a-b edges (undirected) or only a>b arcs (directed), not both.' };
  const from = vertices.indexOf(fromText.trim());
  if (from < 0) return { error: `Start vertex "${fromText.trim().slice(0, 8)}" is not in the graph.` };
  const to = vertices.indexOf(toText.trim());
  if (to < 0) return { error: `End vertex "${toText.trim().slice(0, 8)}" is not in the graph.` };
  const k = kText.trim() ? Number(kText.trim()) : NaN;
  if (!Number.isInteger(k) || k < 1 || k > L.maxK) return { error: `The walk length must be a whole number from 1 to ${L.maxK}.` };
  return { values: { vertices, arcs, directed, from, to, k } };
}

function multiply(a: number[][], b: number[][]): number[][] {
  const n = a.length;
  return a.map((row) => Array.from({ length: n }, (_, j) => row.reduce((s, x, m) => s + x * b[m]![j]!, 0)));
}

export function solveWalks(input: WalksInput): WalksResult {
  const { vertices, arcs, directed, from, to, k } = input;
  const n = vertices.length;
  const A = Array.from({ length: n }, () => Array<number>(n).fill(0));
  for (const [i, j] of arcs) A[i]![j] = 1;
  const name = (i: number) => vertices[i]!;
  const steps: WalksStep[] = [];
  let P = A.map((r) => [...r]);
  steps.push({
    power: 1,
    matrix: P,
    terms: [],
    value: A[from]![to]!,
    note: `A¹ = A: entry (${name(from)}, ${name(to)}) is ${A[from]![to]}, because there ${A[from]![to] ? 'is an' : 'is no'} ${directed ? 'arc' : 'edge'} from ${name(from)} to ${name(to)}.`,
  });
  for (let p = 2; p <= k; p++) {
    const prev = P;
    P = multiply(prev, A);
    const terms = Array.from({ length: n }, (_, m) => ({ via: m, left: prev[from]![m]!, right: A[m]![to]! }));
    const used = terms.filter((t) => t.left && t.right);
    const value = P[from]![to]!;
    const sum = used.length ? used.map((t) => `${t.left}·${t.right} (via ${name(t.via)})`).join(' + ') : 'no vertex m has both terms non-zero';
    steps.push({ power: p, matrix: P, terms, value, note: `A${sup(p)} = A${sup(p - 1)} · A: entry (${name(from)}, ${name(to)}) = Σ A${sup(p - 1)}[${name(from)}][m] · A[m][${name(to)}] = ${sum} = ${value}. Every walk of length ${p} is a walk of length ${p - 1} to some m, then the step m → ${name(to)}.` });
  }
  const count = P[from]![to]!;

  // List some walks by depth-first search (an independent count for small k).
  const listed: string[][] = [];
  const path = [from];
  const dfs = (v: number, left: number) => {
    if (listed.length >= WALKS_LIMITS.maxListed) return;
    if (left === 0) {
      if (v === to) listed.push(path.map(name));
      return;
    }
    for (let w = 0; w < n; w++)
      if (A[v]![w]) {
        path.push(w);
        dfs(w, left - 1);
        path.pop();
      }
  };
  dfs(from, k);

  const A3 = multiply(multiply(A, A), A);
  const trace3 = A3.reduce((s, row, i) => s + row[i]!, 0);
  const triangles = trace3 / (directed ? 3 : 6);
  const tri = directed ? `${triangles} directed 3-cycle${triangles === 1 ? '' : 's'} (trace of A³ / 3 = ${trace3} / 3)` : `${triangles} triangle${triangles === 1 ? '' : 's'} (trace of A³ / 6 = ${trace3} / 6)`;
  const answer = `${count} walk${count === 1 ? '' : 's'} of length ${k} from ${name(from)} to ${name(to)} (entry (${name(from)}, ${name(to)}) of A${sup(k)}). The graph has ${tri}.`;
  return { input, adjacency: A, steps, count, listed, trace3, triangles, answer };
}

const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
function sup(p: number): string {
  return [...String(p)].map((d) => SUP[Number(d)]).join('');
}
