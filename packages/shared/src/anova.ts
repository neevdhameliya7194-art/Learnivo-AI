/**
 * One-way analysis of variance (ANOVA): do two or more groups share the same mean?
 * Group means, the grand mean, sums of squares between and within groups, the ANOVA table,
 * F, its critical value, the p-value and the decision. The F distribution comes from the
 * regularised incomplete beta function, so any degrees of freedom work. Deterministic, no AI.
 */
import { incompleteBetaT } from './ttest';

export const ANOVA_ALPHAS = [0.1, 0.05, 0.01] as const;
export type AnovaAlpha = (typeof ANOVA_ALPHAS)[number];
export const ANOVA_LIMITS = { maxGroups: 6, maxPerGroup: 40, maxValue: 1e6 } as const;

export interface AnovaInput {
  /** Group names, one for each group. */
  names: string[];
  groups: number[][];
  alpha: AnovaAlpha;
}

export interface AnovaResult {
  input: AnovaInput;
  k: number;
  /** Total number of values. */
  total: number;
  sizes: number[];
  sums: number[];
  means: number[];
  grand: number;
  ssb: number;
  ssw: number;
  sst: number;
  dfb: number;
  dfw: number;
  msb: number;
  msw: number;
  f: number;
  critical: number;
  p: number;
  reject: boolean;
  answer: string;
  lines: { id: 'h' | 'means' | 'grand' | 'ssb' | 'ssw' | 'sst' | 'ms' | 'f' | 'crit' | 'p' | 'decision'; text: string }[];
}

/** Four significant figures, without trailing zeros, with a true minus sign. */
export const showAnova = (x: number): string => {
  if (!Number.isFinite(x)) return '—';
  if (Math.abs(x) < 1e-12) return '0';
  return String(Number(x.toPrecision(4))).replace('-', '−');
};
const showP = (p: number) => (p < 0.0001 ? 'is less than 0.0001' : `= ${(Math.round(p * 10000) / 10000).toFixed(4)}`);

/** P(F > f) for the F distribution with d1 and d2 degrees of freedom. */
export function fUpper(f: number, d1: number, d2: number): number {
  if (f <= 0) return 1;
  return incompleteBetaT(d2 / (d2 + d1 * f), d2 / 2, d1 / 2);
}

/** The value with P(F > f) = upper, by bisection. */
export function fQuantileUpper(upper: number, d1: number, d2: number): number {
  let lo = 0;
  let hi = 1;
  while (fUpper(hi, d1, d2) > upper) hi *= 2;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    if (fUpper(mid, d1, d2) > upper) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

const DEFAULT_NAMES = ['A', 'B', 'C', 'D', 'E', 'F'];

/** One text per group; empty texts are left out. */
export function parseAnova(texts: string[], alpha: AnovaAlpha): { values?: AnovaInput; error?: string } {
  const names: string[] = [];
  const groups: number[][] = [];
  if (texts.length > ANOVA_LIMITS.maxGroups) return { error: `Use ${ANOVA_LIMITS.maxGroups} groups or fewer.` };
  for (let g = 0; g < texts.length; g++) {
    const name = DEFAULT_NAMES[g]!;
    const parts = texts[g]!.split(/[\s,;]+/).filter(Boolean);
    if (parts.length === 0) continue;
    if (parts.length > ANOVA_LIMITS.maxPerGroup) return { error: `Group ${name}: use ${ANOVA_LIMITS.maxPerGroup} values or fewer.` };
    const values: number[] = [];
    for (const p of parts) {
      const t = p.replace(/−/g, '-');
      if (!/^-?(\d+\.?\d*|\.\d+)$/.test(t)) return { error: `Group ${name}: "${p}" is not a number.` };
      const v = Number(t);
      if (Math.abs(v) > ANOVA_LIMITS.maxValue) return { error: `Group ${name}: ${p} is too large. Use values between −1,000,000 and 1,000,000.` };
      values.push(v);
    }
    names.push(name);
    groups.push(values);
  }
  if (groups.length < 2) return { error: 'Type the values of at least 2 groups, separated by spaces.' };
  const total = groups.reduce((a, g) => a + g.length, 0);
  if (total <= groups.length) return { error: 'Some group needs at least 2 values: with one value per group there is no variation within groups to compare with.' };
  const ssw = groups.reduce((acc, g) => {
    const m = g.reduce((a, b) => a + b, 0) / g.length;
    return acc + g.reduce((a, x) => a + (x - m) ** 2, 0);
  }, 0);
  if (ssw < 1e-12) return { error: 'Every value inside each group is the same, so there is no variation within groups and F cannot be worked out.' };
  return { values: { names, groups, alpha } };
}

export function solveAnova(input: AnovaInput): AnovaResult {
  const { names, groups, alpha } = input;
  const n = showAnova;
  const k = groups.length;
  const sizes = groups.map((g) => g.length);
  const sums = groups.map((g) => g.reduce((a, b) => a + b, 0));
  const means = sums.map((s, i) => s / sizes[i]!);
  const total = sizes.reduce((a, b) => a + b, 0);
  const grand = sums.reduce((a, b) => a + b, 0) / total;
  const ssb = means.reduce((acc, m, i) => acc + sizes[i]! * (m - grand) ** 2, 0);
  const sswParts = groups.map((g, i) => g.reduce((a, x) => a + (x - means[i]!) ** 2, 0));
  const ssw = sswParts.reduce((a, b) => a + b, 0);
  const sst = groups.flat().reduce((a, x) => a + (x - grand) ** 2, 0);
  const dfb = k - 1;
  const dfw = total - k;
  const msb = ssb / dfb;
  const msw = ssw / dfw;
  const f = msb / msw;
  const critical = fQuantileUpper(alpha, dfb, dfw);
  const p = fUpper(f, dfb, dfw);
  const reject = f > critical;
  const pct = `${alpha * 100}%`;
  const lines: AnovaResult['lines'] = [
    { id: 'h', text: `H₀: all ${k} group means are equal (${names.map((x) => `μ${x}`).join(' = ')}). H₁: at least one mean is different.` },
    { id: 'means', text: `Group means: ${names.map((x, i) => `${x} = ${n(sums[i]!)}/${sizes[i]} = ${n(means[i]!)}`).join(', ')}` },
    { id: 'grand', text: `Grand mean of all ${total} values: ${n(sums.reduce((a, b) => a + b, 0))}/${total} = ${n(grand)}` },
    { id: 'ssb', text: `Between groups: SSB = Σ nᵢ(x̄ᵢ − x̄)² = ${means.map((m, i) => `${sizes[i]}(${n(m)} − ${n(grand)})²`).join(' + ')} = ${n(ssb)}` },
    { id: 'ssw', text: `Within groups: SSW = Σ (x − x̄ᵢ)² in each group = ${sswParts.map(n).join(' + ')} = ${n(ssw)}` },
    { id: 'sst', text: `Total: SST = Σ (x − x̄)² = ${n(sst)}, which equals SSB + SSW = ${n(ssb + ssw)}` },
    { id: 'ms', text: `Mean squares: MSB = SSB/(k − 1) = ${n(ssb)}/${dfb} = ${n(msb)}; MSW = SSW/(N − k) = ${n(ssw)}/${dfw} = ${n(msw)}` },
    { id: 'f', text: `F = MSB/MSW = ${n(msb)}/${n(msw)} = ${n(f)} with (${dfb}, ${dfw}) degrees of freedom` },
    { id: 'crit', text: `Critical value at ${pct}: F(${dfb}, ${dfw}) = ${n(critical)}. Reject H₀ when F is larger.` },
    { id: 'p', text: `p-value: P(F > ${n(f)}) ${showP(p)}` },
    {
      id: 'decision',
      text: reject
        ? `F = ${n(f)} is more than ${n(critical)}, so H₀ is rejected: at the ${pct} level at least one group mean differs. ANOVA does not say which one.`
        : `F = ${n(f)} is not more than ${n(critical)}, so H₀ is not rejected: at the ${pct} level the differences between the group means could be chance.`,
    },
  ];
  return { input, k, total, sizes, sums, means, grand, ssb, ssw, sst, dfb, dfw, msb, msw, f, critical, p, reject, answer: `F = ${n(f)}: ${reject ? 'reject H₀' : 'do not reject H₀'} at ${pct}`, lines };
}
