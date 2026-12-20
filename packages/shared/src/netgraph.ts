/**
 * Network topology matrices of an oriented circuit graph (network theory).
 *   Reduced incidence matrix A: one row per node except the reference (the last node); +1 where a
 *   branch leaves the node, −1 where it enters.
 *   A tree: n − 1 twigs joining every node with no loop; the other b − n + 1 branches are links.
 *   Fundamental tie-set (loop) matrix B: one loop per link, oriented like the link, made of the link
 *   and the tree path back; +1 for a branch along the loop direction, −1 against it.
 *   Fundamental cut-set matrix Q: one cut-set per twig, oriented like the twig; removing the twig
 *   splits the tree in two, and the cut-set is every branch between the two parts; +1 for a branch
 *   crossing the same way as the twig, −1 the other way.
 * Checks A·Bᵀ = 0 and Q·Bᵀ = 0, and counts the trees by det(A·Aᵀ). Deterministic, no AI.
 */

export const NETGRAPH_LIMITS = { maxNodes: 8, maxBranches: 14 } as const;

export interface NetBranch {
  /** 1-based branch number. */
  id: number;
  from: number;
  to: number;
}

export interface NetGraphInput {
  nodes: number;
  branches: NetBranch[];
  /** Twig branch ids, or empty to choose a tree automatically. */
  tree: number[];
}

export interface NetGraphResult {
  input: NetGraphInput;
  /** Twigs in increasing order, then links. */
  twigs: number[];
  links: number[];
  autoTree: boolean;
  reference: number;
  /** Rows for nodes 1…n−1; columns for branches 1…b. */
  incidence: number[][];
  /** One row per link (in the order of `links`). */
  tieSet: number[][];
  /** One row per twig (in the order of `twigs`). */
  cutSet: number[][];
  trees: number;
  orthogonalAB: boolean;
  orthogonalQB: boolean;
  answer: string;
}

function intList(text: string): number[] | undefined {
  const parts = text.split(/[\s,;]+/).filter(Boolean);
  if (parts.some((p) => !/^\d+$/.test(p))) return undefined;
  return parts.map(Number);
}

export function parseNetGraph(nodesText: string, branchesText: string, treeText: string): { values?: NetGraphInput; error?: string } {
  const nodes = Number(nodesText.trim());
  if (!nodesText.trim() || !Number.isInteger(nodes) || nodes < 2 || nodes > NETGRAPH_LIMITS.maxNodes) return { error: `The number of nodes is a whole number from 2 to ${NETGRAPH_LIMITS.maxNodes}.` };
  const items = branchesText.split(/[\s,;]+/).filter(Boolean);
  if (!items.length) return { error: 'Type each branch as from-to, such as 1-2 2-3 3-1.' };
  if (items.length > NETGRAPH_LIMITS.maxBranches) return { error: `Use at most ${NETGRAPH_LIMITS.maxBranches} branches.` };
  const branches: NetBranch[] = [];
  for (const [i, item] of items.entries()) {
    const m = /^(\d+)\s*(?:-|→|->|>)\s*(\d+)$/.exec(item);
    if (!m) return { error: `"${item}" is not a branch. Type each branch as from-to, such as 1-2.` };
    const from = Number(m[1]);
    const to = Number(m[2]);
    if (from < 1 || from > nodes || to < 1 || to > nodes) return { error: `Branch ${i + 1} (${item}) names a node outside 1 to ${nodes}.` };
    if (from === to) return { error: `Branch ${i + 1} (${item}) starts and ends at the same node; a self-loop has no place in these matrices.` };
    branches.push({ id: i + 1, from, to });
  }
  // Connected?
  const seen = new Set<number>([1]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const b of branches)
      if (seen.has(b.from) !== seen.has(b.to)) {
        seen.add(b.from);
        seen.add(b.to);
        grew = true;
      }
  }
  if (seen.size < nodes) {
    const missing = Array.from({ length: nodes }, (_, k) => k + 1).filter((k) => !seen.has(k));
    return { error: `The graph is not connected: node${missing.length > 1 ? 's' : ''} ${missing.join(', ')} cannot be reached from node 1.` };
  }
  const tree = treeText.trim() ? intList(treeText) : [];
  if (!tree) return { error: 'List the tree branches by number, such as 1 2 4, or leave it empty to choose one automatically.' };
  if (tree.length) {
    const bad = tree.find((t) => t < 1 || t > branches.length);
    if (bad !== undefined) return { error: `There is no branch ${bad}; branches are numbered 1 to ${branches.length}.` };
    if (new Set(tree).size !== tree.length) return { error: 'A tree branch is listed twice.' };
    if (tree.length !== nodes - 1) return { error: `A tree of ${nodes} nodes has exactly ${nodes - 1} twigs; you listed ${tree.length}.` };
    const parent = Array.from({ length: nodes + 1 }, (_, k) => k);
    const find = (x: number): number => (parent[x] === x ? x : (parent[x] = find(parent[x]!)));
    for (const t of tree) {
      const b = branches[t - 1]!;
      const ra = find(b.from);
      const rb = find(b.to);
      if (ra === rb) return { error: `Branches ${tree.join(', ')} make a loop, so they are not a tree.` };
      parent[ra] = rb;
    }
  }
  return { values: { nodes, branches, tree: [...tree].sort((a, b) => a - b) } };
}

/** Twigs on the tree path from node u to node v, each with +1 if walked along its direction. */
function treePath(u: number, v: number, twigs: NetBranch[]): { id: number; sign: number }[] {
  const prev = new Map<number, { node: number; id: number; sign: number }>();
  const queue = [u];
  const seen = new Set([u]);
  while (queue.length) {
    const x = queue.shift()!;
    if (x === v) break;
    for (const t of twigs) {
      const step = t.from === x ? { to: t.to, sign: 1 } : t.to === x ? { to: t.from, sign: -1 } : undefined;
      if (step && !seen.has(step.to)) {
        seen.add(step.to);
        prev.set(step.to, { node: x, id: t.id, sign: step.sign });
        queue.push(step.to);
      }
    }
  }
  const path: { id: number; sign: number }[] = [];
  let x = v;
  while (x !== u) {
    const p = prev.get(x)!;
    path.unshift({ id: p.id, sign: p.sign });
    x = p.node;
  }
  return path;
}

/** Determinant by fraction-free Gaussian elimination (Bareiss), exact for small integer matrices. */
function det(m: number[][]): number {
  const a = m.map((r) => r.slice());
  const n = a.length;
  if (!n) return 1;
  let sign = 1;
  let prev = 1;
  for (let k = 0; k < n - 1; k++) {
    if (a[k]![k] === 0) {
      const swap = a.findIndex((r, i) => i > k && r[k] !== 0);
      if (swap < 0) return 0;
      [a[k], a[swap]] = [a[swap]!, a[k]!];
      sign = -sign;
    }
    for (let i = k + 1; i < n; i++)
      for (let j = k + 1; j < n; j++) a[i]![j] = (a[i]![j]! * a[k]![k]! - a[i]![k]! * a[k]![j]!) / prev;
    prev = a[k]![k]!;
  }
  return sign * a[n - 1]![n - 1]!;
}

export function solveNetGraph(input: NetGraphInput): NetGraphResult {
  const { nodes, branches } = input;
  const b = branches.length;
  let twigIds = input.tree;
  const autoTree = !twigIds.length;
  if (autoTree) {
    // Take branches in order, skipping any that would close a loop.
    const parent = Array.from({ length: nodes + 1 }, (_, k) => k);
    const find = (x: number): number => (parent[x] === x ? x : (parent[x] = find(parent[x]!)));
    twigIds = [];
    for (const br of branches) {
      const ra = find(br.from);
      const rb = find(br.to);
      if (ra !== rb) {
        parent[ra] = rb;
        twigIds.push(br.id);
      }
    }
  }
  const twigSet = new Set(twigIds);
  const twigs = branches.filter((br) => twigSet.has(br.id));
  const links = branches.filter((br) => !twigSet.has(br.id));
  const reference = nodes;
  const incidence = Array.from({ length: nodes - 1 }, (_, i) => branches.map((br) => (br.from === i + 1 ? 1 : br.to === i + 1 ? -1 : 0)));
  const tieSet = links.map((l) => {
    const row = Array<number>(b).fill(0);
    row[l.id - 1] = 1;
    // Loop: along the link from → to, then back along the tree from `to` to `from`.
    for (const step of treePath(l.to, l.from, twigs)) row[step.id - 1] = step.sign;
    return row;
  });
  const cutSet = twigs.map((t) => {
    // Nodes on the head side of the twig once it is removed.
    const rest = twigs.filter((x) => x.id !== t.id);
    const side = new Set([t.to]);
    let grew = true;
    while (grew) {
      grew = false;
      for (const x of rest)
        if (side.has(x.from) !== side.has(x.to)) {
          side.add(x.from);
          side.add(x.to);
          grew = true;
        }
    }
    return branches.map((br) => (side.has(br.to) && !side.has(br.from) ? 1 : side.has(br.from) && !side.has(br.to) ? -1 : 0));
  });
  const dot = (u: number[], v: number[]) => u.reduce((s, x, i) => s + x * v[i]!, 0);
  const orthogonalAB = incidence.every((r) => tieSet.every((l) => dot(r, l) === 0));
  const orthogonalQB = cutSet.every((r) => tieSet.every((l) => dot(r, l) === 0));
  const aat = incidence.map((r) => incidence.map((s) => dot(r, s)));
  const trees = Math.round(det(aat));
  const ids = (xs: NetBranch[]) => xs.map((x) => `b${x.id}`).join(', ');
  const answer = `${nodes} nodes and ${b} branches: a tree has ${twigs.length} twig${twigs.length === 1 ? '' : 's'} (${ids(twigs)}) and leaves ${links.length} link${links.length === 1 ? '' : 's'}${links.length ? ` (${ids(links)})` : ''}, so there ${links.length === 1 ? 'is 1 fundamental loop' : `are ${links.length} fundamental loops`} and ${twigs.length} fundamental cut-set${twigs.length === 1 ? '' : 's'}. The graph has ${trees} different tree${trees === 1 ? '' : 's'}.`;
  return { input, twigs: twigs.map((t) => t.id), links: links.map((l) => l.id), autoTree, reference, incidence, tieSet, cutSet, trees, orthogonalAB, orthogonalQB, answer };
}

/** A matrix entry as text: 1, −1 or 0. */
export function fmtNetEntry(v: number): string {
  return v < 0 ? `−${-v}` : String(v);
}
