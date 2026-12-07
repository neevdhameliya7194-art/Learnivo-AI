/**
 * Floyd–Warshall: all-pairs shortest paths on a small directed weighted graph, with the
 * distance matrix after each intermediate node. Deterministic, no AI. Negative weights are
 * allowed; a negative cycle is detected and reported.
 */

export const FLOYD_LIMITS = { maxNodes: 6, maxEdges: 30, minWeight: -99, maxWeight: 999 } as const;

export interface DirectedGraph {
  nodes: string[];
  edges: { from: string; to: string; w: number }[];
}

/** "A->B 3, B->C -2" (also "A>B 3", "A→B 3", "A B 3"). With twoWay, every edge also runs back. */
export function parseDirected(text: string, twoWay = false): { graph?: DirectedGraph; error?: string } {
  const parts = text.split(/[\n,;]+/).map((p) => p.trim()).filter(Boolean);
  if (!parts.length) return { error: 'Type at least one edge, like A->B 3.' };
  if (parts.length > FLOYD_LIMITS.maxEdges) return { error: `Use at most ${FLOYD_LIMITS.maxEdges} edges.` };
  const edges: DirectedGraph['edges'] = [];
  const seen = new Set<string>();
  for (const p of parts) {
    const m = /^([A-Za-z0-9]{1,3})\s*(?:->|→|>|-|–|\s)\s*([A-Za-z0-9]{1,3})\s+([-−]?\d+)$/.exec(p);
    if (!m) return { error: `"${p.slice(0, 20)}" is not an edge with a whole-number weight. Write it like A->B 3.` };
    const from = m[1]!.toUpperCase();
    const to = m[2]!.toUpperCase();
    const w = Number(m[3]!.replace('−', '-'));
    if (from === to) return { error: `${from}->${to} joins a node to itself. Leave out self-loops.` };
    if (w < FLOYD_LIMITS.minWeight || w > FLOYD_LIMITS.maxWeight) return { error: `Keep weights from ${FLOYD_LIMITS.minWeight} to ${FLOYD_LIMITS.maxWeight}.` };
    for (const [a, b] of twoWay ? [[from, to], [to, from]] : [[from, to]]) {
      if (seen.has(`${a}>${b}`)) return { error: `${from}->${to} is listed twice${twoWay ? ' (with two-way edges on, A->B and B->A are the same edge)' : ''}.` };
      seen.add(`${a}>${b}`);
      edges.push({ from: a!, to: b!, w });
    }
  }
  const nodes = [...new Set(edges.flatMap((e) => [e.from, e.to]))].sort((x, y) => x.localeCompare(y, 'en', { numeric: true }));
  if (nodes.length > FLOYD_LIMITS.maxNodes) return { error: `Use at most ${FLOYD_LIMITS.maxNodes} nodes so the matrices stay readable (you have ${nodes.length}).` };
  return { graph: { nodes, edges } };
}

export interface FloydStage {
  /** The node allowed as an intermediate in this stage; null for the starting matrix. */
  via: string | null;
  matrix: number[][];
  /** Cells that got smaller in this stage, as [row, column]. */
  changed: [number, number][];
  updates: string[];
}

export interface FloydResult {
  nodes: string[];
  stages: FloydStage[];
  dist: number[][];
  next: (number | null)[][];
  negativeCycle: boolean;
}

export const showDist = (v: number) => (v === Infinity ? '∞' : String(v).replace('-', '−'));

export function floydWarshall(g: DirectedGraph): FloydResult {
  const n = g.nodes.length;
  const at = new Map(g.nodes.map((id, i) => [id, i]));
  const d: number[][] = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 0 : Infinity)));
  const next: (number | null)[][] = Array.from({ length: n }, () => Array<number | null>(n).fill(null));
  for (const e of g.edges) {
    d[at.get(e.from)!]![at.get(e.to)!] = e.w;
    next[at.get(e.from)!]![at.get(e.to)!] = at.get(e.to)!;
  }
  const stages: FloydStage[] = [{ via: null, matrix: d.map((r) => [...r]), changed: [], updates: [] }];
  for (let k = 0; k < n; k++) {
    const changed: [number, number][] = [];
    const updates: string[] = [];
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        const through = d[i]![k]! + d[k]![j]!;
        if (through < d[i]![j]!) {
          updates.push(`${g.nodes[i]} to ${g.nodes[j]}: ${showDist(d[i]![k]!)} + ${showDist(d[k]![j]!)} = ${showDist(through)} through ${g.nodes[k]}, better than ${showDist(d[i]![j]!)}.`);
          d[i]![j] = through;
          next[i]![j] = next[i]![k]!;
          changed.push([i, j]);
        }
      }
    stages.push({ via: g.nodes[k]!, matrix: d.map((r) => [...r]), changed, updates });
  }
  return { nodes: g.nodes, stages, dist: d, next, negativeCycle: d.some((r, i) => r[i]! < 0) };
}

/** The nodes on a shortest path, or null when there is none. */
export function floydPath(r: FloydResult, from: string, to: string): string[] | null {
  let i = r.nodes.indexOf(from);
  const j = r.nodes.indexOf(to);
  if (i < 0 || j < 0 || r.negativeCycle) return null;
  if (i === j) return [from];
  if (r.next[i]![j] === null) return null;
  const path = [from];
  while (i !== j && path.length <= r.nodes.length) {
    i = r.next[i]![j]!;
    path.push(r.nodes[i]!);
  }
  return path;
}

export interface ClosureResult {
  /** reach[i][j] is true when a path of one or more edges runs from node i to node j. */
  reach: boolean[][];
  /** Every node can reach every other node. */
  stronglyConnected: boolean;
  /** Pairs added by the closure that are not edges themselves, like "A to C". */
  added: string[];
}

/** Warshall's algorithm: the transitive closure of the graph, ignoring the weights. */
export function transitiveClosure(g: DirectedGraph): ClosureResult {
  const n = g.nodes.length;
  const at = new Map(g.nodes.map((id, i) => [id, i]));
  const direct: boolean[][] = Array.from({ length: n }, () => Array<boolean>(n).fill(false));
  for (const e of g.edges) direct[at.get(e.from)!]![at.get(e.to)!] = true;
  const reach = direct.map((r) => [...r]);
  for (let k = 0; k < n; k++)
    for (let i = 0; i < n; i++)
      if (reach[i]![k]) for (let j = 0; j < n; j++) if (reach[k]![j]) reach[i]![j] = true;
  const added: string[] = [];
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) if (reach[i]![j] && !direct[i]![j]) added.push(i === j ? `${g.nodes[i]} back to itself` : `${g.nodes[i]} to ${g.nodes[j]}`);
  const stronglyConnected = reach.every((r, i) => r.every((v, j) => v || i === j));
  return { reach, stronglyConnected, added };
}
