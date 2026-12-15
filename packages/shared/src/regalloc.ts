/**
 * Register allocation by graph colouring (Chaitin–Briggs). The interference graph has one node per
 * variable and an edge between two variables that are live at the same time. With K registers:
 *   simplify: repeatedly remove a node with fewer than K neighbours left (alphabetically first) and push it;
 *   spill candidate: if every node left has K or more neighbours, push the one with the most neighbours
 *     (alphabetically first on a tie) as a possible spill;
 *   select: pop the stack and give each node the lowest register no coloured neighbour uses; a node with
 *     none free is an actual spill (kept in memory).
 * The fewest registers that avoid spilling (the chromatic number) is found by exact search for comparison.
 * Deterministic, no AI.
 */

export const REGALLOC_LIMITS = { maxNodes: 10, maxEdges: 40, minK: 1, maxK: 8 } as const;

export interface RegAllocInput {
  /** Variable names, sorted. */
  nodes: string[];
  /** Edges as [i, j] index pairs with i < j, sorted. */
  edges: [number, number][];
  k: number;
}

export interface RegAllocStep {
  phase: 'simplify' | 'spill' | 'select';
  node: number;
  /** For simplify and spill: neighbours left in the graph when the node was removed. */
  degree?: number;
  /** For select: register number from 1, or 0 for an actual spill. */
  reg?: number;
  /** Stack contents (bottom first) after this step. */
  stack: number[];
  note: string;
}

export interface RegAllocResult {
  input: RegAllocInput;
  steps: RegAllocStep[];
  /** Register per node (1 … K), or 0 if spilled. */
  reg: number[];
  /** Nodes pushed as possible spills. */
  candidates: number[];
  /** Nodes actually spilled. */
  spilled: number[];
  /** Nodes removed by simplify alone before the first spill candidate (all nodes if none). */
  simplifiedFirst: number;
  /** Fewest registers that colour the graph with no spill. */
  chromatic: number;
  /** Neighbours of each node in the whole graph. */
  degree: number[];
  answer: string;
}

const NAME = /^[A-Za-z_][A-Za-z0-9_]{0,3}$/;

export function parseRegAlloc(edges: string, k: string): { values?: RegAllocInput; error?: string } {
  const L = REGALLOC_LIMITS;
  const kt = k.trim();
  if (!/^\d+$/.test(kt) || Number(kt) < L.minK || Number(kt) > L.maxK) return { error: `Registers K is a whole number from ${L.minK} to ${L.maxK}.` };
  const items = edges
    .split(/[,;\n]+/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (!items.length) return { error: 'Enter the interference edges, such as a-b, b-c.' };
  const names = new Set<string>();
  const pairs: [string, string][] = [];
  for (const it of items) {
    const parts = it.split(/\s*[-–—]\s*/);
    if (parts.length === 1) {
      if (!NAME.test(parts[0]!)) return { error: `“${it}” is not a variable name: use a letter then up to 3 letters or digits.` };
      names.add(parts[0]!);
      continue;
    }
    if (parts.length !== 2) return { error: `“${it}” is not an edge: write two variables joined by a dash, such as a-b.` };
    const [a, b] = parts as [string, string];
    for (const v of [a, b]) if (!NAME.test(v)) return { error: `“${v}” is not a variable name: use a letter then up to 3 letters or digits.` };
    if (a === b) return { error: `${a}-${a} joins a variable to itself; a variable never interferes with itself.` };
    names.add(a);
    names.add(b);
    pairs.push([a, b]);
  }
  if (names.size > L.maxNodes) return { error: `Use at most ${L.maxNodes} variables; there are ${names.size}.` };
  const nodes = [...names].sort();
  const idx = new Map(nodes.map((n, i) => [n, i]));
  const seen = new Set<string>();
  const list: [number, number][] = [];
  for (const [a, b] of pairs) {
    const i = Math.min(idx.get(a)!, idx.get(b)!);
    const j = Math.max(idx.get(a)!, idx.get(b)!);
    const key = `${i},${j}`;
    if (seen.has(key)) return { error: `The edge ${nodes[i]}-${nodes[j]} is listed twice.` };
    seen.add(key);
    list.push([i, j]);
  }
  if (list.length > L.maxEdges) return { error: `Use at most ${L.maxEdges} edges.` };
  list.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  return { values: { nodes, edges: list, k: Number(kt) } };
}

function adjacency(n: number, edges: [number, number][]): Set<number>[] {
  const adj = Array.from({ length: n }, () => new Set<number>());
  for (const [a, b] of edges) {
    adj[a]!.add(b);
    adj[b]!.add(a);
  }
  return adj;
}

/** Fewest colours for a proper colouring, by backtracking (n ≤ 10). */
export function chromaticNumber(n: number, edges: [number, number][]): number {
  if (n === 0) return 0;
  const adj = adjacency(n, edges);
  const colour = Array<number>(n).fill(0);
  const tryK = (k: number, v: number): boolean => {
    if (v === n) return true;
    for (let c = 1; c <= k; c++) {
      let ok = true;
      for (const u of adj[v]!) if (u < v && colour[u] === c) ok = false;
      if (!ok) continue;
      colour[v] = c;
      if (tryK(k, v + 1)) return true;
    }
    colour[v] = 0;
    return false;
  };
  for (let k = 1; k <= n; k++) if (tryK(k, 0)) return k;
  return n;
}

export function solveRegAlloc(input: RegAllocInput): RegAllocResult {
  const { nodes, edges, k } = input;
  const n = nodes.length;
  const adj = adjacency(n, edges);
  const degree = adj.map((s) => s.size);
  const left = new Set(nodes.map((_, i) => i));
  const deg = (v: number) => [...adj[v]!].filter((u) => left.has(u)).length;
  const stack: number[] = [];
  const steps: RegAllocStep[] = [];
  const candidates: number[] = [];
  let simplifiedFirst = -1;
  while (left.size) {
    const order = [...left].sort((a, b) => a - b);
    const low = order.find((v) => deg(v) < k);
    if (low !== undefined) {
      const d = deg(low);
      left.delete(low);
      stack.push(low);
      steps.push({ phase: 'simplify', node: low, degree: d, stack: [...stack], note: `Simplify: ${nodes[low]} has ${d} neighbour${d === 1 ? '' : 's'} left, fewer than K = ${k}, so it can always get a register. Remove it and push it.` });
    } else {
      if (simplifiedFirst < 0) simplifiedFirst = n - left.size;
      let best = order[0]!;
      for (const v of order) if (deg(v) > deg(best)) best = v;
      const d = deg(best);
      left.delete(best);
      stack.push(best);
      candidates.push(best);
      steps.push({ phase: 'spill', node: best, degree: d, stack: [...stack], note: `Stuck: every variable left has at least K = ${k} neighbours. Push ${nodes[best]}, which has the most (${d}), as a possible spill and carry on.` });
    }
  }
  if (simplifiedFirst < 0) simplifiedFirst = n;
  const reg = Array<number>(n).fill(-1);
  const spilled: number[] = [];
  while (stack.length) {
    const v = stack.pop()!;
    const used = new Set([...adj[v]!].map((u) => reg[u]!).filter((x) => x > 0));
    let r = 0;
    for (let c = 1; c <= k; c++)
      if (!used.has(c)) {
        r = c;
        break;
      }
    reg[v] = r;
    if (!r) spilled.push(v);
    const usedList = [...used].sort((a, b) => a - b).map((x) => `R${x}`);
    const why = usedList.length ? `its coloured neighbours use ${usedList.join(', ')}` : 'no neighbour has a register yet';
    steps.push({
      phase: 'select',
      node: v,
      reg: r,
      stack: [...stack],
      note: r ? `Select: pop ${nodes[v]}; ${why}, so it gets R${r}${candidates.includes(v) ? ' — the possible spill was coloured after all' : ''}.` : `Select: pop ${nodes[v]}; ${why}, so no register is free and ${nodes[v]} is spilled to memory.`,
    });
  }
  const chromatic = chromaticNumber(n, edges);
  const names = (vs: number[]) => vs.map((v) => nodes[v]).join(', ');
  const assigned = nodes.map((name, i) => (reg[i] ? `${name} → R${reg[i]}` : null)).filter(Boolean).join(', ');
  const answer = spilled.length
    ? `With ${k} register${k === 1 ? '' : 's'}, ${names(spilled)} ${spilled.length === 1 ? 'is' : 'are'} spilled to memory${assigned ? ` and ${assigned}` : ''}; at least ${chromatic} registers are needed to avoid spilling.`
    : `All ${n} variables fit in ${k} register${k === 1 ? '' : 's'}: ${assigned}${candidates.length ? ` (${names(candidates)} ${candidates.length === 1 ? 'was' : 'were'} pushed as a possible spill but still got a register)` : ''}; the fewest registers possible is ${chromatic}.`;
  return { input, steps, reg, candidates, spilled, simplifiedFirst, chromatic, degree, answer };
}
