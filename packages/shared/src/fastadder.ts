/**
 * Carry-skip and carry-select adders against ripple carry, in a stated unit-gate-delay model
 * (Δ = one gate delay):
 *  - p_i = a_i XOR b_i and g_i = a_i·b_i are ready at 1Δ; the carry-in c0 at 0;
 *  - one ripple stage c_{i+1} = g_i + p_i·c_i takes 2Δ (AND then OR), a sum s_i = p_i XOR c_i 1Δ;
 *  - a block propagate P = AND of the block's p_i is ready at 2Δ;
 *  - carry-skip: block carry-out = (carry rippled inside the block) OR (P AND block carry-in),
 *    2Δ after the carry-in; the long ripple of an incoming carry through a block with P = 1 is a
 *    false path (the skip carries it), so an incoming carry only ripples inside the block to
 *    reach its sum bits;
 *  - carry-select: every block after the first adds twice in parallel (carry-in 0 and 1) and a
 *    2Δ multiplexer picks the carry-out and sums when the real carry-in arrives.
 * Blocks are taken from the least significant bit; the top block may be shorter.
 * Worst-case (data-independent) times. Deterministic, no AI.
 */

export const FASTADD_LIMITS = { minBits: 2, maxBits: 32 } as const;

export interface FastAddInput {
  n: number;
  k: number;
  a: number;
  b: number;
}

export interface FastAddBlock {
  index: number;
  lo: number;
  hi: number;
  /** All p_i in the block are 1 for these operands: the carry-in would skip. */
  propagate: boolean;
  carryIn: number;
  carryOut: number;
  skipOutTime: number;
  selectOutTime: number;
}

export interface FastAddTimes {
  /** Carry into bit i (i = 0…n, c_n is the carry-out). */
  carry: number[];
  sum: number[];
  total: number;
  /** The output that is ready last: "c16" or "s15". */
  last: string;
}

export interface FastAddResult {
  input: FastAddInput;
  sum: number;
  carryOut: number;
  carries: number[];
  blocks: FastAddBlock[];
  ripple: FastAddTimes;
  skip: FastAddTimes;
  select: FastAddTimes;
  /** Worst-case time for every block size 1…n. */
  sweep: { k: number; skip: number; select: number }[];
  bestSkip: { k: number; t: number };
  bestSelect: { k: number; t: number };
  answer: string;
}

const lastOf = (carry: number[], sum: number[]): { total: number; last: string } => {
  let total = carry[carry.length - 1]!;
  let last = `c${carry.length - 1}`;
  for (let i = sum.length - 1; i >= 0; i--) {
    if (sum[i]! > total) {
      total = sum[i]!;
      last = `s${i}`;
    }
  }
  return { total, last };
};

const blocksOf = (n: number, k: number) => {
  const out: [number, number][] = [];
  for (let lo = 0; lo < n; lo += k) out.push([lo, Math.min(n, lo + k) - 1]);
  return out;
};

/** Ripple carry: c_i ready at 2i + 1 (c0 at 0), s_i one gate later. */
export function rippleTimes(n: number): FastAddTimes {
  const carry = [0];
  const sum: number[] = [];
  for (let i = 0; i < n; i++) {
    sum.push(Math.max(1, carry[i]!) + 1);
    carry.push(Math.max(1, carry[i]!) + 2);
  }
  return { carry, sum, ...lastOf(carry, sum) };
}

export function skipTimes(n: number, k: number): FastAddTimes {
  const carry: number[] = Array(n + 1).fill(0);
  const sum: number[] = Array(n).fill(0);
  let cin = 0;
  for (const [lo, hi] of blocksOf(n, k)) {
    // Carry into bit lo + j: generated inside the block (from bit lo at 1Δ) or the block's carry-in rippling j stages.
    for (let i = lo; i <= hi; i++) {
      const j = i - lo;
      const t = i === lo ? cin : Math.max(2 * j + 1, Math.max(1, cin) + 2 * j);
      carry[i] = t;
      sum[i] = Math.max(1, t) + 1;
    }
    const len = hi - lo + 1;
    const out = Math.max(2 * len + 1, Math.max(2, cin) + 2);
    carry[hi + 1] = out;
    cin = out;
  }
  return { carry, sum, ...lastOf(carry, sum) };
}

export function selectTimes(n: number, k: number): FastAddTimes {
  const carry: number[] = Array(n + 1).fill(0);
  const sum: number[] = Array(n).fill(0);
  let cin = 0;
  for (const [b, [lo, hi]] of blocksOf(n, k).entries()) {
    const len = hi - lo + 1;
    if (b === 0) {
      for (let i = lo; i <= hi; i++) {
        const j = i - lo;
        carry[i] = j === 0 ? 0 : 2 * j + 1;
        sum[i] = Math.max(1, carry[i]!) + 1;
      }
      cin = 2 * len + 1;
    } else {
      // Both versions ripple from the block's own constant carry-in; a mux picks when cin arrives.
      carry[lo] = cin;
      for (let i = lo; i <= hi; i++) {
        const j = i - lo;
        const local = j === 0 ? 1 : 2 * j + 1;
        if (i > lo) carry[i] = Math.max(local, cin);
        sum[i] = Math.max(local + 1, cin) + 2;
      }
      cin = Math.max(2 * len + 1, cin) + 2;
    }
    carry[hi + 1] = cin;
  }
  return { carry, sum, ...lastOf(carry, sum) };
}

const parseNum = (text: string, name: string, n: number): { v?: number; error?: string } => {
  const t = text.trim().replace(/_/g, '');
  const max = 2 ** n - 1;
  const msg = `${name} must be a whole number from 0 to ${max} (decimal, or binary starting 0b).`;
  let v: number;
  if (/^0b[01]+$/i.test(t)) v = parseInt(t.slice(2), 2);
  else if (/^\d+$/.test(t)) v = Number(t);
  else return { error: msg };
  if (v > max) return { error: msg };
  return { v };
};

export function parseFastAdd(nText: string, kText: string, aText: string, bText: string): { values?: FastAddInput; error?: string } {
  const n = Number(nText.trim());
  if (!nText.trim() || !Number.isInteger(n) || n < FASTADD_LIMITS.minBits || n > FASTADD_LIMITS.maxBits) return { error: `The width n must be a whole number of bits from ${FASTADD_LIMITS.minBits} to ${FASTADD_LIMITS.maxBits}.` };
  const k = Number(kText.trim());
  if (!kText.trim() || !Number.isInteger(k) || k < 1 || k > n) return { error: `The block size must be a whole number from 1 to ${n}.` };
  const a = parseNum(aText, 'A', n);
  if (a.error) return { error: a.error };
  const b = parseNum(bText, 'B', n);
  if (b.error) return { error: b.error };
  return { values: { n, k, a: a.v!, b: b.v! } };
}

const bit = (x: number, i: number) => Math.floor(x / 2 ** i) % 2;

export function solveFastAdd(input: FastAddInput): FastAddResult {
  const { n, k, a, b } = input;
  const carries = [0];
  for (let i = 0; i < n; i++) {
    const x = bit(a, i);
    const y = bit(b, i);
    carries.push((x & y) | ((x ^ y) & carries[i]!));
  }
  const total = a + b;
  const sum = total % 2 ** n;
  const carryOut = total >= 2 ** n ? 1 : 0;
  const ripple = rippleTimes(n);
  const skip = skipTimes(n, k);
  const select = selectTimes(n, k);
  const blocks: FastAddBlock[] = blocksOf(n, k).map(([lo, hi], index) => {
    let propagate = true;
    for (let i = lo; i <= hi; i++) if ((bit(a, i) ^ bit(b, i)) === 0) propagate = false;
    return { index: index + 1, lo, hi, propagate, carryIn: carries[lo]!, carryOut: carries[hi + 1]!, skipOutTime: skip.carry[hi + 1]!, selectOutTime: select.carry[hi + 1]! };
  });
  const sweep = Array.from({ length: n }, (_, i) => ({ k: i + 1, skip: skipTimes(n, i + 1).total, select: selectTimes(n, i + 1).total }));
  const best = (key: 'skip' | 'select') => sweep.reduce((m, x) => (x[key] < m.t ? { k: x.k, t: x[key] } : m), { k: 1, t: sweep[0]![key] });
  const bestSkip = best('skip');
  const bestSelect = best('select');
  const answer =
    `${n}-bit addition with ${k}-bit blocks, worst case: ripple carry ${ripple.total}Δ, carry-skip ${skip.total}Δ and carry-select ${select.total}Δ. ` +
    `The fastest block size is ${bestSkip.k} for carry-skip (${bestSkip.t}Δ) and ${bestSelect.k} for carry-select (${bestSelect.t}Δ).`;
  return { input, sum, carryOut, carries, blocks, ripple, skip, select, sweep, bestSkip, bestSelect, answer };
}
