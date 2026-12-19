/**
 * The Wilcoxon signed-rank test for paired samples (or one sample against a claimed median).
 *   d = A − B for each pair; pairs with d = 0 are dropped, leaving n differences.
 *   Rank |d| from 1 (smallest); tied |d| share the mean of their ranks.
 *   W+ is the sum of ranks of positive differences, W− of negative ones; W+ + W− = n(n + 1)/2, T = min(W+, W−).
 *   Normal approximation: mean n(n + 1)/4, variance n(n + 1)(2n + 1)/24 − Σ(t³ − t)/48 (tie correction),
 *   z = (|W+ − mean| − 0.5)/σ with a continuity correction, two-sided p = 2(1 − Φ(z)).
 *   With no tied |d| and n ≤ 20, the exact two-sided p is counted from the 2ⁿ equally likely sign patterns.
 * Deterministic, no AI.
 */
import { phi } from './statlab';

export const WILCOXON_LIMITS = { minN: 2, maxN: 30, exactMax: 20 } as const;

export interface WilcoxonInput {
  a: number[];
  /** Same length as a, or one value used for every pair (a claimed median). */
  b: number[];
  alpha: number;
}

export interface WilcoxonPair {
  index: number;
  a: number;
  b: number;
  d: number;
  /** Rank of |d| among the nonzero differences; null when d = 0 (dropped). */
  rank: number | null;
}

export interface WilcoxonResult {
  input: WilcoxonInput;
  pairs: WilcoxonPair[];
  /** Nonzero differences sorted by |d|. */
  ranked: WilcoxonPair[];
  zeros: number;
  n: number;
  wPlus: number;
  wMinus: number;
  t: number;
  mean: number;
  sd: number;
  z: number;
  pNormal: number;
  /** Exact two-sided p when there are no tied |d| and n is small; otherwise null. */
  pExact: number | null;
  ties: number[];
  oneSample: boolean;
  reject: boolean;
  answer: string;
}

export function fmtWilcoxon(v: number): string {
  const s = String(Number(v.toPrecision(4)));
  return s === '-0' ? '0' : s.replace('-', '−');
}

function parseList(text: string, name: string): { xs?: number[]; error?: string } {
  const toks = text.split(/[\s,;]+/).filter(Boolean);
  const xs: number[] = [];
  for (const t of toks) {
    const v = /^[-−]?\d+(\.\d+)?$/.test(t) ? Number(t.replace('−', '-')) : NaN;
    if (!Number.isFinite(v)) return { error: `"${t}" in ${name} is not a number.` };
    xs.push(v);
  }
  return { xs };
}

export function parseWilcoxon(aText: string, bText: string, alphaText: string): { values?: WilcoxonInput; error?: string } {
  const a = parseList(aText, 'sample A');
  if (a.error) return { error: a.error };
  const b = parseList(bText, 'sample B');
  if (b.error) return { error: b.error };
  const n = a.xs!.length;
  if (n < WILCOXON_LIMITS.minN) return { error: `Sample A needs at least ${WILCOXON_LIMITS.minN} values.` };
  if (n > WILCOXON_LIMITS.maxN) return { error: `Sample A can have at most ${WILCOXON_LIMITS.maxN} values.` };
  if (b.xs!.length === 0) return { error: 'Sample B is empty: give one value per pair, or a single claimed median.' };
  if (b.xs!.length !== 1 && b.xs!.length !== n) return { error: `Sample B has ${b.xs!.length} values but sample A has ${n}: pairs need one B value each, or give a single claimed median.` };
  const t = alphaText.trim();
  const alpha = /^0?\.\d+$/.test(t) ? Number(t) : NaN;
  if (!(alpha > 0 && alpha < 0.5)) return { error: 'The significance level α is a decimal between 0 and 0.5, such as 0.05.' };
  const bs = b.xs!.length === 1 ? a.xs!.map(() => b.xs![0]!) : b.xs!;
  if (a.xs!.every((v, i) => v === bs[i])) return { error: 'Every difference is zero, so there is nothing to rank.' };
  return { values: { a: a.xs!, b: b.xs!, alpha } };
}

/** Number of sign patterns of ranks 1 … n giving each W+ = 0 … n(n + 1)/2 (no ties). */
export function wilcoxonCounts(n: number): number[] {
  let counts = [1];
  for (let k = 1; k <= n; k++) {
    const next = new Array<number>(counts.length + k).fill(0);
    for (let w = 0; w < counts.length; w++) {
      next[w]! += counts[w]!;
      next[w + k]! += counts[w]!;
    }
    counts = next;
  }
  return counts;
}

/** Differences are rounded to 10 decimals so 1.2 − 1.1 and 0.1 count as equal. */
const clean = (v: number) => Number(v.toFixed(10));

export function solveWilcoxon(input: WilcoxonInput): WilcoxonResult {
  const f = fmtWilcoxon;
  const { a, alpha } = input;
  const oneSample = input.b.length === 1 && a.length > 1;
  const b = oneSample ? a.map(() => input.b[0]!) : input.b;
  const pairs: WilcoxonPair[] = a.map((x, i) => ({ index: i + 1, a: x, b: b[i]!, d: clean(x - b[i]!), rank: null }));
  const nonzero = pairs.filter((p) => p.d !== 0).sort((p, q) => Math.abs(p.d) - Math.abs(q.d) || p.index - q.index);
  const n = nonzero.length;
  const ties: number[] = [];
  for (let i = 0; i < n; ) {
    let j = i;
    while (j + 1 < n && Math.abs(nonzero[j + 1]!.d) === Math.abs(nonzero[i]!.d)) j++;
    const rank = (i + 1 + (j + 1)) / 2;
    if (j > i) ties.push(j - i + 1);
    for (let k = i; k <= j; k++) nonzero[k]!.rank = rank;
    i = j + 1;
  }
  const wPlus = nonzero.filter((p) => p.d > 0).reduce((s, p) => s + p.rank!, 0);
  const wMinus = (n * (n + 1)) / 2 - wPlus;
  const t = Math.min(wPlus, wMinus);
  const mean = (n * (n + 1)) / 4;
  const tieSum = ties.reduce((s, k) => s + k ** 3 - k, 0);
  const sd = Math.sqrt((n * (n + 1) * (2 * n + 1)) / 24 - tieSum / 48);
  const z = sd > 0 ? Math.max(0, Math.abs(wPlus - mean) - 0.5) / sd : 0;
  const pNormal = Math.min(1, 2 * (1 - phi(z)));
  let pExact: number | null = null;
  if (!ties.length && n <= WILCOXON_LIMITS.exactMax) {
    const counts = wilcoxonCounts(n);
    const tail = counts.slice(0, Math.floor(t) + 1).reduce((s, c) => s + c, 0);
    pExact = Math.min(1, (2 * tail) / 2 ** n);
  }
  const p = pExact ?? pNormal;
  const reject = p < alpha;
  const larger = wPlus > wMinus ? (oneSample ? `the median is above ${f(input.b[0]!)}` : 'A tends to be larger than B') : oneSample ? `the median is below ${f(input.b[0]!)}` : 'B tends to be larger than A';
  const answer =
    `T = ${f(t)} (W+ = ${f(wPlus)}, W− = ${f(wMinus)}, n = ${n}), z = ${f(z)}, ` +
    (pExact !== null ? `exact p = ${f(pExact)}` : `p ≈ ${f(pNormal)} (normal approximation${ties.length ? ' with tie correction' : ''})`) +
    (reject ? ` < α = ${f(alpha)}: reject H0; ${larger}.` : ` ≥ α = ${f(alpha)}: no significant ${oneSample ? 'shift from the claimed median' : 'difference between the pairs'}.`);
  return { input, pairs, ranked: nonzero, zeros: pairs.length - n, n, wPlus, wMinus, t, mean, sd, z, pNormal, pExact, ties, oneSample, reject, answer };
}
