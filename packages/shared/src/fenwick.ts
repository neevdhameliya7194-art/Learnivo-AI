/**
 * Fenwick tree (binary indexed tree): prefix sums and point updates in O(log n).
 * Cell i stores the sum of the lowbit(i) elements ending at i. Every query and update shows the
 * cells it visits and how the index moves by its lowest set bit. Indices start at 1.
 * Deterministic, no AI.
 */

export const FENWICK_LIMITS = { maxValues: 16, maxOps: 20, maxAbs: 9999 } as const;

export type FenwickOp = { kind: 'sum'; k: number } | { kind: 'range'; l: number; r: number } | { kind: 'add'; i: number; delta: number };
export interface FenwickCell {
  i: number;
  /** i in binary. */
  binary: string;
  /** Lowest set bit of i: how many elements the cell covers. */
  lowbit: number;
  from: number;
  to: number;
  value: number;
}
export interface FenwickStep {
  op: FenwickOp;
  text: string;
  lines: string[];
  /** The answer of a query; undefined for an update. */
  result?: number;
  /** How many cells were read or changed. */
  visited: number;
}
export interface FenwickResult {
  /** The array and the tree before any operation. */
  values: number[];
  cells: FenwickCell[];
  steps: FenwickStep[];
  /** The array and the tree after all operations. */
  finalValues: number[];
  finalCells: FenwickCell[];
  changed: boolean;
}

const lowbit = (i: number) => i & -i;
const show = (x: number) => String(x).replace('-', '−');

export function parseFenwickValues(text: string): { values?: number[]; error?: string } {
  const parts = text.split(/[\s,;]+/).filter(Boolean);
  if (!parts.length) return { error: 'Type the array as numbers separated by commas, like 3, 2, -1, 6.' };
  if (parts.length > FENWICK_LIMITS.maxValues) return { error: `Use at most ${FENWICK_LIMITS.maxValues} numbers.` };
  const values: number[] = [];
  for (const p of parts) {
    const t = p.replace('−', '-');
    if (!/^-?\d{1,4}$/.test(t)) return { error: `"${p}" is not a whole number from −${FENWICK_LIMITS.maxAbs} to ${FENWICK_LIMITS.maxAbs}.` };
    values.push(Number(t));
  }
  return { values };
}

export function parseFenwickOps(text: string, n: number): { ops?: FenwickOp[]; error?: string } {
  const lines = text
    .split(/[\n;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (lines.length > FENWICK_LIMITS.maxOps) return { error: `Use at most ${FENWICK_LIMITS.maxOps} operations.` };
  const ops: FenwickOp[] = [];
  const index = (x: number, line: string) => (x < 1 || x > n ? `"${line}": positions run from 1 to ${n}, so ${x} is not one of them.` : null);
  for (const line of lines) {
    const m = /^(sum|prefix|range|add|update)\s*\(?\s*(\d{1,3})(?:\s*[, ]\s*([-−]?\d{1,4}))?\s*\)?$/i.exec(line);
    if (!m) return { error: `"${line}" is not an operation. Write sum 5, range 3 6 or add 4 2.` };
    const word = m[1]!.toLowerCase();
    const a = Number(m[2]);
    const b = m[3] === undefined ? undefined : Number(m[3].replace('−', '-'));
    const bad = index(a, line);
    if (bad) return { error: bad };
    if (word === 'sum' || word === 'prefix') {
      if (b !== undefined) return { error: `"${line}": sum takes one position, like sum 5. For a stretch use range 3 6.` };
      ops.push({ kind: 'sum', k: a });
    } else if (word === 'range') {
      if (b === undefined) return { error: `"${line}": range takes two positions, like range 3 6.` };
      const bad2 = index(b, line);
      if (bad2) return { error: bad2 };
      if (b < a) return { error: `"${line}": write the smaller position first.` };
      ops.push({ kind: 'range', l: a, r: b });
    } else {
      if (b === undefined) return { error: `"${line}": add takes a position and an amount, like add 4 2.` };
      ops.push({ kind: 'add', i: a, delta: b });
    }
  }
  return { ops };
}

export function runFenwick(values: number[], ops: FenwickOp[]): FenwickResult {
  const n = values.length;
  const arr = [...values];
  // Build in O(n): each cell hands its sum on to the next cell that covers it.
  const tree = [0, ...values];
  for (let i = 1; i <= n; i++) {
    const up = i + lowbit(i);
    if (up <= n) tree[up] = tree[up]! + tree[i]!;
  }
  const width = n.toString(2).length;
  const cells = (): FenwickCell[] => Array.from({ length: n }, (_, k) => ({ i: k + 1, binary: (k + 1).toString(2).padStart(width, '0'), lowbit: lowbit(k + 1), from: k + 1 - lowbit(k + 1) + 1, to: k + 1, value: tree[k + 1]! }));
  const covers = (i: number) => (lowbit(i) === 1 ? `position ${i}` : `positions ${i - lowbit(i) + 1} to ${i}`);
  const prefix = (k: number, lines: string[]): { total: number; count: number } => {
    let total = 0;
    let count = 0;
    const read: number[] = [];
    for (let i = k; i > 0; i -= lowbit(i)) {
      total += tree[i]!;
      count += 1;
      read.push(tree[i]!);
      const next = i - lowbit(i);
      lines.push(`tree[${i}] = ${show(tree[i]!)} covers ${covers(i)}. ${i} − ${lowbit(i)} = ${next}${next === 0 ? ', so stop' : ''}.`);
    }
    lines.push(`Sum of the first ${k} = ${read.length > 1 ? `${read.map(show).join(' + ')} = ` : ''}${show(total)}.`);
    return { total, count };
  };
  const first = cells();
  const steps: FenwickStep[] = [];
  let changed = false;
  for (const op of ops) {
    const lines: string[] = [];
    if (op.kind === 'sum') {
      const { total, count } = prefix(op.k, lines);
      steps.push({ op, text: `sum(${op.k})`, lines, result: total, visited: count });
    } else if (op.kind === 'range') {
      const hi = prefix(op.r, lines);
      let lo = { total: 0, count: 0 };
      if (op.l > 1) lo = prefix(op.l - 1, lines);
      const total = hi.total - lo.total;
      lines.push(op.l > 1 ? `Sum of positions ${op.l} to ${op.r} = sum(${op.r}) − sum(${op.l - 1}) = ${show(hi.total)} − ${show(lo.total)} = ${show(total)}.` : `Positions 1 to ${op.r} is just sum(${op.r}) = ${show(total)}.`);
      steps.push({ op, text: `range(${op.l}, ${op.r})`, lines, result: total, visited: hi.count + lo.count });
    } else {
      let count = 0;
      arr[op.i - 1] = arr[op.i - 1]! + op.delta;
      for (let i = op.i; i <= n; i += lowbit(i)) {
        const before = tree[i]!;
        tree[i] = before + op.delta;
        count += 1;
        const next = i + lowbit(i);
        lines.push(`tree[${i}] covers ${covers(i)}: ${show(before)} becomes ${show(tree[i]!)}. ${i} + ${lowbit(i)} = ${next}${next > n ? `, past ${n}, so stop` : ''}.`);
      }
      lines.push(`Element ${op.i} is now ${show(arr[op.i - 1]!)}. ${count} cell${count === 1 ? '' : 's'} changed.`);
      changed = true;
      steps.push({ op, text: `add(${op.i}, ${show(op.delta)})`, lines, visited: count });
    }
  }
  return { values: [...values], cells: first, steps, finalValues: arr, finalCells: cells(), changed };
}
