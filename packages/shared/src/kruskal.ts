/**
 * Kruskal–Wallis H test: a rank-based test of whether k independent groups come from the same
 * distribution (the non-parametric partner of one-way ANOVA). All values are ranked together with
 * average ranks for ties, H is worked out from the rank sums, corrected for ties, and compared with
 * chi-square on k − 1 degrees of freedom. Deterministic, no AI.
 */
import { chiCritical, chiTail, type ChiAlpha } from './chisq';

export const KRUSKAL_ALPHAS = [0.1, 0.05, 0.01] as const;
export type KruskalAlpha = (typeof KRUSKAL_ALPHAS)[number];
export const KRUSKAL_LIMITS = { maxGroups: 6, maxPerGroup: 25, maxValue: 1e6 } as const;

export interface KruskalInput {
  names: string[];
  groups: number[][];
  alpha: KruskalAlpha;
}

export interface KruskalGroup {
  name: string;
  values: number[];
  ranks: number[];
  n: number;
  /** Rank sum R and mean rank R/n. */
  rankSum: number;
  meanRank: number;
}

export interface KruskalResult {
  input: KruskalInput;
  groups: KruskalGroup[];
  /** Total number of values. */
  total: number;
  /** H before and after the tie correction, and the correction factor C. */
  hRaw: number;
  correction: number;
  h: number;
  df: number;
  critical: number;
  p: number;
  reject: boolean;
  /** Sizes of each run of tied values (2 or more). */
  ties: number[];
  /** True when some group has fewer than 5 values, so the chi-square approximation is rough. */
  small: boolean;
  lines: string[];
  answer: string;
}

export const showKruskal = (x: number): string => {
  if (Math.abs(x) < 5e-10) return '0';
  return String(Number(x.toPrecision(4))).replace('-', '−');
};

const showP = (p: number) => (p < 0.0001 ? 'p < 0.0001' : `p = ${(Math.round(p * 10000) / 10000).toFixed(4)}`);

const NAMES = ['A', 'B', 'C', 'D', 'E', 'F'];

/** One text per group; empty texts are left out. */
export function parseKruskal(texts: string[], alpha: KruskalAlpha): { values?: KruskalInput; error?: string } {
  if (texts.length > KRUSKAL_LIMITS.maxGroups) return { error: `Use ${KRUSKAL_LIMITS.maxGroups} groups or fewer.` };
  const names: string[] = [];
  const groups: number[][] = [];
  for (let g = 0; g < texts.length; g++) {
    const name = NAMES[g]!;
    const parts = texts[g]!.split(/[\s,;]+/).filter(Boolean);
    if (parts.length === 0) continue;
    if (parts.length > KRUSKAL_LIMITS.maxPerGroup) return { error: `Group ${name}: use ${KRUSKAL_LIMITS.maxPerGroup} values or fewer.` };
    const values: number[] = [];
    for (const p of parts) {
      const t = p.replace(/−/g, '-');
      if (!/^-?(\d+\.?\d*|\.\d+)$/.test(t)) return { error: `Group ${name}: "${p}" is not a number.` };
      const v = Number(t);
      if (Math.abs(v) > KRUSKAL_LIMITS.maxValue) return { error: `Group ${name}: ${p} is too large. Use values between −1,000,000 and 1,000,000.` };
      values.push(v);
    }
    names.push(name);
    groups.push(values);
  }
  if (groups.length < 2) return { error: 'Type the values of at least 2 groups, separated by spaces.' };
  const all = groups.flat();
  if (all.length < 4) return { error: 'Use at least 4 values in all, or there is too little to rank.' };
  if (all.every((v) => v === all[0])) return { error: 'Every value is the same, so the ranks are all tied and H cannot be worked out.' };
  return { values: { names, groups, alpha } };
}

/** Average ranks (1 = smallest) of every value, and the sizes of tied runs. */
export function averageRanks(values: number[]): { ranks: number[]; ties: number[] } {
  const order = values.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v);
  const ranks = new Array<number>(values.length);
  const ties: number[] = [];
  for (let s = 0; s < order.length; ) {
    let e = s;
    while (e + 1 < order.length && order[e + 1]!.v === order[s]!.v) e++;
    const avg = (s + e + 2) / 2;
    for (let j = s; j <= e; j++) ranks[order[j]!.i] = avg;
    if (e > s) ties.push(e - s + 1);
    s = e + 1;
  }
  return { ranks, ties };
}

export function solveKruskal(input: KruskalInput): KruskalResult {
  const { names, groups: data, alpha } = input;
  const s = showKruskal;
  const k = data.length;
  const all = data.flat();
  const N = all.length;
  const { ranks, ties } = averageRanks(all);
  let at = 0;
  const groups: KruskalGroup[] = data.map((values, g) => {
    const rs = ranks.slice(at, at + values.length);
    at += values.length;
    const rankSum = rs.reduce((a, b) => a + b, 0);
    return { name: names[g]!, values, ranks: rs, n: values.length, rankSum, meanRank: rankSum / values.length };
  });
  const sumSq = groups.reduce((a, g) => a + (g.rankSum * g.rankSum) / g.n, 0);
  const hRaw = (12 / (N * (N + 1))) * sumSq - 3 * (N + 1);
  const tieSum = ties.reduce((a, t) => a + t ** 3 - t, 0);
  const correction = 1 - tieSum / (N ** 3 - N);
  const h = hRaw / correction;
  const df = k - 1;
  const critical = chiCritical(df, alpha as ChiAlpha);
  const p = chiTail(Math.max(0, h), df);
  const reject = h > critical;
  const small = groups.some((g) => g.n < 5);
  const pct = `${alpha * 100}%`;
  const lines = [
    `H₀: the ${k} groups come from the same distribution (no group tends to give larger values). H₁: at least one group tends to give larger or smaller values.`,
    `Rank all ${N} values together, 1 for the smallest; tied values share the average of their ranks.`,
    ...groups.map((g) => `Group ${g.name} (n = ${g.n}): ranks ${g.ranks.map(s).join(', ')}; R = ${s(g.rankSum)}, mean rank ${s(g.meanRank)}`),
    `Check: the rank sums add to N(N + 1)/2 = ${s((N * (N + 1)) / 2)}; if H₀ is true every mean rank is near (N + 1)/2 = ${s((N + 1) / 2)}`,
    `H = 12/(N(N + 1)) × ΣR²/n − 3(N + 1) = 12/(${N} × ${N + 1}) × ${s(sumSq)} − 3 × ${N + 1} = ${s(hRaw)}`,
    ties.length
      ? `Ties (${ties.map((t) => `${t} values`).join(', ')}): C = 1 − Σ(t³ − t)/(N³ − N) = 1 − ${s(tieSum)}/${s(N ** 3 - N)} = ${s(correction)}, so H = ${s(hRaw)}/${s(correction)} = ${s(h)}`
      : 'No tied values, so no tie correction is needed.',
    `Degrees of freedom k − 1 = ${df}; critical χ² at the ${pct} level = ${s(critical)}; ${showP(p)}`,
    reject
      ? `H = ${s(h)} > ${s(critical)}: reject H₀ at the ${pct} level. Pairwise tests (such as Mann–Whitney with a Bonferroni correction) would show which groups differ.`
      : `H = ${s(h)} ≤ ${s(critical)}: do not reject H₀ at the ${pct} level; the groups could come from the same distribution.`,
  ];
  if (small) lines.push('Some group has fewer than 5 values, so the chi-square approximation is rough; for an exam, use the table of exact critical values for small samples if one is given.');
  const answer = `H = ${s(h)} with ${df} degree${df === 1 ? '' : 's'} of freedom ${reject ? 'exceeds' : 'does not exceed'} the critical value ${s(critical)} (${showP(p)}), so ${reject ? 'reject' : 'do not reject'} H₀ at the ${pct} level.`;
  return { input, groups, total: N, hRaw, correction, h, df, critical, p, reject, ties, small, lines, answer };
}
