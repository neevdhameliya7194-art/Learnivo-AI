/**
 * Lowest common ancestor by binary lifting. up[k][v] is the ancestor 2ᵏ levels above v, from
 * up[k][v] = up[k − 1][up[k − 1][v]]. A query lifts the deeper node to the same depth, then lifts
 * both as long as their ancestors differ; the parent is the answer. Deterministic, no AI.
 */

export const LCA_LIMITS = { nodes: 15 } as const;

export interface LcaInput {
  nodes: string[];
  /** Index of the parent, −1 for the root. */
  parent: number[];
  u: number;
  v: number;
}

export interface LcaStep {
  u: number;
  v: number;
  note: string;
}

export interface LcaResult {
  input: LcaInput;
  depth: number[];
  /** up[k][v], −1 when there is no such ancestor. */
  up: number[][];
  steps: LcaStep[];
  lca: number;
  /** Edges between u and v. */
  distance: number;
  jumps: number;
  answer: string;
}

export const LCA_EXAMPLES: { label: string; edges: string; u: string; v: string }[] = [
  { label: 'Two branches', edges: 'A-B, A-C, B-D, B-E, D-F, F-G, G-H, E-I, C-J', u: 'H', v: 'I' },
  { label: 'One above the other', edges: 'A-B, A-C, B-D, B-E, D-F, F-G, G-H, E-I, C-J', u: 'B', v: 'G' },
  { label: 'Long chain', edges: 'A-B, B-C, C-D, D-E, E-F, F-G, G-H, B-K, K-L, L-M, M-N, N-P', u: 'H', v: 'P' },
];

export function parseLca(edgesText: string, uText: string, vText: string): { values?: LcaInput; error?: string } {
  const parts = edgesText.toUpperCase().split(/[,;\n]+/).map((s) => s.trim()).filter(Boolean);
  if (!parts.length) return { error: 'Type the tree as parent-child pairs, such as A-B, A-C, B-D.' };
  const nodes: string[] = [];
  const parent: number[] = [];
  const id = (s: string) => {
    if (!nodes.includes(s)) {
      nodes.push(s);
      parent.push(-1);
    }
    return nodes.indexOf(s);
  };
  for (const p of parts) {
    const m = /^([A-Z0-9]{1,2})\s*-\s*([A-Z0-9]{1,2})$/.exec(p);
    if (!m) return { error: `"${p}" is not a parent-child pair. Write A-B, with names of one or two letters or digits.` };
    if (m[1] === m[2]) return { error: `${m[1]} cannot be its own parent.` };
    const [a, b] = [id(m[1]!), id(m[2]!)];
    if (parent[b] !== -1) return { error: `${m[2]} has two parents. In a tree every node has at most one.` };
    parent[b] = a;
  }
  if (nodes.length > LCA_LIMITS.nodes) return { error: `Use at most ${LCA_LIMITS.nodes} nodes.` };
  for (let i = 0; i < nodes.length; i++) {
    let [at, seen] = [i, 0];
    while (at !== -1 && seen <= nodes.length) [at, seen] = [parent[at]!, seen + 1];
    if (at !== -1) return { error: `${nodes[i]} is its own ancestor. A tree has no circles.` };
  }
  const roots = nodes.filter((_, i) => parent[i] === -1);
  if (roots.length > 1) return { error: `There are ${roots.length} roots (${roots.join(', ')}). A tree has one.` };
  const [u, v] = [uText, vText].map((s) => nodes.indexOf(s.trim().toUpperCase())) as [number, number];
  if (u < 0 || v < 0) return { error: `"${(u < 0 ? uText : vText).trim()}" is not a node of this tree.` };
  return { values: { nodes, parent, u, v } };
}

export function solveLca(input: LcaInput): LcaResult {
  const { nodes, parent, u, v } = input;
  const depth = nodes.map((_, i) => {
    let d = 0;
    for (let at = parent[i]!; at !== -1; at = parent[at]!) d++;
    return d;
  });
  const up = [parent.slice()];
  while (2 ** up.length <= Math.max(...depth)) {
    const low = up.at(-1)!;
    up.push(low.map((a) => (a === -1 ? -1 : low[a]!)));
  }
  const nm = (i: number) => nodes[i]!;
  const levels = (k: number) => `${2 ** k} level${k === 0 ? '' : 's'}`;
  let [a, b] = [u, v];
  let jumps = 0;
  const steps: LcaStep[] = [];
  const say = (note: string) => steps.push({ u: a, v: b, note });
  const gap = Math.abs(depth[u]! - depth[v]!);
  say(gap ? `${nm(u)} is at depth ${depth[u]} and ${nm(v)} at depth ${depth[v]}. Lift the deeper one by ${gap}.` : `${nm(u)} and ${nm(v)} are both at depth ${depth[u]}, so nothing has to be lifted first.`);
  for (let k = up.length - 1; k >= 0; k--) {
    if (!((gap >> k) & 1)) continue;
    const deepU = depth[a]! > depth[b]!;
    const from = deepU ? a : b;
    const to = up[k]![from]!;
    if (deepU) a = to;
    else b = to;
    jumps++;
    say(`Jump ${levels(k)} up: ${nm(from)} → ${nm(to)}, at depth ${depth[to]}.`);
  }
  if (a === b) say(`Both are now ${nm(a)}. One node was above the other, so ${nm(a)} is the answer.`);
  else {
    for (let k = up.length - 1; k >= 0; k--) {
      const [x, y] = [up[k]![a]!, up[k]![b]!];
      if (x === y) {
        say(x === -1 ? `${levels(k)} up is above the root for both. Do not jump.` : `${levels(k)} up both reach ${nm(x)}. It is a common ancestor, but maybe not the lowest. Do not jump.`);
        continue;
      }
      const was = `${nm(a)} → ${nm(x)} and ${nm(b)} → ${nm(y)}`;
      [a, b] = [x, y];
      jumps += 2;
      say(`${levels(k)} up the ancestors differ, so jump: ${was}.`);
    }
    const top = parent[a]!;
    const pair = `${nm(a)} and ${nm(b)}`;
    [a, b] = [top, top];
    say(`${pair} are different but have the same parent, ${nm(top)}. That is the answer.`);
  }
  const distance = depth[u]! + depth[v]! - 2 * depth[a]!;
  return { input, depth, up, steps, lca: a, distance, jumps, answer: `The lowest common ancestor of ${nm(u)} and ${nm(v)} is ${nm(a)}. The path between them has ${distance} edge${distance === 1 ? '' : 's'}.` };
}
