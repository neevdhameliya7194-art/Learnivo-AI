/**
 * The Mann–Whitney U test (Wilcoxon rank-sum test) for two independent samples.
 *   Pool both samples and rank them from 1 (smallest); tied values share the mean of their ranks.
 *   R_A, R_B are the rank sums; U_A = R_A − nA(nA + 1)/2, U_B = nA·nB − U_A, and U = min(U_A, U_B).
 *   Normal approximation: mean nA·nB/2, variance nA·nB/12 · [(N + 1) − Σ(t³ − t)/(N(N − 1))] (tie correction),
 *   z = (|U_A − mean| − 0.5)/σ with a continuity correction, two-sided p = 2(1 − Φ(z)).
 *   With no ties and both samples of at most 12, the exact two-sided p is counted from the distribution of U.
 * Deterministic, no AI.
 */
import { phi } from './statlab';

export const MANN_LIMITS = { minN: 2, maxN: 30, exactMax: 12 } as const;

export interface MannInput {
  a: number[];
  b: number[];
  alpha: number;
}

export interface MannRanked {
  value: number;
  group: 'A' | 'B';
  rank: number;
}

export interface MannResult {
  input: MannInput;
  pooled: MannRanked[];
  nA: number;
  nB: number;
  rA: number;
  rB: number;
  uA: number;
  uB: number;
  u: number;
  mean: number;
  sd: number;
  z: number;
  pNormal: number;
  /** Exact two-sided p when there are no ties and both samples are small; otherwise null. */
  pExact: number | null;
  ties: number[];
  reject: boolean;
  answer: string;
}

export function fmtMann(v: number): string {
  const s = String(Number(v.toPrecision(4)));
  return s === '-0' ? '0' : s.replace('-', '−');
}

function parseSample(text: string, name: string): { xs?: number[]; error?: string } {
  const toks = text.split(/[\s,;]+/).filter(Boolean);
  const xs: number[] = [];
  for (const t of toks) {
    const v = /^[-−]?\d+(\.\d+)?$/.test(t) ? Number(t.replace('−', '-')) : NaN;
    if (!Number.isFinite(v)) return { error: `"${t}" in sample ${name} is not a number.` };
    xs.push(v);
  }
  if (xs.length < MANN_LIMITS.minN) return { error: `Sample ${name} needs at least ${MANN_LIMITS.minN} values.` };
  if (xs.length > MANN_LIMITS.maxN) return { error: `Sample ${name} can have at most ${MANN_LIMITS.maxN} values.` };
  return { xs };
}

export function parseMann(aText: string, bText: string, alphaText: string): { values?: MannInput; error?: string } {
  const a = parseSample(aText, 'A');
  if (a.error) return { error: a.error };
  const b = parseSample(bText, 'B');
  if (b.error) return { error: b.error };
  const t = alphaText.trim();
  const alpha = /^0?\.\d+$/.test(t) ? Number(t) : NaN;
  if (!(alpha > 0 && alpha < 0.5)) return { error: 'The significance level α is a decimal between 0 and 0.5, such as 0.05.' };
  const all = [...a.xs!, ...b.xs!];
  if (all.every((v) => v === all[0])) return { error: 'Every value is the same, so there is nothing to rank.' };
  return { values: { a: a.xs!, b: b.xs!, alpha } };
}

/** Number of arrangements of nA A's and nB B's for each U_A = 0 … nA·nB (no ties). */
export function mannCounts(nA: number, nB: number): number[] {
  // f[i][j] is the count array for i A's and j B's; U_A grows by j when an A is placed after j B's.
  let prev: number[][] = Array.from({ length: nB + 1 }, () => [1]);
  for (let i = 1; i <= nA; i++) {
    const cur: number[][] = [];
    for (let j = 0; j <= nB; j++) {
      const len = i * j + 1;
      const arr = new Array<number>(len).fill(0);
      // the largest value is an A (it beats all j B's) or a B
      const fromA = prev[j]!;
      for (let u = 0; u < fromA.length; u++) arr[u + j]! += fromA[u]!;
      if (j > 0) {
        const fromB = cur[j - 1]!;
        for (let u = 0; u < fromB.length; u++) arr[u]! += fromB[u]!;
      }
      cur.push(arr);
    }
    prev = cur;
  }
  return prev[nB]!;
}

export function solveMann(input: MannInput): MannResult {
  const f = fmtMann;
  const { a, b, alpha } = input;
  const nA = a.length;
  const nB = b.length;
  const N = nA + nB;
  const items = [...a.map((value) => ({ value, group: 'A' as const })), ...b.map((value) => ({ value, group: 'B' as const }))].sort((p, q) => p.value - q.value || (p.group < q.group ? -1 : p.group > q.group ? 1 : 0));
  const pooled: MannRanked[] = [];
  const ties: number[] = [];
  for (let i = 0; i < N; ) {
    let j = i;
    while (j + 1 < N && items[j + 1]!.value === items[i]!.value) j++;
    const rank = (i + 1 + (j + 1)) / 2;
    if (j > i) ties.push(j - i + 1);
    for (let k = i; k <= j; k++) pooled.push({ ...items[k]!, rank });
    i = j + 1;
  }
  const rA = pooled.filter((p) => p.group === 'A').reduce((s, p) => s + p.rank, 0);
  const rB = (N * (N + 1)) / 2 - rA;
  const uA = rA - (nA * (nA + 1)) / 2;
  const uB = nA * nB - uA;
  const u = Math.min(uA, uB);
  const mean = (nA * nB) / 2;
  const tieSum = ties.reduce((s, t) => s + t ** 3 - t, 0);
  const sd = Math.sqrt(((nA * nB) / 12) * (N + 1 - tieSum / (N * (N - 1))));
  const z = Math.max(0, Math.abs(uA - mean) - 0.5) / sd;
  const pNormal = Math.min(1, 2 * (1 - phi(z)));
  let pExact: number | null = null;
  if (!ties.length && nA <= MANN_LIMITS.exactMax && nB <= MANN_LIMITS.exactMax) {
    const counts = mannCounts(nA, nB);
    const total = counts.reduce((s, c) => s + c, 0);
    const tail = counts.slice(0, Math.floor(u) + 1).reduce((s, c) => s + c, 0);
    pExact = Math.min(1, (2 * tail) / total);
  }
  const p = pExact ?? pNormal;
  const reject = p < alpha;
  const higher = uA > uB ? 'A' : 'B';
  const answer =
    `U = ${f(u)} (U_A = ${f(uA)}, U_B = ${f(uB)}), z = ${f(z)}, ` +
    (pExact !== null ? `exact p = ${f(pExact)}` : `p ≈ ${f(pNormal)} (normal approximation${ties.length ? ' with tie correction' : ''})`) +
    (reject ? ` < α = ${f(alpha)}: reject H0; sample ${higher} tends to be larger.` : ` ≥ α = ${f(alpha)}: no significant difference between the samples.`);
  return { input, pooled, nA, nB, rA, rB, uA, uB, u, mean, sd, z, pNormal, pExact, ties, reject, answer };
}
