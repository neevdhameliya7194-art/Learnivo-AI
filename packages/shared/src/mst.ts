/**
 * Minimum spanning trees: Kruskal's and Prim's algorithms on a small weighted graph, one decision
 * per frame. Deterministic, no AI. Ties are broken alphabetically so the steps are repeatable.
 */
import { edgeWeight } from './graphlab';
import type { LabGraph } from './visuallab';

export type MstAlgorithm = 'kruskal' | 'prim';
export const MST_INFO: Record<MstAlgorithm, { name: string; rule: string; time: string }> = {
  kruskal: { name: "Kruskal's algorithm", rule: 'Sort every edge by weight. Take each edge in turn unless it would close a cycle with the edges already taken.', time: 'O(E log E) with union–find' },
  prim: { name: "Prim's algorithm", rule: 'Grow one tree from the start node. Each time, take the cheapest edge that joins a node in the tree to a node outside it.', time: 'O(E log V) with a binary heap' },
};

export interface MstEdge {
  a: string;
  b: string;
  w: number;
}

export interface MstFrame {
  note: string;
  accepted: MstEdge[];
  rejected: MstEdge[];
  /** The edge being decided in this frame. */
  current?: MstEdge;
  /** Nodes joined to the tree so far (Prim), or touched by an accepted edge (Kruskal). */
  inTree: string[];
}

export interface MstResult {
  algorithm: MstAlgorithm;
  frames: MstFrame[];
  edges: MstEdge[];
  total: number;
  connected: boolean;
  /** Kruskal only: every edge in sorted order with its verdict. */
  sorted: { edge: MstEdge; verdict: 'taken' | 'cycle' | 'not needed' }[];
}

const name = (e: MstEdge) => `${e.a}–${e.b}`;

function edgesOf(g: LabGraph): MstEdge[] {
  return g.edges.map(([x, y]) => {
    const [a, b] = x < y ? [x, y] : [y, x];
    return { a, b, w: edgeWeight(g, x, y) };
  });
}

const byWeight = (p: MstEdge, q: MstEdge) => p.w - q.w || p.a.localeCompare(q.a) || p.b.localeCompare(q.b);

export function kruskal(g: LabGraph): MstResult {
  const all = edgesOf(g).sort(byWeight);
  const parent = new Map(g.nodes.map((n) => [n.id, n.id]));
  const find = (x: string): string => (parent.get(x) === x ? x : find(parent.get(x)!));
  const accepted: MstEdge[] = [];
  const rejected: MstEdge[] = [];
  const sorted: MstResult['sorted'] = [];
  const touched = () => [...new Set(accepted.flatMap((e) => [e.a, e.b]))];
  const frames: MstFrame[] = [{ note: `Sort the ${all.length} edges by weight: ${all.map((e) => `${name(e)} (${e.w})`).join(', ')}.`, accepted: [], rejected: [], inTree: [] }];
  const need = g.nodes.length - 1;
  for (const e of all) {
    if (accepted.length === need) {
      sorted.push({ edge: e, verdict: 'not needed' });
      continue;
    }
    const [ra, rb] = [find(e.a), find(e.b)];
    if (ra === rb) {
      rejected.push(e);
      sorted.push({ edge: e, verdict: 'cycle' });
      frames.push({ note: `${name(e)} (${e.w}): ${e.a} and ${e.b} are already connected, so this edge would close a cycle. Skip it.`, accepted: [...accepted], rejected: [...rejected], current: e, inTree: touched() });
    } else {
      parent.set(ra, rb);
      accepted.push(e);
      sorted.push({ edge: e, verdict: 'taken' });
      frames.push({ note: `${name(e)} (${e.w}): ${e.a} and ${e.b} are in different parts, so take it. ${accepted.length} of ${need} edges.`, accepted: [...accepted], rejected: [...rejected], current: e, inTree: touched() });
    }
  }
  const total = accepted.reduce((s, e) => s + e.w, 0);
  const connected = accepted.length === need;
  frames.push({ note: connected ? `${need} edges join all ${g.nodes.length} nodes: the minimum spanning tree weighs ${accepted.map((e) => e.w).join(' + ')} = ${total}.` : `The edges ran out with only ${accepted.length} taken: the graph is not connected, so there is no spanning tree. The parts found weigh ${total} in all (a minimum spanning forest).`, accepted: [...accepted], rejected: [...rejected], inTree: touched() });
  return { algorithm: 'kruskal', frames, edges: accepted, total, connected, sorted };
}

export function prim(g: LabGraph, start: string): MstResult {
  const all = edgesOf(g);
  const inTree = [start];
  const accepted: MstEdge[] = [];
  const frames: MstFrame[] = [{ note: `Start the tree at ${start}.`, accepted: [], rejected: [], inTree: [start] }];
  while (inTree.length < g.nodes.length) {
    const crossing = all.filter((e) => inTree.includes(e.a) !== inTree.includes(e.b)).sort(byWeight);
    const e = crossing[0];
    if (!e) break;
    const added = inTree.includes(e.a) ? e.b : e.a;
    accepted.push(e);
    inTree.push(added);
    frames.push({ note: `Edges leaving the tree: ${crossing.map((x) => `${name(x)} (${x.w})`).join(', ')}. The cheapest is ${name(e)} (${e.w}), so ${added} joins the tree.`, accepted: [...accepted], rejected: [], current: e, inTree: [...inTree] });
  }
  const total = accepted.reduce((s, e) => s + e.w, 0);
  const connected = inTree.length === g.nodes.length;
  frames.push({ note: connected ? `All ${g.nodes.length} nodes are in the tree: the minimum spanning tree weighs ${accepted.map((e) => e.w).join(' + ')} = ${total}.` : `No edge leaves the tree, but ${g.nodes.filter((n) => !inTree.includes(n.id)).map((n) => n.id).join(', ')} cannot be reached from ${start}: the graph is not connected, so there is no spanning tree.`, accepted: [...accepted], rejected: [], inTree: [...inTree] });
  return { algorithm: 'prim', frames, edges: accepted, total, connected, sorted: [] };
}
