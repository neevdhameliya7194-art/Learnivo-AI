/**
 * The bootstrap: resample the data with replacement B times, compute the statistic (mean or median)
 * of each resample, and use their spread.
 *   bootstrap standard error = standard deviation of the B statistics (divisor B − 1)
 *   bias estimate = mean of the B statistics − the statistic of the data
 *   percentile interval at level 1 − α: the values at ranks ⌈B·α/2⌉ and ⌈B·(1 − α/2)⌉ of the sorted statistics.
 * For the mean the ideal (infinite-B) bootstrap standard error is σ̂/√n with σ̂² = Σ(x − x̄)²/n,
 * and the classical t interval x̄ ± t·s/√n is shown for comparison.
 * The resamples come from a seeded generator, so the same seed always gives the same answer.
 * Deterministic, no AI.
 */
import { seededRandom } from './localgen';
import { tQuantileUpper } from './ttest';
import { sig4 } from './thermo';

export const BOOTSTRAP_LIMITS = { minN: 2, maxN: 60, minB: 20, maxB: 5000 } as const;

export type BootStat = 'mean' | 'median';

export interface BootstrapInput {
  data: number[];
  stat: BootStat;
  b: number;
  /** Confidence level in percent, e.g. 95. */
  conf: number;
  seed: number;
}

export interface BootstrapResult {
  input: BootstrapInput;
  estimate: number;
  /** The B resample statistics, sorted. */
  stats: number[];
  se: number;
  bias: number;
  lower: number;
  upper: number;
  lowerRank: number;
  upperRank: number;
  /** For the mean only: the ideal bootstrap SE σ̂/√n and the t interval. */
  idealSe: number | null;
  tLower: number | null;
  tUpper: number | null;
  /** Histogram of the statistics: 20 equal bins from the smallest to the largest. */
  bins: { from: number; to: number; count: number }[];
  answer: string;
}

const toNum = (t: string) => {
  const s = t.trim().replace(/−/g, '-');
  return s ? Number(s) : NaN;
};

export function bootStatistic(xs: readonly number[], stat: BootStat): number {
  if (stat === 'mean') return xs.reduce((s, v) => s + v, 0) / xs.length;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

/** The percentile interval ranks (1-based) for B statistics at confidence conf %. */
export function bootRanks(b: number, conf: number): { lowerRank: number; upperRank: number } {
  const alpha = 1 - conf / 100;
  return { lowerRank: Math.max(1, Math.ceil(b * (alpha / 2) - 1e-9)), upperRank: Math.min(b, Math.ceil(b * (1 - alpha / 2) - 1e-9)) };
}

export function parseBootstrap(dataText: string, stat: BootStat, bText: string, confText: string, seedText: string): { values?: BootstrapInput; error?: string } {
  const parts = dataText
    .replace(/−/g, '-')
    .split(/[\s,;]+/)
    .filter(Boolean);
  if (parts.length < BOOTSTRAP_LIMITS.minN) return { error: 'Type at least 2 data values, separated by spaces or commas.' };
  if (parts.length > BOOTSTRAP_LIMITS.maxN) return { error: `Use at most ${BOOTSTRAP_LIMITS.maxN} data values.` };
  const data: number[] = [];
  for (const s of parts) {
    const v = Number(s);
    if (!Number.isFinite(v)) return { error: `"${s}" is not a number.` };
    if (Math.abs(v) > 1e9) return { error: 'Keep every value below 10⁹ in size.' };
    data.push(v);
  }
  const b = toNum(bText);
  if (!Number.isInteger(b) || b < BOOTSTRAP_LIMITS.minB || b > BOOTSTRAP_LIMITS.maxB) return { error: `The number of resamples B must be a whole number from ${BOOTSTRAP_LIMITS.minB} to ${BOOTSTRAP_LIMITS.maxB}.` };
  const conf = toNum(confText);
  if (!Number.isFinite(conf) || conf < 50 || conf >= 100) return { error: 'The confidence level must be at least 50 % and below 100 %.' };
  const seed = toNum(seedText);
  if (!Number.isInteger(seed) || seed < 0 || seed > 1e9) return { error: 'The seed must be a whole number from 0 to 10⁹.' };
  return { values: { data, stat, b, conf, seed } };
}

export function solveBootstrap(input: BootstrapInput): BootstrapResult {
  const { data, stat, b, conf, seed } = input;
  const n = data.length;
  const rnd = seededRandom(seed);
  const estimate = bootStatistic(data, stat);
  const stats: number[] = [];
  const sample = Array<number>(n);
  for (let k = 0; k < b; k++) {
    for (let i = 0; i < n; i++) sample[i] = data[Math.floor(rnd() * n)]!;
    stats.push(bootStatistic(sample, stat));
  }
  const mean = stats.reduce((s, v) => s + v, 0) / b;
  const se = Math.sqrt(stats.reduce((s, v) => s + (v - mean) ** 2, 0) / (b - 1));
  stats.sort((x, y) => x - y);
  const { lowerRank, upperRank } = bootRanks(b, conf);
  const lower = stats[lowerRank - 1]!;
  const upper = stats[upperRank - 1]!;
  let idealSe: number | null = null;
  let tLower: number | null = null;
  let tUpper: number | null = null;
  if (stat === 'mean') {
    const ss = data.reduce((s, v) => s + (v - estimate) ** 2, 0);
    idealSe = Math.sqrt(ss / n) / Math.sqrt(n);
    const sd = Math.sqrt(ss / (n - 1));
    const t = tQuantileUpper((1 - conf / 100) / 2, n - 1);
    tLower = estimate - (t * sd) / Math.sqrt(n);
    tUpper = estimate + (t * sd) / Math.sqrt(n);
  }
  const lo = stats[0]!;
  const hi = stats[b - 1]!;
  const width = (hi - lo) / 20 || 1;
  const bins = Array.from({ length: 20 }, (_, i) => ({ from: lo + i * width, to: lo + (i + 1) * width, count: 0 }));
  for (const v of stats) bins[Math.min(19, Math.floor((v - lo) / width))]!.count++;
  const answer = `The sample ${stat} is ${sig4(estimate)}; from ${b} resamples the bootstrap standard error is ${sig4(se)} and the ${sig4(conf)} % percentile interval is ${sig4(lower)} to ${sig4(upper)}.`;
  return { input, estimate, stats, se, bias: mean - estimate, lower, upper, lowerRank, upperRank, idealSe, tLower, tUpper, bins, answer };
}
