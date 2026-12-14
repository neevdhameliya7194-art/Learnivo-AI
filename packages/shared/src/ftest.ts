/**
 * The F-test for two population variances (normal populations, independent samples), from raw
 * data or from n and s of each sample. Sample variances use n − 1. Two-tailed (larger variance on
 * top) or one-tailed (H1: σ1² > σ2²), the critical value, p-value, decision and the confidence
 * interval for σ1² ÷ σ2². Uses the F distribution of the ANOVA lab. Deterministic, no AI.
 */
import { fQuantileUpper, fUpper } from './anova';
import { logGammaT } from './ttest';

export type FTestMode = 'data' | 'summary';
export type FTestTail = 'two' | 'greater';
export const FTEST_ALPHAS = [0.1, 0.05, 0.01] as const;
export type FTestAlpha = (typeof FTEST_ALPHAS)[number];

export interface FTestInput {
  /** Size and sample variance (n − 1 divisor) of each sample. */
  n1: number;
  v1: number;
  n2: number;
  v2: number;
  /** Raw data, when typed. */
  data1: number[] | null;
  data2: number[] | null;
  tail: FTestTail;
  alpha: FTestAlpha;
}

export interface FTestResult {
  input: FTestInput;
  f: number;
  /** Degrees of freedom of the numerator and denominator as used. */
  d1: number;
  d2: number;
  /** True when sample 2 is on top (two-tailed with the larger variance in sample 2). */
  swapped: boolean;
  crit: number;
  p: number;
  reject: boolean;
  /** Confidence interval for σ1² ÷ σ2². */
  ciLow: number;
  ciHigh: number;
  lines: { id: 'h' | 'data' | 'f' | 'crit' | 'p' | 'decision' | 'ci'; text: string }[];
  answer: string;
}

export const FTEST_LIMITS = { maxN: 1e6, maxValues: 60 } as const;

const s4 = (x: number) => (!Number.isFinite(x) ? '—' : Math.abs(x) < 1e-12 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
export const showFTest = s4;
const showP = (p: number) => (p < 0.0001 ? 'is less than 0.0001' : `= ${(Math.round(p * 10000) / 10000).toFixed(4)}`);

function num(t: string): number {
  const x = t.trim().replace(/−/g, '-');
  return x === '' ? NaN : Number(x);
}

/** Density of the F distribution with d1 and d2 degrees of freedom. */
export function fPdf(x: number, d1: number, d2: number): number {
  if (x <= 0) return 0;
  const logC = logGammaT((d1 + d2) / 2) - logGammaT(d1 / 2) - logGammaT(d2 / 2) + (d1 / 2) * Math.log(d1 / d2);
  return Math.exp(logC + (d1 / 2 - 1) * Math.log(x) - ((d1 + d2) / 2) * Math.log(1 + (d1 * x) / d2));
}

function sampleVariance(xs: number[]): { mean: number; v: number } {
  const mean = xs.reduce((s, x) => s + x, 0) / xs.length;
  const v = xs.reduce((s, x) => s + (x - mean) ** 2, 0) / (xs.length - 1);
  return { mean, v };
}

function parseList(text: string, which: string): { xs?: number[]; error?: string } {
  const parts = text.split(/[\s,;]+/).filter(Boolean);
  if (parts.length < 2) return { error: `Sample ${which} needs at least 2 values.` };
  if (parts.length > FTEST_LIMITS.maxValues) return { error: `Use at most ${FTEST_LIMITS.maxValues} values in sample ${which}.` };
  const xs: number[] = [];
  for (const p of parts) {
    const x = num(p);
    if (!Number.isFinite(x)) return { error: `"${p}" in sample ${which} is not a number.` };
    xs.push(x);
  }
  return { xs };
}

export function parseFTest(mode: FTestMode, f: { data1: string; data2: string; n1: string; s1: string; n2: string; s2: string }, tail: FTestTail, alpha: FTestAlpha): { values?: FTestInput; error?: string } {
  if (mode === 'data') {
    const a = parseList(f.data1, '1');
    if (!a.xs) return { error: a.error };
    const b = parseList(f.data2, '2');
    if (!b.xs) return { error: b.error };
    const va = sampleVariance(a.xs).v;
    const vb = sampleVariance(b.xs).v;
    if (va === 0 || vb === 0) return { error: 'A sample whose values are all the same has no spread, so the F ratio cannot be formed.' };
    return { values: { n1: a.xs.length, v1: va, n2: b.xs.length, v2: vb, data1: a.xs, data2: b.xs, tail, alpha } };
  }
  const n1 = num(f.n1);
  if (!Number.isInteger(n1) || n1 < 2 || n1 > FTEST_LIMITS.maxN) return { error: 'n1 must be a whole number, at least 2.' };
  const s1 = num(f.s1);
  if (!Number.isFinite(s1) || s1 <= 0) return { error: 'The standard deviation s1 must be above 0.' };
  const n2 = num(f.n2);
  if (!Number.isInteger(n2) || n2 < 2 || n2 > FTEST_LIMITS.maxN) return { error: 'n2 must be a whole number, at least 2.' };
  const s2 = num(f.s2);
  if (!Number.isFinite(s2) || s2 <= 0) return { error: 'The standard deviation s2 must be above 0.' };
  return { values: { n1, v1: s1 * s1, n2, v2: s2 * s2, data1: null, data2: null, tail, alpha } };
}

export function solveFTest(input: FTestInput): FTestResult {
  const { n1, v1, n2, v2, data1, data2, tail, alpha } = input;
  const swapped = tail === 'two' && v2 > v1;
  const top = swapped ? v2 : v1;
  const bottom = swapped ? v1 : v2;
  const d1 = (swapped ? n2 : n1) - 1;
  const d2 = (swapped ? n1 : n2) - 1;
  const f = top / bottom;
  const crit = fQuantileUpper(tail === 'two' ? alpha / 2 : alpha, d1, d2);
  const p = tail === 'two' ? Math.min(1, 2 * fUpper(f, d1, d2)) : fUpper(f, d1, d2);
  const reject = p < alpha;
  // Interval for σ1²/σ2² always uses sample 1 on top.
  const ratio = v1 / v2;
  const ciLow = ratio / fQuantileUpper(alpha / 2, n1 - 1, n2 - 1);
  const ciHigh = ratio * fQuantileUpper(alpha / 2, n2 - 1, n1 - 1);
  const conf = `${s4((1 - alpha) * 100)}%`;
  const desc = (k: 1 | 2) => {
    const xs = k === 1 ? data1 : data2;
    const n = k === 1 ? n1 : n2;
    const v = k === 1 ? v1 : v2;
    if (xs) return `Sample ${k}: n = ${n}, mean = ${s4(sampleVariance(xs).mean)}, s² = Σ(x − x̄)² ÷ (n − 1) = ${s4(v)}`;
    return `Sample ${k}: n = ${n}, s = ${s4(Math.sqrt(v))}, so s² = ${s4(v)}`;
  };
  const lines: FTestResult['lines'] = [
    { id: 'h', text: tail === 'two' ? 'H0: σ1² = σ2²; H1: σ1² ≠ σ2² (two-tailed)' : 'H0: σ1² = σ2²; H1: σ1² > σ2² (one-tailed)' },
    { id: 'data', text: `${desc(1)}. ${desc(2)}` },
    { id: 'f', text: `F = ${swapped ? 's2² ÷ s1²' : 's1² ÷ s2²'} = ${s4(top)} ÷ ${s4(bottom)} = ${s4(f)}${tail === 'two' ? ' (larger variance on top)' : ''}, with (${d1}, ${d2}) degrees of freedom` },
    { id: 'crit', text: `Critical value F(${tail === 'two' ? `α/2 = ${s4(alpha / 2)}` : `α = ${s4(alpha)}`}; ${d1}, ${d2}) = ${s4(crit)}` },
    { id: 'p', text: `p-value = ${tail === 'two' ? '2 × ' : ''}P(F > ${s4(f)}) ${showP(p)}` },
    { id: 'decision', text: reject ? `F = ${s4(f)} > ${s4(crit)}, so reject H0 at α = ${s4(alpha)}: the variances differ significantly.` : `F = ${s4(f)} ≤ ${s4(crit)}, so do not reject H0 at α = ${s4(alpha)}: no significant difference between the variances.` },
    { id: 'ci', text: `${conf} confidence interval for σ1² ÷ σ2²: ${s4(ciLow)} to ${s4(ciHigh)}${ciLow <= 1 && ciHigh >= 1 ? ' (contains 1)' : ' (does not contain 1)'}` },
  ];
  const pText = p < 0.0001 ? 'p < 0.0001' : `p = ${(Math.round(p * 10000) / 10000).toFixed(4)}`;
  const answer = `F = ${s4(f)} with (${d1}, ${d2}) df, ${pText}: ${reject ? `reject H0 at α = ${s4(alpha)}, the variances differ.` : `do not reject H0 at α = ${s4(alpha)}.`}`;
  return { input, f, d1, d2, swapped, crit, p, reject, ciLow, ciHigh, lines, answer };
}
