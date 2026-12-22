import { parseBoolExpr } from './digital';

/**
 * Reduced ordered binary decision diagrams (ROBDDs). Shannon expansion F = x′·F(x=0) + x·F(x=1) splits
 * the truth table variable by variable; equal sub-tables share one node, and a node whose two branches
 * are the same is left out. For a fixed variable order the result is unique. Deterministic, no AI.
 */

export const BDD_LIMITS = { maxVars: 6 } as const;

export interface BddInput {
  text: string;
  /** Variables in test order. */
  order: string[];
  /** Truth table as a string of 0s and 1s, the first variable of `order` being the most significant. */
  table: string;
}

export interface BddNode {
  /** 0 and 1 are the terminals; decision nodes count from 2 in level order. */
  id: number;
  level: number;
  low: number;
  high: number;
}

export interface BddResult {
  input: BddInput;
  nodes: BddNode[];
  root: number;
  /** Rows of the truth table with output 1. */
  ones: number;
  best: { order: string[]; size: number };
  worst: { order: string[]; size: number };
  lines: string[];
  answer: string;
}

export function parseBdd(text: string, orderText: string): { values?: BddInput; error?: string } {
  const p = parseBoolExpr(text, BDD_LIMITS.maxVars);
  if (!p.fn) return { error: p.error };
  const { vars, ones } = p.fn;
  const order = orderText.trim() ? orderText.toUpperCase().replace(/[\s,<]+/g, '').split('') : vars;
  const missing = vars.filter((v) => !order.includes(v));
  if (missing.length) return { error: `The order leaves out ${missing.join(', ')}.` };
  const extra = order.find((v) => !vars.includes(v));
  if (extra) return { error: `"${extra}" is in the order but not in the expression.` };
  if (new Set(order).size !== order.length) return { error: 'Write each variable once in the order.' };
  const base = Array.from({ length: 1 << vars.length }, () => '0');
  for (const row of ones) base[row] = '1';
  return { values: { text: text.trim(), order, table: reorder(base.join(''), vars, order) } };
}

/** The same function with its truth table written for another variable order. */
function reorder(table: string, from: readonly string[], to: readonly string[]): string {
  const n = from.length;
  const place = to.map((v) => n - 1 - from.indexOf(v));
  let out = '';
  for (let row = 0; row < table.length; row++) {
    let at = 0;
    for (let k = 0; k < n; k++) if ((row >> (n - 1 - k)) & 1) at |= 1 << place[k]!;
    out += table[at];
  }
  return out;
}

/** Decision nodes needed: distinct sub-tables, at each level, whose two halves differ. */
function sizeOf(table: string): number {
  let size = 0;
  let level = new Set([table]);
  while ([...level][0]!.length > 1) {
    const next = new Set<string>();
    for (const t of level) {
      const a = t.slice(0, t.length / 2);
      const b = t.slice(t.length / 2);
      if (a !== b) size++;
      next.add(a);
      next.add(b);
    }
    level = next;
  }
  return size;
}

function permutations(xs: readonly string[]): string[][] {
  if (xs.length < 2) return [[...xs]];
  return xs.flatMap((x, i) => permutations([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p]));
}

export function solveBdd(input: BddInput): BddResult {
  const { order, table } = input;
  // Build top-down; the key is the sub-table, whose length also gives the level.
  const made = new Map<string, { level: number; low: string; high: string }>();
  const reduce = (t: string): string => {
    if (!t.includes('1')) return '0';
    if (!t.includes('0')) return '1';
    const a = t.slice(0, t.length / 2);
    const b = t.slice(t.length / 2);
    if (a === b) return reduce(a);
    if (!made.has(t)) made.set(t, { level: order.length - Math.log2(t.length), low: reduce(a), high: reduce(b) });
    return t;
  };
  const top = reduce(table);
  // Number the nodes level by level, left to right as they are reached from above.
  const ids = new Map<string, number>([
    ['0', 0],
    ['1', 1],
  ]);
  const queue: string[] = [];
  for (let level = 0; level < order.length; level++) {
    if (made.get(top)?.level === level) queue.push(top);
    const from = queue.flatMap((k) => [made.get(k)!.low, made.get(k)!.high]);
    for (const k of from) if (made.get(k)?.level === level && !queue.includes(k)) queue.push(k);
  }
  queue.forEach((k, i) => ids.set(k, i + 2));
  const nodes = queue.map((k) => ({ id: ids.get(k)!, level: made.get(k)!.level, low: ids.get(made.get(k)!.low)!, high: ids.get(made.get(k)!.high)! }));

  let best = { order, size: nodes.length };
  let worst = best;
  for (const p of permutations([...order].sort())) {
    const size = sizeOf(reorder(table, order, p));
    if (size < best.size) best = { order: p, size };
    if (size > worst.size) worst = { order: p, size };
  }
  const n = order.length;
  const full = 2 ** n - 1;
  const ones = [...table].filter((x) => x === '1').length;
  const count = (k: number, one: string) => `${k} ${one}${k === 1 ? '' : 's'}`;
  const unused = order.filter((_, k) => !nodes.some((x) => x.level === k));
  const lines = [
    `The full decision tree tests ${count(n, 'variable')} on every path and has ${count(full, 'decision node')}.`,
    `Sharing equal parts and dropping needless tests leaves ${count(nodes.length, 'node')}.`,
    `The output is 1 for ${ones} of the ${table.length} input rows.`,
  ];
  if (unused.length && nodes.length) lines.push(`The output does not depend on ${unused.join(', ')}, so ${unused.length === 1 ? 'it is' : 'they are'} never tested.`);
  lines.push(
    best.size === worst.size
      ? 'Every variable order gives the same number of nodes for this function.'
      : `Best order: ${best.order.join(', ')} with ${count(best.size, 'node')}. Worst: ${worst.order.join(', ')} with ${count(worst.size, 'node')}.`,
  );
  lines.push(nodes.length ? `Each node is a 2-to-1 multiplexer, so ${count(nodes.length, 'multiplexer')} would build it.` : 'No multiplexer is needed: the output is a constant.');
  return {
    input,
    nodes,
    root: ids.get(top)!,
    ones,
    best,
    worst,
    lines,
    answer: nodes.length ? `Tested in the order ${order.join(', ')}, the function needs ${count(nodes.length, 'decision node')}.` : `The output is always ${top}, so the diagram is just the ${top} box.`,
  };
}

/** Follow one row of inputs (bits in the diagram's variable order) from the root to a terminal. */
export function walkBdd(r: BddResult, bits: string): { path: number[]; value: 0 | 1 } {
  const path = [r.root];
  while (path[path.length - 1]! > 1) {
    const node = r.nodes[path[path.length - 1]! - 2]!;
    path.push(bits[node.level] === '1' ? node.high : node.low);
  }
  return { path, value: path[path.length - 1] as 0 | 1 };
}
