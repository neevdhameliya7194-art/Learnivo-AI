/**
 * Maximum subarray sum by Kadane's algorithm, one element at a time:
 *   cur = best sum of a subarray ending here = a[i] + max(cur, 0)   (extend, or start again when cur < 0)
 *   best = max(best, cur)
 * O(n) time and O(1) space, against n(n + 1)/2 subarrays for the brute force. The same answer is
 * max over r > l of P[r] − P[l] with prefix sums P (P[0] = 0). Subarrays are non-empty, so an
 * all-negative array gives its largest element. Indices are 0-based. Deterministic, no AI.
 */

export const MAXSUB_LIMITS = { maxN: 20, maxAbs: 9999 } as const;

export interface MaxSubInput {
  a: number[];
}

export interface MaxSubRow {
  i: number;
  value: number;
  /** Running sum before this element. */
  before: number;
  choice: 'first' | 'extend' | 'restart';
  /** Best sum of a subarray ending at i, and where it starts. */
  cur: number;
  curStart: number;
  best: number;
  bestL: number;
  bestR: number;
  improved: boolean;
  note: string;
}

export interface MaxSubResult {
  input: MaxSubInput;
  rows: MaxSubRow[];
  best: number;
  bestL: number;
  bestR: number;
  /** Prefix sums P[0..n]. */
  prefix: number[];
  subarrays: number;
  allNegative: boolean;
  answer: string;
}

export const showMaxSub = (v: number): string => String(v).replace('-', '−');

export function parseMaxSub(text: string): { values?: MaxSubInput; error?: string } {
  const L = MAXSUB_LIMITS;
  const tokens = text
    .replace(/[−–]/g, '-')
    .split(/[\s,;]+/)
    .filter(Boolean);
  if (!tokens.length) return { error: 'Type the array as whole numbers, such as −2 1 −3 4 −1 2 1 −5 4.' };
  if (tokens.length > L.maxN) return { error: `Use at most ${L.maxN} numbers.` };
  const a: number[] = [];
  for (const t of tokens) {
    if (!/^[+-]?\d+$/.test(t)) return { error: `"${t.replace('-', '−')}" is not a whole number.` };
    const v = Number(t);
    if (Math.abs(v) > L.maxAbs) return { error: `Each number is between −${L.maxAbs} and ${L.maxAbs}.` };
    a.push(v === 0 ? 0 : v);
  }
  return { values: { a } };
}

const span = (a: number[], l: number, r: number) => `a[${l}..${r}]`;

export function solveMaxSub(input: MaxSubInput): MaxSubResult {
  const s = showMaxSub;
  const { a } = input;
  const rows: MaxSubRow[] = [];
  let cur = 0;
  let curStart = 0;
  let best = -Infinity;
  let bestL = 0;
  let bestR = 0;
  for (let i = 0; i < a.length; i++) {
    const v = a[i]!;
    const before = cur;
    let choice: MaxSubRow['choice'];
    let note: string;
    if (i === 0) {
      choice = 'first';
      cur = v;
      curStart = 0;
      note = `a[0] = ${s(v)}: the only subarray ending here is a[0] itself, so cur = ${s(cur)}.`;
    } else if (before < 0) {
      choice = 'restart';
      cur = v;
      curStart = i;
      note = `a[${i}] = ${s(v)}: the running sum ${s(before)} is negative and would only drag this down, so start again here: cur = ${s(v)}.`;
    } else {
      choice = 'extend';
      cur = before + v;
      note = `a[${i}] = ${s(v)}: the running sum ${s(before)} is not negative, so extend it: cur = ${s(before)} ${v < 0 ? '−' : '+'} ${s(Math.abs(v))} = ${s(cur)} (${span(a, curStart, i)}).`;
    }
    const improved = cur > best;
    if (improved) {
      best = cur;
      bestL = curStart;
      bestR = i;
      note += ` New best ${s(best)}, ${span(a, bestL, bestR)}.`;
    } else {
      note += ` Best stays ${s(best)}.`;
    }
    rows.push({ i, value: v, before, choice, cur, curStart, best, bestL, bestR, improved, note });
  }
  const prefix = [0];
  for (const v of a) prefix.push(prefix[prefix.length - 1]! + v);
  const n = a.length;
  const subarrays = (n * (n + 1)) / 2;
  const allNegative = a.every((v) => v < 0);
  const answer =
    `The largest sum is ${s(best)}, from ${span(a, bestL, bestR)} = ${a.slice(bestL, bestR + 1).map(s).join(', ')} (0-based). ` +
    `Kadane's scan looked at each of the ${n} number${n === 1 ? '' : 's'} once; trying all ${subarrays} subarray${subarrays === 1 ? '' : 's'} gives the same sum.` +
    (allNegative ? ' Every number is negative, so the best is the single largest one (an empty subarray is not allowed here).' : '');
  return { input, rows, best, bestL, bestR, prefix, subarrays, allNegative, answer };
}
