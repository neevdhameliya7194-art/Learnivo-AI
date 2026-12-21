/**
 * The one-sample Kolmogorov–Smirnov goodness-of-fit test against a fully stated distribution
 * (normal, uniform or exponential, with the parameters typed, not estimated from the data).
 * Sort the data; with Fn the empirical CDF and F the model CDF,
 *   D+ = max(i/n − F(x_i)),  D− = max(F(x_i) − (i − 1)/n),  D = max(D+, D−).
 * The p-value uses Stephens' approximation λ = (√n + 0.12 + 0.11/√n)·D and the Kolmogorov
 * series Q(λ) = 2 Σ (−1)^(k−1) e^(−2k²λ²); the critical value is c(α)/(√n + 0.12 + 0.11/√n).
 * Deterministic, no AI.
 */
import { phi } from './statlab';

export const KS_LIMITS = { minN: 5, maxN: 30 } as const;

export type KsDist = 'normal' | 'uniform' | 'exponential';
export const KS_DISTS: { id: KsDist; name: string; p1: string; p2: string | null }[] = [
  { id: 'normal', name: 'Normal', p1: 'Mean μ', p2: 'Standard deviation σ' },
  { id: 'uniform', name: 'Uniform', p1: 'Lowest a', p2: 'Highest b' },
  { id: 'exponential', name: 'Exponential', p1: 'Rate λ', p2: null },
];
export const KS_ALPHAS = [0.1, 0.05, 0.01] as const;
export type KsAlpha = (typeof KS_ALPHAS)[number];
/** c(α) for the asymptotic Kolmogorov distribution. */
export const KS_C: Record<KsAlpha, number> = { 0.1: 1.224, 0.05: 1.358, 0.01: 1.628 };

export interface KsInput {
  data: number[];
  dist: KsDist;
  p1: number;
  p2: number;
  alpha: KsAlpha;
}

export interface KsRow {
  i: number;
  x: number;
  f: number;
  /** i/n − F(x_i) */
  plus: number;
  /** F(x_i) − (i − 1)/n */
  minus: number;
}

export interface KsResult {
  input: KsInput;
  rows: KsRow[];
  dPlus: number;
  dMinus: number;
  d: number;
  /** Index into rows where D is reached, and whether the gap is above (plus) or below (minus) the curve. */
  at: number;
  side: 'plus' | 'minus';
  critical: number;
  p: number;
  reject: boolean;
  model: string;
  answer: string;
}

export function showKs(v: number): string {
  if (!Number.isFinite(v)) return '—';
  if (Math.abs(v) < 1e-12) return '0';
  const t = Number(v.toPrecision(4));
  const s = Math.abs(t) < 1e-4 ? t.toExponential(3).replace(/\.?0+e/, 'e') : String(t);
  return s.replace(/-/g, '−');
}

export function modelKs(dist: KsDist, p1: number, p2: number): string {
  if (dist === 'normal') return `N(${showKs(p1)}, ${showKs(p2)}²)`;
  if (dist === 'uniform') return `U(${showKs(p1)}, ${showKs(p2)})`;
  return `Exp(λ = ${showKs(p1)})`;
}

export function cdfKs(dist: KsDist, p1: number, p2: number, x: number): number {
  if (dist === 'normal') return phi((x - p1) / p2);
  if (dist === 'uniform') return x <= p1 ? 0 : x >= p2 ? 1 : (x - p1) / (p2 - p1);
  return x <= 0 ? 0 : 1 - Math.exp(-p1 * x);
}

/** Q(λ) = P(K > λ) for the Kolmogorov distribution. */
export function kolmogorovQ(lambda: number): number {
  if (lambda < 0.2) return 1;
  let sum = 0;
  for (let k = 1; k <= 100; k++) {
    const term = (k % 2 ? 1 : -1) * Math.exp(-2 * k * k * lambda * lambda);
    sum += term;
    if (Math.abs(term) < 1e-12) break;
  }
  return Math.min(1, Math.max(0, 2 * sum));
}

const num = (t: string) => Number(t.trim().replace(/−/g, '-'));

export function parseKs(dataText: string, dist: KsDist, p1Text: string, p2Text: string, alpha: KsAlpha): { values?: KsInput; error?: string } {
  const parts = dataText
    .replace(/−/g, '-')
    .split(/[\s,;]+/)
    .filter(Boolean);
  const data: number[] = [];
  for (const p of parts) {
    const v = Number(p);
    if (!Number.isFinite(v)) return { error: `"${p}" is not a number.` };
    data.push(v);
  }
  if (data.length < KS_LIMITS.minN) return { error: `Type at least ${KS_LIMITS.minN} data values.` };
  if (data.length > KS_LIMITS.maxN) return { error: `Use at most ${KS_LIMITS.maxN} data values.` };
  const p1 = num(p1Text);
  if (!p1Text.trim() || !Number.isFinite(p1)) return { error: `Type a number for ${KS_DISTS.find((d) => d.id === dist)!.p1.toLowerCase()}.` };
  let p2 = 0;
  if (dist !== 'exponential') {
    p2 = num(p2Text);
    if (!p2Text.trim() || !Number.isFinite(p2)) return { error: `Type a number for ${KS_DISTS.find((d) => d.id === dist)!.p2!.toLowerCase()}.` };
  }
  if (dist === 'normal' && p2 <= 0) return { error: 'The standard deviation σ must be more than 0.' };
  if (dist === 'uniform' && p2 <= p1) return { error: 'The highest value b must be more than the lowest a.' };
  if (dist === 'exponential') {
    if (p1 <= 0) return { error: 'The rate λ must be more than 0.' };
    if (data.some((v) => v < 0)) return { error: 'Exponential data cannot be negative.' };
  }
  return { values: { data, dist, p1, p2, alpha } };
}

export function solveKs(input: KsInput): KsResult {
  const { dist, p1, p2, alpha } = input;
  const xs = [...input.data].sort((a, b) => a - b);
  const n = xs.length;
  const rows: KsRow[] = xs.map((x, k) => {
    const f = cdfKs(dist, p1, p2, x);
    return { i: k + 1, x, f, plus: (k + 1) / n - f, minus: f - k / n };
  });
  let dPlus = -Infinity;
  let dMinus = -Infinity;
  let atPlus = 0;
  let atMinus = 0;
  rows.forEach((r, k) => {
    if (r.plus > dPlus + 1e-12) {
      dPlus = r.plus;
      atPlus = k;
    }
    if (r.minus > dMinus + 1e-12) {
      dMinus = r.minus;
      atMinus = k;
    }
  });
  dPlus = Math.max(0, dPlus);
  dMinus = Math.max(0, dMinus);
  const side: 'plus' | 'minus' = dPlus >= dMinus ? 'plus' : 'minus';
  const d = Math.max(dPlus, dMinus);
  const at = side === 'plus' ? atPlus : atMinus;
  const en = Math.sqrt(n) + 0.12 + 0.11 / Math.sqrt(n);
  const critical = KS_C[alpha] / en;
  const p = kolmogorovQ(en * d);
  const reject = d > critical;
  const model = modelKs(dist, p1, p2);
  const answer = `D = ${showKs(d)} at x = ${showKs(rows[at]!.x)} (n = ${n}). ${reject ? `It is above the critical value ${showKs(critical)} at α = ${alpha}, so reject: the data do not fit ${model}` : `It is below the critical value ${showKs(critical)} at α = ${alpha}, so do not reject: the data are consistent with ${model}`} (p ≈ ${showKs(p)}).`;
  return { input, rows, dPlus, dMinus, d, at, side, critical, p, reject, model, answer };
}
