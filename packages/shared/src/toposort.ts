/**
 * Topological sorting (Kahn's algorithm and depth-first search) and strongly connected
 * components (Kosaraju's algorithm) on a small directed graph. Deterministic, no AI.
 * Ties are always broken by the smallest label, so the answers can be checked by hand.
 */

export const TOPO_LIMITS = { maxNodes: 10, maxEdges: 30 } as const;

export interface TopoGraph {
  nodes: string[];
  edges: { from: string; to: string }[];
}

const byLabel = (x: string, y: string) => x.localeCompare(y, 'en', { numeric: true });

/** "A->B, A->C, D" (also "A>B", "A→B", "A B"). A name on its own is a node with no edges. */
export function parseTopo(text: string): { graph?: TopoGraph; error?: string } {
  const parts = text.split(/[\n,;]+/).map((p) => p.trim()).filter(Boolean);
  if (!parts.length) return { error: 'Type at least one edge, like A->B.' };
  const edges: TopoGraph['edges'] = [];
  const names = new Set<string>();
  const seen = new Set<string>();
  for (const p of parts) {
    const lone = /^([A-Za-z0-9]{1,3})$/.exec(p);
    if (lone) {
      names.add(lone[1]!.toUpperCase());
      continue;
    }
    const m = /^([A-Za-z0-9]{1,3})\s*(?:->|→|>|\s)\s*([A-Za-z0-9]{1,3})$/.exec(p);
    if (!m) return { error: `"${p.slice(0, 20)}" is not an edge. Write it like A->B.` };
    const from = m[1]!.toUpperCase();
    const to = m[2]!.toUpperCase();
    if (from === to) return { error: `${from}->${to} joins a node to itself. Leave out self-loops.` };
    if (seen.has(`${from}>${to}`)) return { error: `${from}->${to} is listed twice.` };
    seen.add(`${from}>${to}`);
    edges.push({ from, to });
    names.add(from);
    names.add(to);
  }
  if (!edges.length) return { error: 'Type at least one edge, like A->B.' };
  if (edges.length > TOPO_LIMITS.maxEdges) return { error: `Use at most ${TOPO_LIMITS.maxEdges} edges.` };
  const nodes = [...names].sort(byLabel);
  if (nodes.length > TOPO_LIMITS.maxNodes) return { error: `Use at most ${TOPO_LIMITS.maxNodes} nodes (you have ${nodes.length}).` };
  return { graph: { nodes, edges } };
}

function adjacency(g: TopoGraph, reverse = false): Record<string, string[]> {
  const adj: Record<string, string[]> = Object.fromEntries(g.nodes.map((n) => [n, [] as string[]]));
  for (const e of g.edges) adj[reverse ? e.to : e.from]!.push(reverse ? e.from : e.to);
  for (const n of g.nodes) adj[n]!.sort(byLabel);
  return adj;
}

export interface KahnStep {
  /** Nodes with in-degree 0 that have not been output yet, before this pick. */
  ready: string[];
  picked: string;
  /** In-degree of every node not yet output, after the pick. */
  indegree: Record<string, number>;
  note: string;
}
export interface KahnResult {
  /** In-degrees at the start. */
  start: Record<string, number>;
  steps: KahnStep[];
  /** The order found. Shorter than the node list when there is a cycle. */
  order: string[];
  /** Nodes that could never be output because they lie on or after a cycle. */
  stuck: string[];
  /** One cycle, as a closed walk (first node repeated at the end), when there is one. */
  cycle: string[] | null;
  /** True when no step had a choice, so this is the only topological order. */
  unique: boolean;
}

/** Kahn's algorithm: repeatedly output a node with in-degree 0 (the smallest label) and remove its edges. */
export function kahn(g: TopoGraph): KahnResult {
  const adj = adjacency(g);
  const indeg: Record<string, number> = Object.fromEntries(g.nodes.map((n) => [n, 0]));
  for (const e of g.edges) indeg[e.to]! += 1;
  const start = { ...indeg };
  const done = new Set<string>();
  const steps: KahnStep[] = [];
  const order: string[] = [];
  let unique = true;
  for (;;) {
    const ready = g.nodes.filter((n) => !done.has(n) && indeg[n] === 0);
    if (!ready.length) break;
    if (ready.length > 1) unique = false;
    const picked = ready[0]!;
    done.add(picked);
    order.push(picked);
    for (const v of adj[picked]!) indeg[v]! -= 1;
    const left: Record<string, number> = {};
    for (const n of g.nodes) if (!done.has(n)) left[n] = indeg[n]!;
    const out = adj[picked]!;
    steps.push({
      ready,
      picked,
      indegree: left,
      note: `${ready.length > 1 ? `In-degree 0: ${ready.join(', ')}. Take the smallest, ${picked}.` : `Only ${picked} has in-degree 0.`} ${out.length ? `Remove its edges to ${out.join(', ')}.` : 'It has no outgoing edges.'}`,
    });
  }
  const stuck = g.nodes.filter((n) => !done.has(n));
  let cycle: string[] | null = null;
  if (stuck.length) {
    // Every stuck node still has an incoming edge from a stuck node: walk backwards until a repeat.
    const back = adjacency(g, true);
    const walk: string[] = [stuck[0]!];
    for (;;) {
      const prev = back[walk[walk.length - 1]!]!.find((p) => !done.has(p))!;
      const at = walk.indexOf(prev);
      if (at >= 0) {
        cycle = [...walk.slice(at), prev].reverse();
        break;
      }
      walk.push(prev);
    }
  }
  return { start, steps, order, stuck, cycle, unique: unique && !stuck.length };
}

export interface DfsTopoResult {
  /** Discovery and finishing times, numbered from 1. */
  times: Record<string, { d: number; f: number }>;
  /** Nodes in the order they finished. */
  finished: string[];
  /** Reverse finishing order: a topological order when there is no cycle. */
  order: string[] | null;
  cycle: string[] | null;
  steps: string[];
}

/** Depth-first search from the smallest unvisited node, neighbours in label order. */
export function dfsTopo(g: TopoGraph): DfsTopoResult {
  const adj = adjacency(g);
  const times: Record<string, { d: number; f: number }> = {};
  const state: Record<string, 0 | 1 | 2> = Object.fromEntries(g.nodes.map((n) => [n, 0]));
  const finished: string[] = [];
  const steps: string[] = [];
  const path: string[] = [];
  let clock = 0;
  let cycle: string[] | null = null;
  const visit = (u: string) => {
    state[u] = 1;
    path.push(u);
    times[u] = { d: ++clock, f: 0 };
    steps.push(`Visit ${u} (discovered at ${clock}).`);
    for (const v of adj[u]!) {
      if (state[v] === 0) visit(v);
      else if (state[v] === 1 && !cycle) {
        cycle = [...path.slice(path.indexOf(v)), v];
        steps.push(`Edge ${u}->${v} goes back to ${v}, which is still being explored: a cycle (${cycle.join(' → ')}).`);
      }
    }
    path.pop();
    state[u] = 2;
    times[u]!.f = ++clock;
    finished.push(u);
    steps.push(`${u} has no unvisited neighbours left: finished at ${clock}.`);
  };
  for (const n of g.nodes) {
    if (state[n] === 0) {
      if (clock) steps.push(`${n} is the smallest node not yet visited: start again from it.`);
      visit(n);
    }
  }
  return { times, finished, order: cycle ? null : [...finished].reverse(), cycle, steps };
}

export interface SccResult {
  /** Pass 1: nodes in the order they finished. */
  finished: string[];
  /** Components in the order pass 2 found them; each is sorted by label. */
  components: string[][];
  steps: string[];
  /** True when every component is a single node, so the graph has no cycle. */
  acyclic: boolean;
}

/** Kosaraju: DFS for finishing order, then DFS on the reversed graph in decreasing finishing time. */
export function kosaraju(g: TopoGraph): SccResult {
  const finished = dfsTopo(g).finished;
  const back = adjacency(g, true);
  const seen = new Set<string>();
  const components: string[][] = [];
  const steps: string[] = [`Pass 1, depth-first search on the graph. Finishing order: ${finished.join(', ')}.`, 'Pass 2, reverse every edge and search from the nodes in decreasing finishing time.'];
  for (const root of [...finished].reverse()) {
    if (seen.has(root)) continue;
    const comp: string[] = [];
    const stack = [root];
    seen.add(root);
    while (stack.length) {
      const u = stack.pop()!;
      comp.push(u);
      for (const v of back[u]!) {
        if (!seen.has(v)) {
          seen.add(v);
          stack.push(v);
        }
      }
    }
    comp.sort(byLabel);
    components.push(comp);
    steps.push(`From ${root} the reversed graph reaches ${comp.length > 1 ? comp.filter((c) => c !== root).join(', ') : 'nothing new'}: component {${comp.join(', ')}}.`);
  }
  return { finished, components, steps, acyclic: components.every((c) => c.length === 1) };
}
