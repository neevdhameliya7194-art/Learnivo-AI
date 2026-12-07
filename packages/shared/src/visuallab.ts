/**
 * Engineering Visual Lab: deterministic step-by-step simulations.
 *
 * Every simulation is plain code in this file (never generated or downloaded code).
 * Each one returns a list of frames; the app plays them like slides. Every frame has
 * a sentence describing what happens, so the lab works with a screen reader and with
 * reduced motion (step through instead of animating).
 */

// ---------- Sorting ----------

export type SortAlgorithm = 'bubble' | 'insertion' | 'selection' | 'merge' | 'quick';

export const SORT_INFO: Record<SortAlgorithm, { name: string; best: string; average: string; worst: string; space: string; stable: boolean }> = {
  bubble: { name: 'Bubble sort', best: 'O(n)', average: 'O(n²)', worst: 'O(n²)', space: 'O(1)', stable: true },
  insertion: { name: 'Insertion sort', best: 'O(n)', average: 'O(n²)', worst: 'O(n²)', space: 'O(1)', stable: true },
  selection: { name: 'Selection sort', best: 'O(n²)', average: 'O(n²)', worst: 'O(n²)', space: 'O(1)', stable: false },
  merge: { name: 'Merge sort', best: 'O(n log n)', average: 'O(n log n)', worst: 'O(n log n)', space: 'O(n)', stable: true },
  quick: { name: 'Quick sort (Lomuto)', best: 'O(n log n)', average: 'O(n log n)', worst: 'O(n²)', space: 'O(log n)', stable: false },
};

export interface SortFrame {
  array: number[];
  /** Indices being compared. */
  compare?: [number, number];
  /** Indices just swapped or written. */
  changed?: number[];
  /** Indices known to be in their final place. */
  sorted: number[];
  /** Quick sort pivot index / merge sort range being worked on. */
  pivot?: number;
  range?: [number, number];
  note: string;
  comparisons: number;
  writes: number;
}

export const LAB_LIMITS = { maxArray: 16, minValue: -999, maxValue: 999, maxFrames: 2000 } as const;

/** Reads "5, 3 8 1" into numbers; returns an error message instead of throwing. */
export function parseNumberList(text: string): { values: number[]; error?: string } {
  const parts = text.split(/[\s,;]+/).filter(Boolean);
  if (!parts.length) return { values: [], error: 'Type a few numbers, e.g. 5, 3, 8, 1' };
  const values = parts.map(Number);
  if (values.some((v) => !Number.isInteger(v))) return { values: [], error: 'Use whole numbers only.' };
  if (values.some((v) => v < LAB_LIMITS.minValue || v > LAB_LIMITS.maxValue)) return { values: [], error: `Use numbers between ${LAB_LIMITS.minValue} and ${LAB_LIMITS.maxValue}.` };
  if (values.length < 2) return { values: [], error: 'Use at least 2 numbers.' };
  if (values.length > LAB_LIMITS.maxArray) return { values: [], error: `Use at most ${LAB_LIMITS.maxArray} numbers so every step stays readable.` };
  return { values };
}

export function sortFrames(input: readonly number[], algorithm: SortAlgorithm): SortFrame[] {
  const a = [...input];
  const n = a.length;
  const frames: SortFrame[] = [];
  let comparisons = 0;
  let writes = 0;
  let sorted = new Set<number>();
  const push = (f: Omit<SortFrame, 'array' | 'sorted' | 'comparisons' | 'writes'>) => {
    if (frames.length < LAB_LIMITS.maxFrames) frames.push({ array: [...a], sorted: [...sorted].sort((x, y) => x - y), comparisons, writes, ...f });
  };
  const swap = (i: number, j: number) => {
    [a[i], a[j]] = [a[j]!, a[i]!];
    writes += 2;
  };
  push({ note: `Start: ${n} numbers to sort with ${SORT_INFO[algorithm].name.toLowerCase()}.` });

  if (algorithm === 'bubble') {
    for (let pass = 0; pass < n - 1; pass++) {
      let swapped = false;
      for (let j = 0; j < n - 1 - pass; j++) {
        comparisons++;
        push({ compare: [j, j + 1], note: `Compare ${a[j]} and ${a[j + 1]}.` });
        if (a[j]! > a[j + 1]!) {
          swap(j, j + 1);
          swapped = true;
          push({ changed: [j, j + 1], note: `${a[j + 1]} > ${a[j]}, so swap them.` });
        }
      }
      sorted.add(n - 1 - pass);
      if (!swapped) {
        sorted = new Set(a.map((_, i) => i));
        push({ note: `No swaps in pass ${pass + 1}: the list is sorted (early exit).` });
        break;
      }
      push({ note: `End of pass ${pass + 1}: ${a[n - 1 - pass]} is in its final place.` });
    }
    sorted = new Set(a.map((_, i) => i));
  } else if (algorithm === 'insertion') {
    sorted.add(0);
    for (let i = 1; i < n; i++) {
      const key = a[i]!;
      let j = i - 1;
      push({ compare: [i, i], note: `Take ${key} and insert it into the sorted part on the left.` });
      while (j >= 0) {
        comparisons++;
        push({ compare: [j, j + 1], note: `Compare ${a[j]} with ${key}.` });
        if (a[j]! <= key) break;
        a[j + 1] = a[j]!;
        writes++;
        push({ changed: [j + 1], note: `${a[j + 1]} > ${key}: shift it one place right.` });
        j--;
      }
      a[j + 1] = key;
      writes++;
      for (let k = 0; k <= i; k++) sorted.add(k);
      push({ changed: [j + 1], note: `Place ${key} at position ${j + 1}. The first ${i + 1} numbers are now in order.` });
    }
    sorted = new Set(a.map((_, i) => i));
  } else if (algorithm === 'selection') {
    for (let i = 0; i < n - 1; i++) {
      let min = i;
      for (let j = i + 1; j < n; j++) {
        comparisons++;
        push({ compare: [min, j], note: `Smallest so far is ${a[min]}; compare with ${a[j]}.` });
        if (a[j]! < a[min]!) min = j;
      }
      if (min !== i) {
        swap(i, min);
        push({ changed: [i, min], note: `Swap the smallest (${a[i]}) into position ${i}.` });
      }
      sorted.add(i);
      push({ note: `${a[i]} is in its final place.` });
    }
    sorted = new Set(a.map((_, i) => i));
  } else if (algorithm === 'merge') {
    const merge = (lo: number, mid: number, hi: number) => {
      const left = a.slice(lo, mid + 1);
      const right = a.slice(mid + 1, hi + 1);
      let i = 0;
      let j = 0;
      let k = lo;
      push({ range: [lo, hi], note: `Merge [${left.join(', ')}] and [${right.join(', ')}].` });
      while (i < left.length && j < right.length) {
        comparisons++;
        if (left[i]! <= right[j]!) a[k] = left[i++]!;
        else a[k] = right[j++]!;
        writes++;
        push({ range: [lo, hi], changed: [k], note: `Write ${a[k]} at position ${k}.` });
        k++;
      }
      while (i < left.length) {
        a[k] = left[i++]!;
        writes++;
        push({ range: [lo, hi], changed: [k], note: `Copy the remaining ${a[k]}.` });
        k++;
      }
      while (j < right.length) {
        a[k] = right[j++]!;
        writes++;
        push({ range: [lo, hi], changed: [k], note: `Copy the remaining ${a[k]}.` });
        k++;
      }
    };
    const sort = (lo: number, hi: number) => {
      if (lo >= hi) return;
      const mid = Math.floor((lo + hi) / 2);
      push({ range: [lo, hi], note: `Split positions ${lo}–${hi} into ${lo}–${mid} and ${mid + 1}–${hi}.` });
      sort(lo, mid);
      sort(mid + 1, hi);
      merge(lo, mid, hi);
    };
    sort(0, n - 1);
    sorted = new Set(a.map((_, i) => i));
  } else {
    const partition = (lo: number, hi: number) => {
      const pivot = a[hi]!;
      push({ pivot: hi, range: [lo, hi], note: `Pivot ${pivot} (last element of ${lo}–${hi}).` });
      let i = lo;
      for (let j = lo; j < hi; j++) {
        comparisons++;
        push({ pivot: hi, range: [lo, hi], compare: [j, hi], note: `Is ${a[j]} < ${pivot}?` });
        if (a[j]! < pivot) {
          if (i !== j) {
            swap(i, j);
            push({ pivot: hi, range: [lo, hi], changed: [i, j], note: `Yes: move ${a[i]} to the left side (position ${i}).` });
          }
          i++;
        }
      }
      if (i !== hi) swap(i, hi);
      sorted.add(i);
      push({ changed: [i, hi], note: `Put the pivot ${pivot} at position ${i}: smaller numbers are left of it, others right.` });
      return i;
    };
    const sort = (lo: number, hi: number) => {
      if (lo > hi) return;
      if (lo === hi) {
        sorted.add(lo);
        return;
      }
      const p = partition(lo, hi);
      sort(lo, p - 1);
      sort(p + 1, hi);
    };
    sort(0, n - 1);
    sorted = new Set(a.map((_, i) => i));
  }
  push({ note: `Done: ${a.join(', ')}. ${comparisons} comparisons, ${writes} writes.` });
  return frames;
}

// ---------- Binary search ----------

export interface SearchFrame {
  array: number[];
  lo: number;
  hi: number;
  mid?: number;
  found?: number | null;
  note: string;
}

/** Binary search on the sorted copy of `input`. */
export function binarySearchFrames(input: readonly number[], target: number): SearchFrame[] {
  const a = [...input].sort((x, y) => x - y);
  const frames: SearchFrame[] = [{ array: a, lo: 0, hi: a.length - 1, note: `Search for ${target} in the sorted list (binary search needs sorted input).` }];
  let lo = 0;
  let hi = a.length - 1;
  let steps = 0;
  while (lo <= hi) {
    steps++;
    const mid = Math.floor((lo + hi) / 2);
    if (a[mid] === target) {
      frames.push({ array: a, lo, hi, mid, found: mid, note: `Middle is ${a[mid]} at position ${mid}: found after ${steps} step${steps === 1 ? '' : 's'}.` });
      return frames;
    }
    if (a[mid]! < target) {
      frames.push({ array: a, lo, hi, mid, note: `Middle is ${a[mid]} < ${target}: discard the left half.` });
      lo = mid + 1;
    } else {
      frames.push({ array: a, lo, hi, mid, note: `Middle is ${a[mid]} > ${target}: discard the right half.` });
      hi = mid - 1;
    }
  }
  frames.push({ array: a, lo, hi, found: null, note: `The range is empty: ${target} is not in the list (${steps} step${steps === 1 ? '' : 's'}; at most ⌈log₂(n+1)⌉ = ${Math.ceil(Math.log2(a.length + 1))}).` });
  return frames;
}

// ---------- Graphs ----------

export interface LabGraph {
  nodes: { id: string; x: number; y: number }[];
  edges: [string, string][];
  /** Edge weights in the same order as `edges` (1 when missing). */
  weights?: number[];
}

/** A small undirected sample graph laid out on a 0..1 grid. */
export const SAMPLE_GRAPH: LabGraph = {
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
  ],
};

export interface GraphFrame {
  current?: string;
  visited: string[];
  /** Queue (BFS) or stack (DFS), front/top first. */
  frontier: string[];
  /** Edge used to reach a newly discovered node. */
  treeEdges: [string, string][];
  note: string;
}

function neighbours(g: LabGraph, id: string): string[] {
  return g.edges
    .flatMap(([a, b]) => (a === id ? [b] : b === id ? [a] : []))
    .sort();
}

/** Breadth-first or depth-first traversal; neighbours are taken in alphabetical order. */
export function traversalFrames(g: LabGraph, start: string, kind: 'bfs' | 'dfs'): GraphFrame[] {
  const visited: string[] = [];
  const treeEdges: [string, string][] = [];
  const frames: GraphFrame[] = [];
  const name = kind === 'bfs' ? 'queue' : 'stack';
  if (!g.nodes.some((n) => n.id === start)) return [{ visited, frontier: [], treeEdges, note: `There is no node ${start}.` }];
  if (kind === 'bfs') {
    const queue = [start];
    const seen = new Set([start]);
    frames.push({ visited: [], frontier: [...queue], treeEdges: [], note: `Put ${start} in the queue.` });
    while (queue.length) {
      const cur = queue.shift()!;
      visited.push(cur);
      const added: string[] = [];
      for (const nb of neighbours(g, cur)) {
        if (!seen.has(nb)) {
          seen.add(nb);
          queue.push(nb);
          treeEdges.push([cur, nb]);
          added.push(nb);
        }
      }
      frames.push({ current: cur, visited: [...visited], frontier: [...queue], treeEdges: [...treeEdges], note: `Visit ${cur}. ${added.length ? `Add unvisited neighbours ${added.join(', ')} to the back of the queue.` : 'No new neighbours.'}` });
    }
  } else {
    const stack: [string, string | null][] = [[start, null]];
    frames.push({ visited: [], frontier: [start], treeEdges: [], note: `Push ${start} on the stack.` });
    while (stack.length) {
      const [cur, from] = stack.pop()!;
      if (visited.includes(cur)) {
        frames.push({ visited: [...visited], frontier: stack.map((s) => s[0]).reverse(), treeEdges: [...treeEdges], note: `${cur} was already visited: skip it.` });
        continue;
      }
      visited.push(cur);
      if (from) treeEdges.push([from, cur]);
      const next = neighbours(g, cur).filter((nb) => !visited.includes(nb));
      // Push in reverse so the alphabetically first neighbour is explored first.
      for (const nb of [...next].reverse()) stack.push([nb, cur]);
      frames.push({ current: cur, visited: [...visited], frontier: stack.map((s) => s[0]).reverse(), treeEdges: [...treeEdges], note: `Visit ${cur}. ${next.length ? `Push ${next.join(', ')} on the stack.` : 'Nothing new to push: backtrack.'}` });
    }
  }
  frames.push({ visited: [...visited], frontier: [], treeEdges: [...treeEdges], note: `Done. Visit order: ${visited.join(' → ')}. The ${name} is empty.` });
  return frames;
}

// ---------- Binary search tree ----------

export interface BstNode {
  value: number;
  left?: BstNode;
  right?: BstNode;
}

export interface BstFrame {
  root?: BstNode;
  /** Values on the path being followed. */
  path: number[];
  highlight?: number;
  note: string;
}

const cloneTree = (n?: BstNode): BstNode | undefined => (n ? { value: n.value, left: cloneTree(n.left), right: cloneTree(n.right) } : undefined);

/** Inserts values one by one (duplicates ignored), recording each comparison. */
export function bstInsertFrames(values: readonly number[]): BstFrame[] {
  let root: BstNode | undefined;
  const frames: BstFrame[] = [{ path: [], note: 'Start with an empty tree.' }];
  for (const v of values) {
    if (!root) {
      root = { value: v };
      frames.push({ root: cloneTree(root), path: [v], highlight: v, note: `${v} becomes the root.` });
      continue;
    }
    let cur = root;
    const path: number[] = [];
    for (;;) {
      path.push(cur.value);
      if (v === cur.value) {
        frames.push({ root: cloneTree(root), path: [...path], highlight: cur.value, note: `${v} is already in the tree: duplicates are ignored.` });
        break;
      }
      const side = v < cur.value ? 'left' : 'right';
      frames.push({ root: cloneTree(root), path: [...path], highlight: cur.value, note: `${v} ${side === 'left' ? '<' : '>'} ${cur.value}: go ${side}.` });
      const next = cur[side];
      if (!next) {
        cur[side] = { value: v };
        frames.push({ root: cloneTree(root), path: [...path, v], highlight: v, note: `Empty spot: insert ${v} as the ${side} child of ${cur.value}.` });
        break;
      }
      cur = next;
    }
  }
  return frames;
}

export function bstHeight(n?: BstNode): number {
  return n ? 1 + Math.max(bstHeight(n.left), bstHeight(n.right)) : 0;
}

export function bstTraversal(n: BstNode | undefined, order: 'inorder' | 'preorder' | 'postorder'): number[] {
  if (!n) return [];
  const l = bstTraversal(n.left, order);
  const r = bstTraversal(n.right, order);
  return order === 'inorder' ? [...l, n.value, ...r] : order === 'preorder' ? [n.value, ...l, ...r] : [...l, ...r, n.value];
}

/** x in 0..1 by in-order position, depth from 0, for drawing. */
export function bstLayout(root?: BstNode): { value: number; x: number; depth: number; parent?: number }[] {
  const out: { value: number; x: number; depth: number; parent?: number }[] = [];
  const order = bstTraversal(root, 'inorder');
  const walk = (n: BstNode | undefined, depth: number, parent?: number) => {
    if (!n) return;
    out.push({ value: n.value, x: order.length > 1 ? order.indexOf(n.value) / (order.length - 1) : 0.5, depth, ...(parent !== undefined ? { parent } : {}) });
    walk(n.left, depth + 1, n.value);
    walk(n.right, depth + 1, n.value);
  };
  walk(root, 0);
  return out;
}

// ---------- Matrices ----------

export type Matrix = number[][];

export function parseMatrix(text: string): { m: Matrix; error?: string } {
  const rows = text
    .trim()
    .split(/\r?\n|;/)
    .map((r) => r.trim())
    .filter(Boolean)
    .map((r) => r.split(/[\s,]+/).filter(Boolean).map(Number));
  if (!rows.length) return { m: [], error: 'Type one row per line, numbers separated by spaces.' };
  if (rows.some((r) => r.some((v) => !Number.isFinite(v)))) return { m: [], error: 'Use numbers only.' };
  if (rows.some((r) => r.length !== rows[0]!.length)) return { m: [], error: 'Every row needs the same number of values.' };
  if (rows.length > 4 || rows[0]!.length > 4) return { m: [], error: 'Use at most 4 rows and 4 columns.' };
  return { m: rows };
}

export interface MatrixFrame {
  result: (number | null)[][];
  /** Cell being computed, row i of A, column j of B. */
  cell?: [number, number];
  note: string;
}

const fmt = (v: number) => (Number.isInteger(v) ? String(v) : String(Math.round(v * 1000) / 1000));

/** A × B one cell at a time, showing the dot product. */
export function matMulFrames(A: Matrix, B: Matrix): { frames: MatrixFrame[]; error?: string } {
  const n = A.length;
  const m = A[0]?.length ?? 0;
  const p = B[0]?.length ?? 0;
  if (m !== B.length) return { frames: [], error: `A has ${m} column${m === 1 ? '' : 's'} but B has ${B.length} row${B.length === 1 ? '' : 's'}: A × B needs them equal.` };
  const result: (number | null)[][] = Array.from({ length: n }, () => Array<number | null>(p).fill(null));
  const frames: MatrixFrame[] = [{ result: result.map((r) => [...r]), note: `A is ${n}×${m}, B is ${m}×${p}, so A × B is ${n}×${p}.` }];
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < p; j++) {
      let sum = 0;
      const terms: string[] = [];
      for (let k = 0; k < m; k++) {
        sum += A[i]![k]! * B[k]![j]!;
        terms.push(`${fmt(A[i]![k]!)}×${fmt(B[k]![j]!)}`);
      }
      result[i]![j] = Math.round(sum * 1e9) / 1e9;
      frames.push({ result: result.map((r) => [...r]), cell: [i, j], note: `Row ${i + 1} of A · column ${j + 1} of B = ${terms.join(' + ')} = ${fmt(sum)}.` });
    }
  }
  return { frames };
}

export function transpose(A: Matrix): Matrix {
  return (A[0] ?? []).map((_, j) => A.map((r) => r[j]!));
}

/** Determinant by cofactor expansion along the first row, with the working shown. */
export function determinant(A: Matrix): { value: number; steps: string[]; error?: string } {
  const n = A.length;
  if (!n || A.some((r) => r.length !== n)) return { value: NaN, steps: [], error: 'The determinant needs a square matrix.' };
  const steps: string[] = [];
  const det = (M: Matrix, depth: number): number => {
    if (M.length === 1) return M[0]![0]!;
    if (M.length === 2) {
      const v = M[0]![0]! * M[1]![1]! - M[0]![1]! * M[1]![0]!;
      if (depth === 0) steps.push(`det = ${fmt(M[0]![0]!)}×${fmt(M[1]![1]!)} − ${fmt(M[0]![1]!)}×${fmt(M[1]![0]!)} = ${fmt(v)}`);
      return v;
    }
    let total = 0;
    const parts: string[] = [];
    M[0]!.forEach((a, j) => {
      const minor = M.slice(1).map((r) => r.filter((_, c) => c !== j));
      const sign = j % 2 === 0 ? 1 : -1;
      const d = det(minor, depth + 1);
      total += sign * a * d;
      parts.push(`${sign > 0 ? '+' : '−'} ${fmt(a)}×(${fmt(d)})`);
      if (depth === 0) steps.push(`Cofactor of row 1, column ${j + 1}: sign ${sign > 0 ? '+' : '−'}, minor determinant ${fmt(d)}`);
    });
    if (depth === 0) steps.push(`det = ${parts.join(' ').replace(/^\+ /, '')} = ${fmt(total)}`);
    return total;
  };
  const value = Math.round(det(A, 0) * 1e9) / 1e9;
  return { value, steps };
}

// ---------- Logic circuits ----------

export type Gate = 'AND' | 'OR' | 'NOT' | 'NAND' | 'NOR' | 'XOR' | 'XNOR';
export const GATES: Gate[] = ['AND', 'OR', 'NOT', 'NAND', 'NOR', 'XOR', 'XNOR'];

export function gate(g: Gate, a: 0 | 1, b: 0 | 1 = 0): 0 | 1 {
  const r = g === 'AND' ? a & b : g === 'OR' ? a | b : g === 'NOT' ? 1 - a : g === 'NAND' ? 1 - (a & b) : g === 'NOR' ? 1 - (a | b) : g === 'XOR' ? a ^ b : 1 - (a ^ b);
  return r as 0 | 1;
}

export const GATE_EXPRESSION: Record<Gate, string> = { AND: 'A·B', OR: 'A + B', NOT: 'A̅', NAND: '(A·B)̅', NOR: '(A + B)̅', XOR: 'A ⊕ B', XNOR: '(A ⊕ B)̅' };

export function truthTable(g: Gate): { a: 0 | 1; b?: 0 | 1; out: 0 | 1 }[] {
  if (g === 'NOT') return ([0, 1] as const).map((a) => ({ a, out: gate('NOT', a) }));
  return ([0, 1] as const).flatMap((a) => ([0, 1] as const).map((b) => ({ a, b, out: gate(g, a, b) })));
}

/** Full adder from two half adders: sum = A⊕B⊕Cin, carry = A·B + Cin·(A⊕B). */
export function fullAdder(a: 0 | 1, b: 0 | 1, cin: 0 | 1): { sum: 0 | 1; carry: 0 | 1; steps: string[] } {
  const x = gate('XOR', a, b);
  const sum = gate('XOR', x, cin);
  const c1 = gate('AND', a, b);
  const c2 = gate('AND', cin, x);
  const carry = gate('OR', c1, c2);
  return {
    sum,
    carry,
    steps: [`A ⊕ B = ${a} ⊕ ${b} = ${x}`, `Sum = (A ⊕ B) ⊕ Cin = ${x} ⊕ ${cin} = ${sum}`, `A · B = ${c1}`, `Cin · (A ⊕ B) = ${c2}`, `Carry = ${c1} + ${c2} = ${carry}`],
  };
}

/** Ripple-carry addition of two unsigned numbers, bit by bit (least significant first). */
export function rippleAdd(x: number, y: number, bits = 4): { sumBits: (0 | 1)[]; carryOut: 0 | 1; steps: string[]; value: number } {
  const max = 2 ** bits - 1;
  const a = Math.max(0, Math.min(max, Math.trunc(x)));
  const b = Math.max(0, Math.min(max, Math.trunc(y)));
  let carry: 0 | 1 = 0;
  const sumBits: (0 | 1)[] = [];
  const steps: string[] = [];
  for (let i = 0; i < bits; i++) {
    const ai = ((a >> i) & 1) as 0 | 1;
    const bi = ((b >> i) & 1) as 0 | 1;
    const r = fullAdder(ai, bi, carry);
    steps.push(`Bit ${i}: ${ai} + ${bi} + carry ${carry} → sum ${r.sum}, carry ${r.carry}`);
    sumBits.push(r.sum);
    carry = r.carry;
  }
  const value = sumBits.reduce<number>((s, bit, i) => s + bit * 2 ** i, 0) + carry * 2 ** bits;
  return { sumBits, carryOut: carry, steps, value };
}

// ---------- A single neuron (perceptron) ----------

export type Activation = 'step' | 'sigmoid' | 'relu';

export function activate(z: number, f: Activation): number {
  return f === 'step' ? (z >= 0 ? 1 : 0) : f === 'relu' ? Math.max(0, z) : 1 / (1 + Math.exp(-z));
}

export function neuronForward(inputs: number[], weights: number[], bias: number, f: Activation): { z: number; out: number; working: string } {
  const terms = inputs.map((x, i) => `${fmt(weights[i] ?? 0)}×${fmt(x)}`);
  const z = inputs.reduce((s, x, i) => s + x * (weights[i] ?? 0), bias);
  const out = activate(z, f);
  return { z, out, working: `z = ${terms.join(' + ')} + (${fmt(bias)}) = ${fmt(z)}; ${f}(z) = ${fmt(out)}` };
}

export interface PerceptronEpoch {
  epoch: number;
  weights: [number, number];
  bias: number;
  errors: number;
  note: string;
}

/**
 * Trains a 2-input perceptron with the classic rule w ← w + η(t − y)x on a gate's truth
 * table. Converges for linearly separable gates (AND, OR, NAND, NOR) and never for XOR,
 * which is the point of the demo.
 */
export function trainPerceptron(g: Exclude<Gate, 'NOT'>, rate = 0.1, maxEpochs = 20): PerceptronEpoch[] {
  const data = truthTable(g) as { a: 0 | 1; b: 0 | 1; out: 0 | 1 }[];
  let w: [number, number] = [0, 0];
  let bias = 0;
  const out: PerceptronEpoch[] = [];
  for (let e = 1; e <= maxEpochs; e++) {
    let errors = 0;
    for (const row of data) {
      const y = activate(w[0] * row.a + w[1] * row.b + bias, 'step');
      const err = row.out - y;
      if (err !== 0) {
        errors++;
        w = [round3(w[0] + rate * err * row.a), round3(w[1] + rate * err * row.b)];
        bias = round3(bias + rate * err);
      }
    }
    out.push({ epoch: e, weights: w, bias, errors, note: errors ? `Epoch ${e}: ${errors} wrong, weights adjusted.` : `Epoch ${e}: all 4 rows correct — converged.` });
    if (!errors) break;
  }
  return out;
}

const round3 = (v: number) => Math.round(v * 1000) / 1000;
