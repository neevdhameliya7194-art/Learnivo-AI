/**
 * Sparse table for range queries on a fixed array. Level k holds the answer for every block of
 * length 2^k: st[k][i] = op(st[k − 1][i], st[k − 1][i + 2^(k − 1)]). A query [l, r] uses the
 * largest k with 2^k ≤ r − l + 1 and combines two blocks that may overlap; that is only correct
 * for idempotent operations (min, max, gcd: op(x, x) = x). Building costs O(n log n), each query
 * O(1). Indices start at 0. Deterministic, no AI.
 */

export const SPARSE_LIMITS = { minLen: 2, maxLen: 16, maxAbs: 999 } as const;

export type SparseOp = 'min' | 'max' | 'gcd';

export const SPARSE_OPS: readonly { id: SparseOp; label: string }[] = [
  { id: 'min', label: 'Minimum' },
  { id: 'max', label: 'Maximum' },
  { id: 'gcd', label: 'GCD' },
];

export interface SparseInput {
  values: number[];
  op: SparseOp;
  l: number;
  r: number;
}

export interface SparseLevel {
  k: number;
  /** Block length 2^k. */
  len: number;
  cells: number[];
}

export interface SparseResult {
  input: SparseInput;
  levels: SparseLevel[];
  /** Cells stored in all levels together. */
  cells: number;
  /** Combine operations used to build levels 1 and up. */
  buildOps: number;
  k: number;
  /** Start of the left and right blocks of the query. */
  leftStart: number;
  rightStart: number;
  leftValue: number;
  rightValue: number;
  value: number;
  /** Positions covered by both blocks (empty when the length is a power of two). */
  overlap: [number, number] | null;
  answer: string;
}

const gcd2 = (a: number, b: number): number => {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y) [x, y] = [y, x % y];
  return x;
};

export function sparseCombine(op: SparseOp, a: number, b: number): number {
  return op === 'min' ? Math.min(a, b) : op === 'max' ? Math.max(a, b) : gcd2(a, b);
}

/** ⌊log₂ n⌋ for n ≥ 1. */
export function sparseLog2(n: number): number {
  let k = 0;
  while (2 ** (k + 1) <= n) k++;
  return k;
}

export const sparseShow = (v: number) => String(v).replace('-', '−');

export function parseSparse(valuesText: string, op: string, lText: string, rText: string): { values?: SparseInput; error?: string } {
  const parts = valuesText
    .replace(/−/g, '-')
    .split(/[\s,]+/)
    .filter(Boolean);
  if (parts.length < SPARSE_LIMITS.minLen || parts.length > SPARSE_LIMITS.maxLen) return { error: `Type ${SPARSE_LIMITS.minLen} to ${SPARSE_LIMITS.maxLen} whole numbers, separated by spaces.` };
  const values: number[] = [];
  for (const p of parts) {
    const v = Number(p);
    if (!/^-?\d+$/.test(p) || !Number.isInteger(v) || Math.abs(v) > SPARSE_LIMITS.maxAbs) return { error: `"${p}" is not a whole number from −${SPARSE_LIMITS.maxAbs} to ${SPARSE_LIMITS.maxAbs}.` };
    values.push(v);
  }
  if (op !== 'min' && op !== 'max' && op !== 'gcd') return { error: 'Choose minimum, maximum or GCD.' };
  const n = values.length;
  const l = Number(lText.trim());
  const r = Number(rText.trim());
  if (!lText.trim() || !Number.isInteger(l) || l < 0 || l >= n) return { error: `The left end l is a position from 0 to ${n - 1}.` };
  if (!rText.trim() || !Number.isInteger(r) || r < 0 || r >= n) return { error: `The right end r is a position from 0 to ${n - 1}.` };
  if (l > r) return { error: 'The left end l must not be after the right end r.' };
  if (op === 'gcd' && values.every((v) => v === 0)) return { error: 'For GCD, at least one number must not be 0.' };
  return { values: { values, op, l, r } };
}

export function solveSparse(input: SparseInput): SparseResult {
  const { values, op, l, r } = input;
  const n = values.length;
  const levels: SparseLevel[] = [{ k: 0, len: 1, cells: [...values] }];
  let buildOps = 0;
  for (let k = 1; 2 ** k <= n; k++) {
    const prev = levels[k - 1]!.cells;
    const half = 2 ** (k - 1);
    const cells: number[] = [];
    for (let i = 0; i + 2 ** k <= n; i++) {
      cells.push(sparseCombine(op, prev[i]!, prev[i + half]!));
      buildOps++;
    }
    levels.push({ k, len: 2 ** k, cells });
  }
  const cells = levels.reduce((s, x) => s + x.cells.length, 0);
  const len = r - l + 1;
  const k = sparseLog2(len);
  const leftStart = l;
  const rightStart = r - 2 ** k + 1;
  const leftValue = levels[k]!.cells[leftStart]!;
  const rightValue = levels[k]!.cells[rightStart]!;
  const value = sparseCombine(op, leftValue, rightValue);
  const overlap: [number, number] | null = rightStart <= leftStart + 2 ** k - 1 && rightStart !== leftStart ? [rightStart, leftStart + 2 ** k - 1] : null;
  const name = op === 'min' ? 'Minimum' : op === 'max' ? 'Maximum' : 'GCD';
  const blocks =
    rightStart === leftStart
      ? `the length ${len} is a power of two, so one block st[${k}][${l}] = ${sparseShow(leftValue)} answers it`
      : `k = ${k} (2^${k} = ${2 ** k}); combine st[${k}][${leftStart}] = ${sparseShow(leftValue)} (positions ${leftStart}–${leftStart + 2 ** k - 1}) and st[${k}][${rightStart}] = ${sparseShow(rightValue)} (positions ${rightStart}–${r})`;
  const answer = `${name} of positions ${l} to ${r} = ${sparseShow(value)}: ${blocks}. The table has ${levels.length} level${levels.length === 1 ? '' : 's'} and ${cells} cells.`;
  return { input, levels, cells, buildOps, k, leftStart, rightStart, leftValue, rightValue, value, overlap, answer };
}
