/**
 * Maximum flow by Edmonds–Karp (Ford–Fulkerson with the shortest augmenting path found by
 * breadth-first search), with the residual graph and the minimum cut. Deterministic, no AI.
 */

export const MAXFLOW_LIMITS = { maxNodes: 8, maxEdges: 16, maxCapacity: 999 } as const;

export interface MaxFlowEdge {
  from: string;
  to: string;
  capacity: number;
}

export interface MaxFlowInput {
  nodes: string[];
  edges: MaxFlowEdge[];
  source: string;
  sink: string;
}

export interface MaxFlowHop {
  /** Index of the edge used. */
  edge: number;
  /** True when the hop runs against the edge, undoing flow sent earlier. */
  back: boolean;
  /** Residual capacity before this path was used. */
  room: number;
}

export interface MaxFlowPath {
  nodes: string[];
  hops: MaxFlowHop[];
  bottleneck: number;
}

export interface MaxFlowStep {
  /** Flow on each edge after this step. */
  flows: number[];
  total: number;
  path?: MaxFlowPath;
  note: string;
}

export interface MaxFlowResult {
  input: MaxFlowInput;
  value: number;
  flows: number[];
  paths: MaxFlowPath[];
  /** Nodes on the source side of the minimum cut. */
  sourceSide: string[];
  /** Indexes of the edges that cross the minimum cut. */
  cut: number[];
  steps: MaxFlowStep[];
  lines: string[];
  answer: string;
}

export function parseMaxFlow(f: { edges: string; source: string; sink: string }): { values?: MaxFlowInput; error?: string } {
  const L = MAXFLOW_LIMITS;
  const rows = f.edges.split('\n').map((l) => l.trim()).filter(Boolean);
  if (!rows.length) return { error: 'Type at least one pipe, such as "S A 10".' };
  if (rows.length > L.maxEdges) return { error: `Up to ${L.maxEdges} pipes fit on this page.` };
  const nodes: string[] = [];
  const edges: MaxFlowEdge[] = [];
  for (let i = 0; i < rows.length; i++) {
    const words = rows[i]!.split(/[\s,]+/).filter(Boolean);
    const [from, to] = [words[0]?.toUpperCase() ?? '', words[1]?.toUpperCase() ?? ''];
    if (words.length !== 3 || ![from, to].every((w) => /^[A-Z0-9]{1,3}$/.test(w))) return { error: `Line ${i + 1} must be from, to and capacity, such as "S A 10".` };
    const capacity = /^\d+$/.test(words[2]!) ? Number(words[2]) : NaN;
    if (!(capacity >= 1 && capacity <= L.maxCapacity)) return { error: `Line ${i + 1}: the capacity must be a whole number from 1 to ${L.maxCapacity}.` };
    if (from === to) return { error: `Line ${i + 1} joins ${from} to itself.` };
    if (edges.some((e) => e.from === from && e.to === to)) return { error: `${from} → ${to} is listed twice. Add the two capacities together instead.` };
    for (const n of [from, to]) if (!nodes.includes(n)) nodes.push(n);
    edges.push({ from, to, capacity });
  }
  if (nodes.length > L.maxNodes) return { error: `Up to ${L.maxNodes} nodes fit on this page; this network has ${nodes.length}.` };
  const source = f.source.trim().toUpperCase();
  const sink = f.sink.trim().toUpperCase();
  if (!nodes.includes(source)) return { error: 'The source must be one of the nodes in the list.' };
  if (!nodes.includes(sink)) return { error: 'The sink must be one of the nodes in the list.' };
  if (source === sink) return { error: 'The source and the sink must be different nodes.' };
  return { values: { nodes, edges, source, sink } };
}

/** Breadth-first search of the residual graph. Neighbours are tried in the order the nodes were typed. */
function search(input: MaxFlowInput, flows: readonly number[]): Map<string, { from: string; hop: MaxFlowHop } | null> {
  const seen = new Map<string, { from: string; hop: MaxFlowHop } | null>([[input.source, null]]);
  const queue = [input.source];
  for (let at = queue.shift(); at !== undefined; at = queue.shift()) {
    for (const next of input.nodes) {
      if (seen.has(next)) continue;
      const ahead = input.edges.findIndex((e) => e.from === at && e.to === next);
      const behind = input.edges.findIndex((e) => e.from === next && e.to === at);
      let hop: MaxFlowHop | undefined;
      if (ahead >= 0 && flows[ahead]! < input.edges[ahead]!.capacity) hop = { edge: ahead, back: false, room: input.edges[ahead]!.capacity - flows[ahead]! };
      else if (behind >= 0 && flows[behind]! > 0) hop = { edge: behind, back: true, room: flows[behind]! };
      if (!hop) continue;
      seen.set(next, { from: at, hop });
      queue.push(next);
    }
  }
  return seen;
}

/** S → A ⇠ B → T, where ⇠ marks a hop that undoes earlier flow. */
export function maxFlowPathText(p: MaxFlowPath): string {
  return p.nodes.map((n, i) => (i ? ` ${p.hops[i - 1]!.back ? '⇠' : '→'} ${n}` : n)).join('');
}

export function solveMaxFlow(input: MaxFlowInput): MaxFlowResult {
  const { edges, source, sink } = input;
  const flows = edges.map(() => 0);
  const paths: MaxFlowPath[] = [];
  const steps: MaxFlowStep[] = [{ flows: [...flows], total: 0, note: `Start with no flow. Look for a path from ${source} to ${sink} with room on every pipe.` }];
  let value = 0;
  let seen = search(input, flows);
  while (seen.has(sink)) {
    const nodes = [sink];
    const hops: MaxFlowHop[] = [];
    for (let at = seen.get(sink); at; at = seen.get(at.from)) {
      nodes.unshift(at.from);
      hops.unshift(at.hop);
    }
    const bottleneck = Math.min(...hops.map((h) => h.room));
    for (const h of hops) flows[h.edge] = flows[h.edge]! + (h.back ? -bottleneck : bottleneck);
    value += bottleneck;
    const path = { nodes, hops, bottleneck };
    paths.push(path);
    const undo = hops.filter((h) => h.back).map((h) => `${edges[h.edge]!.from} → ${edges[h.edge]!.to}`);
    steps.push({
      flows: [...flows],
      total: value,
      path,
      note: `Path ${paths.length}: ${maxFlowPathText(path)}. ${hops.length === 1 ? `Room ${bottleneck}` : `Least room = min(${hops.map((h) => h.room).join(', ')}) = ${bottleneck}`}.${undo.length ? ` It takes ${bottleneck} back from ${undo.join(' and ')}.` : ''} Total flow ${value}.`,
    });
    seen = search(input, flows);
  }
  const sourceSide = input.nodes.filter((n) => seen.has(n));
  const cut = edges.map((_, i) => i).filter((i) => seen.has(edges[i]!.from) && !seen.has(edges[i]!.to));
  const sum = cut.length ? `${cut.map((i) => edges[i]!.capacity).join(' + ')}${cut.length > 1 ? ` = ${value}` : ''}` : '0';
  steps.push({
    flows: [...flows],
    total: value,
    note: `No path is left. ${source} can still reach only {${sourceSide.join(', ')}}. The pipes leaving that set are full: ${sum}, the same as the flow, so the flow is as large as it can be.`,
  });
  return {
    input,
    value,
    flows,
    paths,
    sourceSide,
    cut,
    steps,
    lines: [
      paths.length ? `${paths.length} augmenting path${paths.length === 1 ? '' : 's'}: ${paths.map((p) => p.bottleneck).join(' + ')}${paths.length > 1 ? ` = ${value}` : ''}.` : `No path leads from ${source} to ${sink}.`,
      `Minimum cut: {${sourceSide.join(', ')}} | {${input.nodes.filter((n) => !seen.has(n)).join(', ')}}.`,
      cut.length ? `Pipes across the cut: ${cut.map((i) => `${edges[i]!.from} → ${edges[i]!.to} (${edges[i]!.capacity})`).join(', ')}. Capacity ${sum}.` : 'No pipe crosses the cut, so its capacity is 0.',
    ],
    answer: `Maximum flow from ${source} to ${sink} = ${value}.`,
  };
}
