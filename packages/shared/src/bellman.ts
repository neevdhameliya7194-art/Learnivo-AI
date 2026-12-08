/**
 * Bellman–Ford single-source shortest paths (negative edges allowed, negative cycles detected)
 * and distance-vector routing, where every router repeatedly shares its table with its
 * neighbours. Deterministic, no AI. Graphs come from parseDirected in floyd.ts.
 */
import { showDist, type DirectedGraph } from './floyd';

export interface BellmanPass {
  pass: number;
  dist: number[];
  /** Relaxations that lowered a distance in this pass, in edge order. */
  updates: string[];
}
export interface BellmanResult {
  nodes: string[];
  source: string;
  /** Distances before the first pass, then after every pass that was run. */
  start: number[];
  passes: BellmanPass[];
  dist: number[];
  pred: (number | null)[];
  /** An edge that could still be relaxed after n − 1 passes. */
  negativeCycle: string | null;
  /** True when a pass changed nothing before n − 1 passes were done. */
  stoppedEarly: boolean;
}

/** Up to n − 1 passes over the edges in the order they were typed, stopping when nothing changes. */
export function bellmanFord(g: DirectedGraph, source: string): BellmanResult {
  const n = g.nodes.length;
  const at = new Map(g.nodes.map((id, i) => [id, i]));
  const s = at.get(source) ?? 0;
  const dist = g.nodes.map((_, i) => (i === s ? 0 : Infinity));
  const pred: (number | null)[] = g.nodes.map(() => null);
  const start = [...dist];
  const passes: BellmanPass[] = [];
  let stoppedEarly = false;
  for (let p = 1; p <= n - 1; p++) {
    const updates: string[] = [];
    for (const e of g.edges) {
      const u = at.get(e.from)!;
      const v = at.get(e.to)!;
      if (dist[u] === Infinity) continue;
      const via = dist[u]! + e.w;
      if (via < dist[v]!) {
        updates.push(`${e.from}->${e.to}: ${showDist(dist[u]!)} + ${showDist(e.w)} = ${showDist(via)}, better than ${showDist(dist[v]!)}, so d(${e.to}) = ${showDist(via)}.`);
        dist[v] = via;
        pred[v] = u;
      }
    }
    passes.push({ pass: p, dist: [...dist], updates });
    if (!updates.length) {
      stoppedEarly = p < n - 1;
      break;
    }
  }
  let negativeCycle: string | null = null;
  if (!stoppedEarly && passes[passes.length - 1]?.updates.length) {
    for (const e of g.edges) {
      const u = at.get(e.from)!;
      const v = at.get(e.to)!;
      if (dist[u] !== Infinity && dist[u]! + e.w < dist[v]!) {
        negativeCycle = `${e.from}->${e.to}`;
        break;
      }
    }
  }
  return { nodes: g.nodes, source: g.nodes[s]!, start, passes, dist, pred, negativeCycle, stoppedEarly };
}

/** The nodes on the shortest path from the source, or null when unreachable or a negative cycle exists. */
export function bellmanPath(r: BellmanResult, to: string): string[] | null {
  const t = r.nodes.indexOf(to);
  if (t < 0 || r.negativeCycle || r.dist[t] === Infinity) return null;
  const path: string[] = [];
  for (let x: number | null = t; x !== null && path.length <= r.nodes.length; x = r.pred[x]!) path.unshift(r.nodes[x]!);
  return path;
}

export interface DvRound {
  round: number;
  /** tables[i][j]: router i's distance to router j. */
  tables: number[][];
  /** tables[i][j]'s next hop, as a node index. */
  hops: (number | null)[][];
  changes: string[];
}
export interface DvResult {
  nodes: string[];
  rounds: DvRound[];
  /** Rounds of exchange until nothing changed (not counting the starting tables). */
  converged: number;
}

/**
 * Synchronous distance-vector routing on an undirected graph with positive costs. In every round
 * each router receives its neighbours' tables from the end of the previous round and applies
 * D(x, y) = min over neighbours v of c(x, v) + D(v, y).
 */
export function distanceVector(g: DirectedGraph): DvResult | { error: string } {
  if (g.edges.some((e) => e.w <= 0)) return { error: 'Link costs in distance-vector routing must be positive.' };
  const n = g.nodes.length;
  const at = new Map(g.nodes.map((id, i) => [id, i]));
  const cost: number[][] = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 0 : Infinity)));
  for (const e of g.edges) cost[at.get(e.from)!]![at.get(e.to)!] = e.w;
  let tables = cost.map((r) => [...r]);
  let hops: (number | null)[][] = cost.map((r, i) => r.map((c, j) => (i === j ? i : c < Infinity ? j : null)));
  const rounds: DvRound[] = [{ round: 0, tables: tables.map((r) => [...r]), hops: hops.map((r) => [...r]), changes: ['Each router knows only the cost of its own links.'] }];
  for (let round = 1; round <= n; round++) {
    const next = tables.map((r) => [...r]);
    const nextHops = hops.map((r) => [...r]);
    const changes: string[] = [];
    for (let x = 0; x < n; x++)
      for (let y = 0; y < n; y++) {
        if (x === y) continue;
        let best = cost[x]![y]!;
        let hop: number | null = best < Infinity ? y : null;
        for (let v = 0; v < n; v++) {
          if (v === x || cost[x]![v] === Infinity) continue;
          const via = cost[x]![v]! + tables[v]![y]!;
          if (via < best) {
            best = via;
            hop = v;
          }
        }
        if (best < tables[x]![y]!) changes.push(`${g.nodes[x]} to ${g.nodes[y]}: ${showDist(tables[x]![y]!)} → ${best} via ${g.nodes[hop!]} (${cost[x]![hop!]} + ${showDist(tables[hop!]![y]!)}).`);
        next[x]![y] = Math.min(best, tables[x]![y]!);
        if (best < tables[x]![y]!) nextHops[x]![y] = hop;
      }
    if (!changes.length) return { nodes: g.nodes, rounds, converged: round - 1 };
    tables = next;
    hops = nextHops;
    rounds.push({ round, tables: tables.map((r) => [...r]), hops: hops.map((r) => [...r]), changes });
  }
  return { nodes: g.nodes, rounds, converged: rounds.length - 1 };
}
