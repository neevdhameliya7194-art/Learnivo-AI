/**
 * Cut vertices (articulation points), bridges and blocks of a simple undirected graph by
 * Tarjan's depth-first search with discovery times and low values. The search starts at the
 * chosen vertex, visits neighbours in name order and starts any further tree at the unvisited
 * vertex with the smallest name.
 *   low(u) = the smallest discovery time reachable from u's subtree using at most one back edge.
 *   A non-root u is a cut vertex if some tree child v has low(v) ≥ disc(u);
 *   the root is a cut vertex if it has two or more tree children;
 *   a tree edge u–v is a bridge if low(v) > disc(u).
 * Blocks (biconnected components) come from the usual stack of edges. Deterministic, no AI.
 */

export const CUTV_LIMITS = { maxVertices: 12, maxEdges: 24 } as const;

export interface CutvEdge {
  u: number;
  v: number;
}

export interface CutvInput {
  vertices: string[];
  edges: CutvEdge[];
  /** Index of the vertex the search starts at. */
  start: number;
}

export type CutvKind = 'visit' | 'back' | 'return' | 'root';

export interface CutvRow {
  step: number;
  kind: CutvKind;
  /** The vertex being worked on. */
  at: number;
  /** The edge being looked at, if any (index into input.edges). */
  edge: number | null;
  disc: (number | null)[];
  low: (number | null)[];
  /** The DFS path from the current root to the current vertex. */
  path: number[];
  tree: number[];
  back: number[];
  cuts: number[];
  bridges: number[];
  note: string;
}

export interface CutvResult {
  input: CutvInput;
  rows: CutvRow[];
  disc: number[];
  low: number[];
  /** Tree parent of each vertex, −1 for a root. */
  parent: number[];
  roots: number[];
  tree: number[];
  back: number[];
  /** Cut vertices, in name order. */
  cuts: number[];
  /** Bridge edges (indices), in the order they were found. */
  bridges: number[];
  /** Blocks as lists of edge indices, in the order they were closed. */
  blocks: number[][];
  pieces: number;
  lines: string[];
  answer: string;
}

export const CUTV_EXAMPLES = [
  { label: 'Two triangles and a tail', edges: 'A-B B-C C-A C-D D-E E-F F-D D-G', start: 'A' },
  { label: 'A cycle (no cut vertex)', edges: 'A-B B-C C-D D-E E-A', start: 'A' },
  { label: 'A tree', edges: 'A-B A-C B-D B-E C-F', start: 'A' },
  { label: 'Bow tie', edges: 'A-B B-C C-A C-D D-E E-C', start: 'A' },
];

const byName = (names: string[]) => (a: number, b: number) => names[a]!.localeCompare(names[b]!, 'en', { numeric: true });

export function parseCutVertices(edgesText: string, startText: string): { values?: CutvInput; error?: string } {
  const tokens = edgesText
    .split(/[\s,;]+/)
    .map((t) => t.trim())
    .filter(Boolean);
  if (!tokens.length) return { error: 'Type at least one edge, such as A-B.' };
  const vertices: string[] = [];
  const edges: CutvEdge[] = [];
  const seen = new Set<string>();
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
    if (a === b) return { error: `"${t}" is a loop. Loops never change cut vertices or bridges, so leave them out.` };
    const key = [a, b].sort().join('-');
    if (seen.has(key)) return { error: `The edge ${a}-${b} is listed twice. This lab uses simple graphs, so list each edge once.` };
    seen.add(key);
    edges.push({ u: id(a), v: id(b) });
  }
  if (vertices.length > CUTV_LIMITS.maxVertices) return { error: `Use at most ${CUTV_LIMITS.maxVertices} vertices.` };
  if (edges.length > CUTV_LIMITS.maxEdges) return { error: `Use at most ${CUTV_LIMITS.maxEdges} edges.` };
  const s = startText.trim().toUpperCase();
  const start = s === '' ? 0 : vertices.indexOf(s);
  if (start < 0) return { error: `Vertex "${startText.trim()}" is not in the graph, so the search cannot start there.` };
  return { values: { vertices, edges, start } };
}

/** "A", "A and B", "A, B and C". */
export function cutvList(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

export function showCutvEdge(input: CutvInput, k: number, from?: number): string {
  const e = input.edges[k]!;
  const [a, b] = from === e.v ? [e.v, e.u] : [e.u, e.v];
  return `${input.vertices[a]}–${input.vertices[b]}`;
}

export function solveCutVertices(input: CutvInput): CutvResult {
  const { vertices, edges, start } = input;
  const n = vertices.length;
  const order = byName(vertices);
  const adj: { to: number; edge: number }[][] = vertices.map(() => []);
  edges.forEach((e, k) => {
    adj[e.u]!.push({ to: e.v, edge: k });
    adj[e.v]!.push({ to: e.u, edge: k });
  });
  for (const list of adj) list.sort((x, y) => order(x.to, y.to));

  const disc: (number | null)[] = Array(n).fill(null);
  const low: (number | null)[] = Array(n).fill(null);
  const parent: number[] = Array(n).fill(-1);
  const parentEdge: number[] = Array(n).fill(-1);
  const tree: number[] = [];
  const back: number[] = [];
  const cutSet = new Set<number>();
  const bridges: number[] = [];
  const blocks: number[][] = [];
  const edgeStack: number[] = [];
  const roots: number[] = [];
  const rows: CutvRow[] = [];
  const path: number[] = [];
  let time = 0;
  const V = (i: number) => vertices[i]!;
  const push = (kind: CutvKind, at: number, edge: number | null, note: string) =>
    rows.push({ step: rows.length + 1, kind, at, edge, disc: [...disc], low: [...low], path: [...path], tree: [...tree], back: [...back], cuts: [...cutSet].sort(order), bridges: [...bridges], note });

  const dfs = (u: number) => {
    disc[u] = low[u] = ++time;
    path.push(u);
    const p = parent[u]!;
    push('visit', u, p < 0 ? null : parentEdge[u]!, p < 0 ? `Start a search at ${V(u)}: disc(${V(u)}) = low(${V(u)}) = ${time}.` : `Go down the tree edge ${V(p)}–${V(u)}: disc(${V(u)}) = low(${V(u)}) = ${time}.`);
    let children = 0;
    for (const { to: w, edge: k } of adj[u]!) {
      if (k === parentEdge[u]) continue;
      if (disc[w] === null) {
        parent[w] = u;
        parentEdge[w] = k;
        tree.push(k);
        edgeStack.push(k);
        children++;
        dfs(w);
        const before = low[u]!;
        low[u] = Math.min(low[u]!, low[w]!);
        const parts: string[] = [`Back at ${V(u)} from ${V(w)}: low(${V(u)}) = min(${before}, low(${V(w)}) = ${low[w]}) = ${low[u]}.`];
        if (low[w]! >= disc[u]!) {
          const block: number[] = [];
          for (;;) {
            const top = edgeStack.pop()!;
            block.push(top);
            if (top === k) break;
          }
          blocks.push(block.reverse());
          if (parent[u]! >= 0) {
            const fresh = !cutSet.has(u);
            cutSet.add(u);
            parts.push(`low(${V(w)}) = ${low[w]} ≥ disc(${V(u)}) = ${disc[u]}, so nothing below ${V(w)} climbs above ${V(u)}: ${V(u)} is a cut vertex${fresh ? '' : ' (already found)'}.`);
          } else {
            parts.push(`${V(u)} is the root, so this test does not apply to it.`);
          }
          if (low[w]! > disc[u]!) {
            bridges.push(k);
            parts.push(`low(${V(w)}) = ${low[w]} > disc(${V(u)}) = ${disc[u]}: ${V(u)}–${V(w)} is a bridge.`);
          }
          parts.push(`Block closed: ${block.map((b) => showCutvEdge(input, b)).join(', ')}.`);
        } else {
          parts.push(`low(${V(w)}) = ${low[w]} < disc(${V(u)}) = ${disc[u]}: a back edge from below ${V(w)} climbs above ${V(u)}, so this child does not separate.`);
        }
        path.length = path.indexOf(u) + 1;
        push('return', u, k, parts.join(' '));
      } else if (disc[w]! < disc[u]!) {
        back.push(k);
        edgeStack.push(k);
        const before = low[u]!;
        low[u] = Math.min(low[u]!, disc[w]!);
        push('back', u, k, `Back edge ${V(u)}–${V(w)} to an ancestor: low(${V(u)}) = min(${before}, disc(${V(w)}) = ${disc[w]}) = ${low[u]}.`);
      }
      // disc[w] > disc[u]: a descendant already reached by another path; its back edge was counted there.
    }
    if (parent[u]! < 0) {
      if (children >= 2) cutSet.add(u);
      path.length = 0;
      push('root', u, null, children >= 2 ? `The root ${V(u)} has ${children} tree children, so removing it splits them apart: ${V(u)} is a cut vertex.` : `The root ${V(u)} has ${children === 1 ? 'only one tree child' : 'no tree children'}, so it is not a cut vertex.`);
    }
  };

  const rest = vertices.map((_, i) => i).sort(order);
  for (const s of [start, ...rest]) {
    if (disc[s] !== null) continue;
    roots.push(s);
    dfs(s);
  }

  const cuts = [...cutSet].sort(order);
  const pieces = roots.length;
  const cutNames = cuts.map(V);
  const bridgeNames = bridges.map((k) => showCutvEdge(input, k));
  const lines = [
    `Search order (disc): ${vertices.map((_, i) => i).sort((a, b) => disc[a]! - disc[b]!).map(V).join(', ')}`,
    `low values: ${vertices.map((_, i) => `${V(i)} ${low[i]}`).join(', ')}`,
    `Tree edges: ${tree.map((k) => showCutvEdge(input, k, parent[edges[k]!.v] === edges[k]!.u ? edges[k]!.u : edges[k]!.v)).join(', ')}`,
    `Back edges: ${back.length ? back.map((k) => showCutvEdge(input, k, disc[edges[k]!.u]! > disc[edges[k]!.v]! ? edges[k]!.u : edges[k]!.v)).join(', ') : 'none'}`,
    `Cut vertices: ${cutNames.length ? cutvList(cutNames) : 'none'}`,
    `Bridges: ${bridgeNames.length ? cutvList(bridgeNames) : 'none'}`,
    `Blocks: ${blocks.map((b) => `{${b.map((k) => showCutvEdge(input, k)).join(', ')}}`).join(' ')}`,
  ];
  const cutText = cutNames.length ? `Cut ${cutNames.length === 1 ? 'vertex' : 'vertices'}: ${cutvList(cutNames)}.` : 'No cut vertices.';
  const bridgeText = bridgeNames.length ? `Bridge${bridgeNames.length === 1 ? '' : 's'}: ${cutvList(bridgeNames)}.` : 'No bridges.';
  const blockText = `${blocks.length} block${blocks.length === 1 ? '' : 's'}${pieces > 1 ? ` in ${pieces} separate pieces` : ''}.`;
  const answer = !cutNames.length && !bridgeNames.length && pieces === 1 && blocks.length === 1 && n > 2 ? 'No cut vertices and no bridges: the graph is biconnected (one block).' : `${cutText} ${bridgeText} ${blockText}`;
  return {
    input,
    rows,
    disc: disc.map((d) => d!),
    low: low.map((d) => d!),
    parent,
    roots,
    tree,
    back,
    cuts,
    bridges,
    blocks,
    pieces,
    lines,
    answer,
  };
}

/** Brute force for checking: the number of connected pieces after deleting some vertices and edges. */
export function cutvPieces(input: CutvInput, skipVertex = -1, skipEdge = -1): number {
  const n = input.vertices.length;
  const p = Array.from({ length: n }, (_, i) => i);
  const find = (x: number): number => (p[x] === x ? x : (p[x] = find(p[x]!)));
  input.edges.forEach((e, k) => {
    if (k === skipEdge || e.u === skipVertex || e.v === skipVertex) return;
    p[find(e.u)] = find(e.v);
  });
  let count = 0;
  for (let i = 0; i < n; i++) if (i !== skipVertex && find(i) === i) count++;
  return count;
}
