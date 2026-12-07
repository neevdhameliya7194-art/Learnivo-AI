/**
 * Engineering Visual Lab: graphs the student types in, and Dijkstra's shortest paths.
 * Plain deterministic code, like the rest of the lab (visuallab.ts).
 */
import type { LabGraph } from './visuallab';

export const GRAPH_LIMITS = { maxNodes: 12, maxEdges: 30, maxWeight: 9999 } as const;

/** A weighted version of the sample graph (same layout). */
export const SAMPLE_WEIGHTED: LabGraph = {
  nodes: [
    { id: 'A', x: 0.1, y: 0.5 },
    { id: 'B', x: 0.35, y: 0.15 },
    { id: 'C', x: 0.35, y: 0.85 },
    { id: 'D', x: 0.6, y: 0.15 },
    { id: 'E', x: 0.6, y: 0.85 },
    { id: 'F', x: 0.85, y: 0.5 },
    { id: 'G', x: 0.6, y: 0.5 },
  ],
  edges: [
    ['A', 'B'],
    ['A', 'C'],
    ['B', 'D'],
    ['B', 'G'],
    ['C', 'E'],
    ['D', 'F'],
    ['E', 'G'],
    ['G', 'F'],
    ['C', 'G'],
  ],
  weights: [4, 2, 5, 10, 3, 2, 4, 6, 8],
};

export const SAMPLE_GRAPH_TEXT = 'A-B 4, A-C 2, B-D 5, B-G 10, C-E 3, D-F 2, E-G 4, G-F 6, C-G 8';

/**
 * Reads edges like "A-B 4, B-C 2" (also "A B 4", "A–B", one per line). A missing weight is 1.
 * Node names are 1–3 letters or digits. Nodes are placed on a circle in alphabetical order.
 */
export function parseGraph(text: string): { graph?: LabGraph; error?: string } {
  const parts = text
    .split(/[\n,;]+/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (!parts.length) return { error: 'Type at least one edge, like A-B 4.' };
  if (parts.length > GRAPH_LIMITS.maxEdges) return { error: `Up to ${GRAPH_LIMITS.maxEdges} edges, please.` };
  const edges: [string, string][] = [];
  const weights: number[] = [];
  const seen = new Set<string>();
  for (const p of parts) {
    const m = p.match(/^([A-Za-z0-9]{1,3})\s*(?:-|–|—|\s)\s*([A-Za-z0-9]{1,3})(?:\s+(-?\d+(?:\.\d+)?))?$/);
    if (!m) return { error: `“${p.slice(0, 20)}” isn’t an edge. Write it like A-B 4.` };
    const a = m[1]!.toUpperCase();
    const b = m[2]!.toUpperCase();
    const w = m[3] === undefined ? 1 : Number(m[3]);
    if (a === b) return { error: `${a}-${b} joins a node to itself. Leave out self-loops.` };
    if (w < 0) return { error: `${a}-${b} has a negative weight. Dijkstra’s algorithm needs weights of 0 or more.` };
    if (w > GRAPH_LIMITS.maxWeight) return { error: `Keep weights up to ${GRAPH_LIMITS.maxWeight}.` };
    const key = [a, b].sort().join('|');
    if (seen.has(key)) return { error: `${a}-${b} is listed twice.` };
    seen.add(key);
    edges.push([a, b]);
    weights.push(w);
  }
  const ids = [...new Set(edges.flat())].sort((x, y) => x.localeCompare(y, 'en', { numeric: true }));
  if (ids.length > GRAPH_LIMITS.maxNodes) return { error: `Up to ${GRAPH_LIMITS.maxNodes} nodes, please (you have ${ids.length}).` };
  const nodes = ids.map((id, i) => {
    const angle = -Math.PI / 2 + (2 * Math.PI * i) / ids.length;
    return { id, x: 0.5 + 0.42 * Math.cos(angle), y: 0.5 + 0.42 * Math.sin(angle) };
  });
  return { graph: { nodes, edges, weights } };
}

export function edgeWeight(g: LabGraph, a: string, b: string): number {
  const i = g.edges.findIndex(([x, y]) => (x === a && y === b) || (x === b && y === a));
  return i < 0 ? Infinity : (g.weights?.[i] ?? 1);
}

export interface DijkstraFrame {
  current?: string;
  /** Nodes whose shortest distance is final. */
  settled: string[];
  dist: Record<string, number>;
  prev: Record<string, string | null>;
  /** Nodes reached but not settled, closest first (the priority queue). */
  frontier: string[];
  /** Edge just checked from the current node. */
  checking?: [string, string];
  note: string;
}

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100));
const show = (n: number) => (n === Infinity ? '∞' : fmt(n));

/**
 * Dijkstra's algorithm, one frame per settle and per edge relaxation. Ties are broken
 * alphabetically, so the steps are always the same.
 */
export function dijkstraFrames(g: LabGraph, start: string): DijkstraFrame[] {
  const ids = g.nodes.map((n) => n.id);
  const dist: Record<string, number> = Object.fromEntries(ids.map((id) => [id, Infinity]));
  const prev: Record<string, string | null> = Object.fromEntries(ids.map((id) => [id, null]));
  const settled: string[] = [];
  const frames: DijkstraFrame[] = [];
  if (!ids.includes(start)) return [{ settled, dist, prev, frontier: [], note: `There is no node ${start}.` }];
  dist[start] = 0;
  const frontier = () =>
    ids
      .filter((id) => !settled.includes(id) && dist[id]! < Infinity)
      .sort((a, b) => dist[a]! - dist[b]! || a.localeCompare(b, 'en', { numeric: true }));
  const snap = (note: string, extra: Partial<DijkstraFrame> = {}): DijkstraFrame => ({ settled: [...settled], dist: { ...dist }, prev: { ...prev }, frontier: frontier(), note, ...extra });
  frames.push(snap(`Start at ${start} with distance 0. Every other node starts at ∞.`));
  const neighbours = (id: string) =>
    g.edges
      .flatMap(([a, b]) => (a === id ? [b] : b === id ? [a] : []))
      .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  for (;;) {
    const next = frontier()[0];
    if (!next) break;
    settled.push(next);
    frames.push(snap(`Take ${next}: it has the smallest distance not yet final (${show(dist[next]!)}). Its distance is now final.`, { current: next }));
    for (const nb of neighbours(next)) {
      if (settled.includes(nb)) continue;
      const w = edgeWeight(g, next, nb);
      const via = dist[next]! + w;
      if (via < dist[nb]!) {
        const before = dist[nb]!;
        dist[nb] = via;
        prev[nb] = next;
        frames.push(snap(`${next}→${nb}: ${show(dist[next]!)} + ${fmt(w)} = ${fmt(via)}, shorter than ${show(before)}. Update ${nb} to ${fmt(via)} via ${next}.`, { current: next, checking: [next, nb] }));
      } else {
        frames.push(snap(`${next}→${nb}: ${show(dist[next]!)} + ${fmt(w)} = ${fmt(via)}, not shorter than ${show(dist[nb]!)}. Keep ${nb} as it is.`, { current: next, checking: [next, nb] }));
      }
    }
  }
  const unreachable = ids.filter((id) => dist[id] === Infinity);
  frames.push(
    snap(
      `Done. Shortest distances from ${start}: ${ids
        .filter((id) => dist[id] !== Infinity)
        .map((id) => `${id} ${fmt(dist[id]!)}`)
        .join(', ')}.${unreachable.length ? ` Not reachable: ${unreachable.join(', ')}.` : ''}`,
    ),
  );
  return frames;
}

/** The path start → target from a finished run's `prev`, or [] if unreachable. */
export function shortestPath(prev: Record<string, string | null>, start: string, target: string): string[] {
  const path: string[] = [];
  for (let at: string | null = target; at; at = prev[at] ?? null) {
    path.unshift(at);
    if (at === start) return path;
    if (path.length > Object.keys(prev).length) break;
  }
  return [];
}
