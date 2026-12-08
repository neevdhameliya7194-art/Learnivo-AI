/**
 * Software engineering estimates:
 *  - Basic COCOMO: effort, development time, average staff and productivity from the size in KLOC
 *    for organic, semi-detached and embedded projects.
 *  - Cyclomatic complexity of a control-flow graph, three ways: E − N + 2P, decisions + 1 and
 *    (for one connected graph) the number of regions.
 * Deterministic, no AI.
 */

export type CocomoMode = 'organic' | 'semidetached' | 'embedded';
export const COCOMO_MODES: { id: CocomoMode; label: string; a: number; b: number; c: number; d: number; about: string }[] = [
  { id: 'organic', label: 'Organic', a: 2.4, b: 1.05, c: 2.5, d: 0.38, about: 'A small, experienced team on a familiar kind of problem with relaxed requirements.' },
  { id: 'semidetached', label: 'Semi-detached', a: 3.0, b: 1.12, c: 2.5, d: 0.35, about: 'A team of mixed experience on a project of medium size and difficulty.' },
  { id: 'embedded', label: 'Embedded', a: 3.6, b: 1.2, c: 2.5, d: 0.32, about: 'Tight hardware, software and operational constraints, as in control or avionics software.' },
];

export interface CocomoResult {
  mode: CocomoMode;
  kloc: number;
  effort: number;
  time: number;
  people: number;
  productivity: number;
  lines: { id: 'effort' | 'time' | 'people' | 'productivity'; text: string }[];
  /** The same size under all three modes, for comparison. */
  compare: { label: string; effort: string; time: string; people: string }[];
}

const two = (x: number) => String(Number(x.toFixed(2)));

export function parseKloc(text: string): { kloc?: number; error?: string } {
  const t = text.trim().replace(/,/g, '');
  if (!/^(\d+(\.\d+)?|\.\d+)$/.test(t) || Number(t) <= 0) return { error: 'Type the size in thousands of lines of code (KLOC) as a positive number, like 32.' };
  if (Number(t) > 100000) return { error: 'Use a size of at most 100,000 KLOC.' };
  return { kloc: Number(t) };
}

export function cocomo(kloc: number, mode: CocomoMode): CocomoResult {
  const calc = (m: (typeof COCOMO_MODES)[number]) => {
    const effort = m.a * kloc ** m.b;
    const time = m.c * effort ** m.d;
    return { effort, time, people: effort / time };
  };
  const m = COCOMO_MODES.find((x) => x.id === mode)!;
  const { effort, time, people } = calc(m);
  const productivity = (kloc * 1000) / effort;
  return {
    mode,
    kloc,
    effort,
    time,
    people,
    productivity,
    lines: [
      { id: 'effort', text: `Effort E = a × KLOC^b = ${m.a} × ${two(kloc)}^${m.b} = ${two(effort)} person-months` },
      { id: 'time', text: `Development time D = c × E^d = ${m.c} × ${two(effort)}^${m.d} = ${two(time)} months` },
      { id: 'people', text: `Average staff = E/D = ${two(effort)}/${two(time)} = ${two(people)} people` },
      { id: 'productivity', text: `Productivity = size/E = ${two(kloc * 1000)}/${two(effort)} = ${two(productivity)} lines per person-month` },
    ],
    compare: COCOMO_MODES.map((x) => {
      const r = calc(x);
      return { label: x.label, effort: two(r.effort), time: two(r.time), people: two(r.people) };
    }),
  };
}

export const FLOW_LIMITS = { maxNodes: 30, maxEdges: 60 } as const;

export interface FlowGraph {
  nodes: string[];
  edges: [string, string][];
}
export interface CyclomaticResult {
  nodes: number;
  edges: number;
  components: number;
  /** Nodes with more than one way out, with the number of ways. */
  decisions: { node: string; out: number }[];
  value: number;
  edgeLine: string;
  decisionLine: string;
  regionLine: string;
  pathsLine: string;
  risk: string;
}

export function parseFlowGraph(text: string): { graph?: FlowGraph; error?: string } {
  const parts = text
    .split(/[\n;,]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (!parts.length) return { error: 'Type the edges of the flow graph, like 1-2, 2-3, 2-4.' };
  const nodes: string[] = [];
  const edges: [string, string][] = [];
  const seen = new Set<string>();
  const add = (x: string) => {
    if (!nodes.includes(x)) nodes.push(x);
  };
  for (const p of parts) {
    const m = /^([A-Za-z0-9]{1,6})\s*(?:->|→|-|>|\s)\s*([A-Za-z0-9]{1,6})$/.exec(p);
    if (!m) return { error: `"${p}" is not an edge. Write it as 1-2 or A->B.` };
    const [a, b] = [m[1]!, m[2]!];
    const key = `${a}>${b}`;
    if (seen.has(key)) return { error: `The edge ${a}-${b} is listed twice.` };
    seen.add(key);
    add(a);
    add(b);
    edges.push([a, b]);
  }
  if (nodes.length > FLOW_LIMITS.maxNodes) return { error: `Use at most ${FLOW_LIMITS.maxNodes} nodes.` };
  if (edges.length > FLOW_LIMITS.maxEdges) return { error: `Use at most ${FLOW_LIMITS.maxEdges} edges.` };
  return { graph: { nodes, edges } };
}

export function cyclomatic(graph: FlowGraph): CyclomaticResult {
  const { nodes, edges } = graph;
  // Connected components, ignoring direction.
  const parent = new Map(nodes.map((x) => [x, x]));
  const find = (x: string): string => (parent.get(x) === x ? x : find(parent.get(x)!));
  for (const [a, b] of edges) parent.set(find(a), find(b));
  const components = new Set(nodes.map(find)).size;
  const outs = new Map<string, number>(nodes.map((x) => [x, 0]));
  for (const [a] of edges) outs.set(a, outs.get(a)! + 1);
  const decisions = nodes.filter((x) => outs.get(x)! > 1).map((node) => ({ node, out: outs.get(node)! }));
  const E = edges.length;
  const N = nodes.length;
  const value = E - N + 2 * components;
  const binary = decisions.reduce((acc, d) => acc + (d.out - 1), 0);
  const exits = nodes.filter((x) => outs.get(x) === 0).length;
  // decisions + 1 holds for a single-entry, single-exit connected graph.
  const structured = components === 1 && exits === 1;
  return {
    nodes: N,
    edges: E,
    components,
    decisions,
    value,
    edgeLine: `V(G) = E − N + 2P = ${E} − ${N} + 2 × ${components} = ${value}`,
    decisionLine: structured
      ? `Decision nodes: ${decisions.length ? decisions.map((d) => `${d.node}${d.out > 2 ? ` (${d.out} ways out, counts as ${d.out - 1})` : ''}`).join(', ') : 'none'}. V(G) = decisions + 1 = ${binary} + 1 = ${binary + 1}`
      : `The "decisions + 1" shortcut needs one connected graph with a single exit node; this graph has ${components} part${components === 1 ? '' : 's'} and ${exits} exit node${exits === 1 ? '' : 's'}, so use E − N + 2P.`,
    regionLine: components === 1 && value === 1 ? 'Drawn on paper, the graph encloses no area: the only region is the outside.' : components === 1 ? `If the graph is drawn without crossing edges, it has ${value} region${value === 1 ? '' : 's'}: ${value - 1} enclosed, plus the outside.` : 'Counting regions applies to a single connected graph.',
    pathsLine: components === 1 && exits !== 1 ? `This graph has ${exits} exit nodes. The formula assumes one entry and one exit, so join every exit to a single end node before counting test paths.` : `${value} linearly independent path${value === 1 ? '' : 's'}: a basis-path test set needs at most ${value} test case${value === 1 ? '' : 's'} to cover every edge.`,
    risk: value <= 10 ? '1 to 10: simple, low risk.' : value <= 20 ? '11 to 20: moderate complexity and risk.' : value <= 50 ? '21 to 50: complex, high risk.' : 'Over 50: very hard to test; consider splitting the module.',
  };
}
