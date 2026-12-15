/**
 * Counting spanning trees with Kirchhoff's matrix-tree theorem.
 * The Laplacian L = D − A (degree matrix minus adjacency matrix, parallel edges counted with
 * multiplicity) is built from an edge list. Deleting the row and column of any one vertex leaves
 * a minor whose determinant is the number of spanning trees τ(G). The determinant is found by
 * fraction-free (Bareiss) elimination; the minor of a Laplacian is positive semidefinite, so no row
 * swaps are needed and a zero pivot means τ(G) = 0 (the graph is disconnected). The spanning trees
 * themselves are listed by trying every set of n − 1 edges, as an independent check.
 * Deterministic, no AI.
 */

export const SPANTREE_LIMITS = { maxVertices: 7, maxEdges: 21, maxListed: 300 } as const;

export interface SpanEdge {
  u: number;
  v: number;
}

export interface SpanInput {
  vertices: string[];
  edges: SpanEdge[];
  /** Index of the vertex whose row and column are deleted. */
  removed: number;
}

export interface SpanResult {
  input: SpanInput;
  degree: number[];
  adjacency: number[][];
  laplacian: number[][];
  minor: number[][];
  /** Elimination pivots as reduced fractions, e.g. "8/3"; empty for a one-vertex minor of size 0. */
  pivots: string[];
  count: number;
  connected: boolean;
  /** Spanning trees as lists of edge indices, at most SPANTREE_LIMITS.maxListed. */
  trees: number[][];
  steps: string[];
  answer: string;
}

export const SPANTREE_EXAMPLES = [
  { label: 'Square and a diagonal', edges: 'A-B B-C C-D D-A A-C', removed: 'A' },
  { label: 'Complete graph K4', edges: 'A-B A-C A-D B-C B-D C-D', removed: 'A' },
  { label: 'Bipartite K2,3', edges: 'A-X A-Y A-Z B-X B-Y B-Z', removed: 'A' },
  { label: 'Parallel edges', edges: 'A-B A-B B-C C-A', removed: 'C' },
];

export function parseSpanTree(edgesText: string, removedText: string): { values?: SpanInput; error?: string } {
  const tokens = edgesText
    .split(/[\s,;]+/)
    .map((t) => t.trim())
    .filter(Boolean);
  if (!tokens.length) return { error: 'Type at least one edge, such as A-B.' };
  const vertices: string[] = [];
  const edges: SpanEdge[] = [];
  const id = (name: string) => {
    let k = vertices.indexOf(name);
    if (k < 0) {
      vertices.push(name);
      k = vertices.length - 1;
    }
    return k;
  };
  for (const t of tokens) {
    const m = /^([A-Za-z0-9]{1,3})[-–—]([A-Za-z0-9]{1,3})$/.exec(t);
    if (!m) return { error: `"${t}" is not an edge: write two vertex names joined by a dash, such as A-B.` };
    const a = m[1]!.toUpperCase();
    const b = m[2]!.toUpperCase();
    if (a === b) return { error: `"${t}" is a loop; a loop is never part of a spanning tree, so leave it out.` };
    edges.push({ u: id(a), v: id(b) });
  }
  if (vertices.length > SPANTREE_LIMITS.maxVertices) return { error: `Use at most ${SPANTREE_LIMITS.maxVertices} vertices.` };
  if (edges.length > SPANTREE_LIMITS.maxEdges) return { error: `Use at most ${SPANTREE_LIMITS.maxEdges} edges.` };
  const r = removedText.trim().toUpperCase();
  const removed = r === '' ? 0 : vertices.indexOf(r);
  if (removed < 0) return { error: `Vertex "${removedText.trim()}" is not in the graph, so its row and column cannot be deleted.` };
  return { values: { vertices, edges, removed } };
}

const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));
const frac = (p: number, q: number) => {
  const g = gcd(p, q) || 1;
  const [a, b] = [p / g, q / g];
  const s = (b < 0 ? -a : a) < 0 ? '−' : '';
  const num = Math.abs(a);
  const den = Math.abs(b);
  return den === 1 ? `${s}${num}` : `${s}${num}/${den}`;
};

/** Determinant by Bareiss elimination without row swaps; returns the pivots and determinant (0 at the first zero pivot). */
export function spanTreeDeterminant(m: number[][]): { det: number; leading: number[] } {
  const n = m.length;
  if (n === 0) return { det: 1, leading: [] };
  const a = m.map((row) => [...row]);
  const leading: number[] = [];
  let prev = 1;
  for (let k = 0; k < n; k++) {
    const p = a[k]![k]!;
    leading.push(p);
    if (p === 0) return { det: 0, leading };
    for (let i = k + 1; i < n; i++)
      for (let j = k + 1; j < n; j++) a[i]![j] = (a[i]![j]! * p - a[i]![k]! * a[k]![j]!) / prev;
    prev = p;
  }
  return { det: leading[n - 1]!, leading };
}

function isTree(nv: number, edges: SpanEdge[], pick: number[]): boolean {
  const parent = Array.from({ length: nv }, (_, i) => i);
  const find = (x: number): number => (parent[x] === x ? x : (parent[x] = find(parent[x]!)));
  for (const k of pick) {
    const a = find(edges[k]!.u);
    const b = find(edges[k]!.v);
    if (a === b) return false;
    parent[a] = b;
  }
  return true;
}

/** Every spanning tree, by trying every set of n − 1 edges (the independent check). */
export function listSpanningTrees(nv: number, edges: SpanEdge[], limit = Infinity): { trees: number[][]; total: number } {
  const trees: number[][] = [];
  let total = 0;
  const need = nv - 1;
  const pick: number[] = [];
  const go = (start: number) => {
    if (pick.length === need) {
      if (isTree(nv, edges, pick)) {
        total += 1;
        if (trees.length < limit) trees.push([...pick]);
      }
      return;
    }
    for (let k = start; k <= edges.length - (need - pick.length); k++) {
      pick.push(k);
      go(k + 1);
      pick.pop();
    }
  };
  go(0);
  return { trees, total };
}

/** An edge as "A-B"; a parallel edge gets its copy number, as "A-B #2". */
export function showSpanEdge(input: SpanInput, k: number): string {
  const e = input.edges[k]!;
  const same = (x: SpanEdge) => (x.u === e.u && x.v === e.v) || (x.u === e.v && x.v === e.u);
  const total = input.edges.filter(same).length;
  const copy = input.edges.slice(0, k + 1).filter(same).length;
  return `${input.vertices[e.u]}-${input.vertices[e.v]}${total > 1 ? ` #${copy}` : ''}`;
}

export function solveSpanTree(input: SpanInput): SpanResult {
  const { vertices, edges, removed } = input;
  const n = vertices.length;
  const adjacency = Array.from({ length: n }, () => Array<number>(n).fill(0));
  for (const e of edges) {
    adjacency[e.u]![e.v]! += 1;
    adjacency[e.v]![e.u]! += 1;
  }
  const degree = adjacency.map((row) => row.reduce((s, x) => s + x, 0));
  const laplacian = adjacency.map((row, i) => row.map((x, j) => (i === j ? degree[i]! : x === 0 ? 0 : -x)));
  const keep = vertices.map((_, i) => i).filter((i) => i !== removed);
  const minor = keep.map((i) => keep.map((j) => laplacian[i]![j]!));
  const { det, leading } = spanTreeDeterminant(minor);
  const pivots = leading.map((d, k) => frac(d, k === 0 ? 1 : leading[k - 1]!));
  const listed = listSpanningTrees(n, edges, SPANTREE_LIMITS.maxListed);
  const connected = det > 0;
  const name = vertices[removed]!;
  const size = `${minor.length}×${minor.length}`;
  const parallel = edges.length !== new Set(edges.map((e) => [Math.min(e.u, e.v), Math.max(e.u, e.v)].join('-'))).size;
  const steps = [
    `Degrees: ${vertices.map((v, i) => `${v} ${degree[i]}`).join(', ')}.`,
    `Laplacian L = D − A: each diagonal entry is the degree, and entry (i, j) is −(number of edges between i and j)${parallel ? ', so parallel edges count more than once' : ''}.`,
    `Delete row and column ${name}: a ${size} minor.`,
    minor.length === 0
      ? 'The minor is empty, and its determinant is 1 by convention.'
      : det === 0
        ? `Eliminating without row swaps gives pivots ${pivots.join(', ')}; a zero pivot means the determinant is 0.`
        : `Eliminating without row swaps gives pivots ${pivots.join(', ')}; their product is the determinant, ${det}.`,
    det === 0 ? 'τ(G) = 0: the graph is disconnected, so no spanning tree exists.' : `τ(G) = ${det}. Listing every set of ${n - 1} edges without a cycle finds the same ${listed.total}.`,
  ];
  const answer =
    det === 0
      ? `0 spanning trees: the graph is disconnected, and the ${size} minor of the Laplacian has determinant 0.`
      : `${det} spanning ${det === 1 ? 'tree' : 'trees'}: delete row and column ${name} of the Laplacian, and the ${size} minor left has determinant ${det}.`;
  return { input, degree, adjacency, laplacian, minor, pivots, count: det, connected, trees: listed.trees, steps, answer };
}
