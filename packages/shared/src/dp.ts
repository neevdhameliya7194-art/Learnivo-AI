/**
 * Dynamic programming tables: longest common subsequence, 0/1 knapsack, edit distance and
 * matrix-chain multiplication, each with its filled table and the traceback. Deterministic, no AI.
 */

export const DP_LIMITS = { maxString: 12, maxItems: 8, maxCapacity: 30, maxMatrices: 7, maxDim: 100, maxWeight: 30, maxValue: 999 } as const;

/** A table cell, with a mark when the traceback passes through it. */
export interface DpCell {
  v: number;
  on: boolean;
}

export function checkDpString(s: string, name: string): string | null {
  if (!s.length) return `Type ${name}.`;
  if (s.length > DP_LIMITS.maxString) return `Keep ${name} to ${DP_LIMITS.maxString} characters so the table stays readable.`;
  if (/\s/.test(s)) return `Leave the spaces out of ${name}.`;
  return null;
}

// ---------- Longest common subsequence ----------

export interface LcsResult {
  a: string;
  b: string;
  table: DpCell[][];
  length: number;
  lcs: string;
  steps: string[];
}

/** Ties in the traceback go up first, as in CLRS. */
export function lcs(a: string, b: string): LcsResult {
  const m = a.length;
  const n = b.length;
  const t: number[][] = Array.from({ length: m + 1 }, () => Array<number>(n + 1).fill(0));
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) t[i]![j] = a[i - 1] === b[j - 1] ? t[i - 1]![j - 1]! + 1 : Math.max(t[i - 1]![j]!, t[i]![j - 1]!);
  const table: DpCell[][] = t.map((row) => row.map((v) => ({ v, on: false })));
  const steps: string[] = [];
  let i = m;
  let j = n;
  let out = '';
  while (i > 0 && j > 0) {
    table[i]![j]!.on = true;
    if (a[i - 1] === b[j - 1]) {
      out = a[i - 1] + out;
      steps.push(`Row ${i} (${a[i - 1]}), column ${j} (${b[j - 1]}): the letters match, so ${a[i - 1]} is in the answer. Go diagonally up-left.`);
      i--;
      j--;
    } else if (t[i - 1]![j]! >= t[i]![j - 1]!) {
      steps.push(`Row ${i} (${a[i - 1]}), column ${j} (${b[j - 1]}): no match; the cell above (${t[i - 1]![j]}) is at least the cell to the left (${t[i]![j - 1]}). Go up.`);
      i--;
    } else {
      steps.push(`Row ${i} (${a[i - 1]}), column ${j} (${b[j - 1]}): no match; the cell to the left (${t[i]![j - 1]}) is larger than the cell above (${t[i - 1]![j]}). Go left.`);
      j--;
    }
  }
  table[i]![j]!.on = true;
  return { a, b, table, length: t[m]![n]!, lcs: out, steps };
}

// ---------- 0/1 knapsack ----------

export interface KnapsackResult {
  weights: number[];
  values: number[];
  capacity: number;
  table: DpCell[][];
  best: number;
  /** 1-based item numbers taken. */
  taken: number[];
  weight: number;
  steps: string[];
}

export function checkKnapsack(weights: readonly number[], values: readonly number[], capacity: number): string | null {
  if (!weights.length) return 'Type at least one weight.';
  if (weights.length !== values.length) return `There are ${weights.length} weight${weights.length === 1 ? '' : 's'} but ${values.length} value${values.length === 1 ? '' : 's'}. Each item needs both.`;
  if (weights.length > DP_LIMITS.maxItems) return `Use at most ${DP_LIMITS.maxItems} items.`;
  if (weights.some((w) => !Number.isInteger(w) || w < 1 || w > DP_LIMITS.maxWeight)) return `Each weight must be a whole number from 1 to ${DP_LIMITS.maxWeight}.`;
  if (values.some((v) => !Number.isInteger(v) || v < 0 || v > DP_LIMITS.maxValue)) return `Each value must be a whole number from 0 to ${DP_LIMITS.maxValue}.`;
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > DP_LIMITS.maxCapacity) return `The capacity must be a whole number from 1 to ${DP_LIMITS.maxCapacity}.`;
  return null;
}

export function knapsack(weights: readonly number[], values: readonly number[], capacity: number): KnapsackResult {
  const n = weights.length;
  const t: number[][] = Array.from({ length: n + 1 }, () => Array<number>(capacity + 1).fill(0));
  for (let i = 1; i <= n; i++)
    for (let w = 0; w <= capacity; w++) {
      const skip = t[i - 1]![w]!;
      const take = weights[i - 1]! <= w ? t[i - 1]![w - weights[i - 1]!]! + values[i - 1]! : -1;
      t[i]![w] = Math.max(skip, take);
    }
  const table: DpCell[][] = t.map((row) => row.map((v) => ({ v, on: false })));
  const steps: string[] = [];
  const taken: number[] = [];
  let w = capacity;
  for (let i = n; i >= 1; i--) {
    table[i]![w]!.on = true;
    if (t[i]![w] !== t[i - 1]![w]) {
      taken.unshift(i);
      steps.push(`Item ${i} (weight ${weights[i - 1]}, value ${values[i - 1]}): ${t[i]![w]} differs from the cell above (${t[i - 1]![w]}), so item ${i} is taken. Capacity left: ${w} − ${weights[i - 1]} = ${w - weights[i - 1]!}.`);
      w -= weights[i - 1]!;
    } else {
      steps.push(`Item ${i} (weight ${weights[i - 1]}, value ${values[i - 1]}): ${t[i]![w]} is the same as the cell above, so item ${i} is left out.`);
    }
  }
  table[0]![w]!.on = true;
  return { weights: [...weights], values: [...values], capacity, table, best: t[n]![capacity]!, taken, weight: taken.reduce((s, i) => s + weights[i - 1]!, 0), steps };
}

// ---------- Edit distance ----------

export interface EditResult {
  a: string;
  b: string;
  table: DpCell[][];
  distance: number;
  /** The operations that turn a into b, from left to right. */
  ops: string[];
}

/** Levenshtein distance: insert, delete and substitute each cost 1. */
export function editDistance(a: string, b: string): EditResult {
  const m = a.length;
  const n = b.length;
  const t: number[][] = Array.from({ length: m + 1 }, (_, i) => Array.from({ length: n + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) t[i]![j] = a[i - 1] === b[j - 1] ? t[i - 1]![j - 1]! : 1 + Math.min(t[i - 1]![j - 1]!, t[i - 1]![j]!, t[i]![j - 1]!);
  const table: DpCell[][] = t.map((row) => row.map((v) => ({ v, on: false })));
  const ops: string[] = [];
  let i = m;
  let j = n;
  while (i > 0 || j > 0) {
    table[i]![j]!.on = true;
    if (i > 0 && j > 0 && a[i - 1] === b[j - 1]) {
      ops.unshift(`Keep ${a[i - 1]}.`);
      i--;
      j--;
    } else if (i > 0 && j > 0 && t[i]![j] === t[i - 1]![j - 1]! + 1) {
      ops.unshift(`Replace ${a[i - 1]} with ${b[j - 1]}.`);
      i--;
      j--;
    } else if (i > 0 && t[i]![j] === t[i - 1]![j]! + 1) {
      ops.unshift(`Delete ${a[i - 1]}.`);
      i--;
    } else {
      ops.unshift(`Insert ${b[j - 1]}.`);
      j--;
    }
  }
  table[0]![0]!.on = true;
  return { a, b, table, distance: t[m]![n]!, ops };
}

// ---------- Matrix-chain multiplication ----------

export interface ChainResult {
  dims: number[];
  /** m[i][j], 1-based in the text, null below the diagonal. */
  cost: (number | null)[][];
  split: (number | null)[][];
  best: number;
  order: string;
  steps: string[];
}

export function parseDims(text: string): { dims?: number[]; error?: string } {
  const parts = text.replace(/[x×*]/gi, ' ').split(/[\s,;]+/).filter(Boolean);
  if (parts.length < 3) return { error: 'Type at least three dimensions: 10, 20, 30 means A1 is 10 × 20 and A2 is 20 × 30.' };
  if (parts.length > DP_LIMITS.maxMatrices + 1) return { error: `Use at most ${DP_LIMITS.maxMatrices} matrices (${DP_LIMITS.maxMatrices + 1} dimensions).` };
  const dims: number[] = [];
  for (const p of parts) {
    if (!/^\d+$/.test(p) || Number(p) < 1 || Number(p) > DP_LIMITS.maxDim) return { error: `"${p}" is not a whole number from 1 to ${DP_LIMITS.maxDim}.` };
    dims.push(Number(p));
  }
  return { dims };
}

export function matrixChain(dims: readonly number[]): ChainResult {
  const n = dims.length - 1;
  const cost: (number | null)[][] = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (j < i ? null : 0)));
  const split: (number | null)[][] = Array.from({ length: n }, () => Array<number | null>(n).fill(null));
  const steps: string[] = [];
  for (let len = 2; len <= n; len++)
    for (let i = 0; i + len - 1 < n; i++) {
      const j = i + len - 1;
      let best = Infinity;
      let at = i;
      const tries: string[] = [];
      for (let k = i; k < j; k++) {
        const c = cost[i]![k]! + cost[k + 1]![j]! + dims[i]! * dims[k + 1]! * dims[j + 1]!;
        tries.push(`k = ${k + 1}: ${cost[i]![k]} + ${cost[k + 1]![j]} + ${dims[i]}×${dims[k + 1]}×${dims[j + 1]} = ${c}`);
        if (c < best) {
          best = c;
          at = k;
        }
      }
      cost[i]![j] = best;
      split[i]![j] = at + 1;
      steps.push(`m[${i + 1}, ${j + 1}]: ${tries.join('; ')}. Smallest is ${best}${tries.length > 1 ? ` at k = ${at + 1}` : ''}.`);
    }
  const paren = (i: number, j: number): string => (i === j ? `A${i + 1}` : `(${paren(i, split[i]![j]! - 1)} ${paren(split[i]![j]!, j)})`);
  return { dims: [...dims], cost, split, best: cost[0]![n - 1]!, order: n === 1 ? 'A1' : paren(0, n - 1), steps };
}
