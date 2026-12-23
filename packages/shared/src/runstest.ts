/**
 * Wald–Wolfowitz runs test: is the ORDER of a two-valued sequence random? A run is an unbroken
 * stretch of equal symbols. Numbers are first turned into "above" and "below" their median.
 * Exact distribution of the number of runs, and the normal approximation. Deterministic, no AI.
 */
import { showPlate } from './plateflow';
import { phi } from './statlab';

export const RUNSTEST_LIMITS = { maxValues: 60 } as const;

export type RunsMode = 'symbols' | 'numbers';

export interface RunsInput {
  mode: RunsMode;
  /** The symbols as typed, or the numbers. */
  items: string[];
  /** Significance level, a fraction. */
  alpha: number;
}

export interface RunsResult {
  input: RunsInput;
  /** The two kinds: for numbers "A" (above) and "B" (below). */
  names: [string, string];
  /** The sequence that is tested; numbers equal to the median are left out. */
  seq: string[];
  median: number | null;
  left: number;
  runs: string[];
  n1: number;
  n2: number;
  r: number;
  mean: number;
  sd: number;
  z: number;
  /** dist[k] is the chance of exactly k runs. */
  dist: number[];
  /** Exact two-sided p: twice the smaller tail, at most 1. */
  p: number;
  pNormal: number;
  /** Reject when r ≤ low or r ≥ high; null when no value is extreme enough. */
  low: number | null;
  high: number | null;
  verdict: 'few' | 'many' | 'random';
  lines: string[];
  answer: string;
}

const s4 = showPlate;

export const runsP = (p: number): string => (p < 0.0001 ? 'below 0.0001' : String(Number(p.toFixed(4))));

/** Chance of each number of runs when n1 and n2 symbols are put in a random order. */
export function runsDistribution(n1: number, n2: number): number[] {
  const c = (n: number, k: number) => {
    if (k < 0 || k > n) return 0;
    let v = 1;
    for (let i = 1; i <= k; i++) v = (v * (n - k + i)) / i;
    return v;
  };
  const all = c(n1 + n2, n1);
  return Array.from({ length: n1 + n2 + 1 }, (_, r) => {
    if (r < 2) return 0;
    const k = Math.floor(r / 2);
    return r % 2 === 0 ? (2 * c(n1 - 1, k - 1) * c(n2 - 1, k - 1)) / all : (c(n1 - 1, k) * c(n2 - 1, k - 1) + c(n1 - 1, k - 1) * c(n2 - 1, k)) / all;
  });
}

export function parseRunsTest(f: { mode: string; text: string; alpha: string }): { values?: RunsInput; error?: string } {
  const mode: RunsMode = f.mode === 'numbers' ? 'numbers' : 'symbols';
  const alpha = f.alpha === '1' ? 0.01 : f.alpha === '10' ? 0.1 : 0.05;
  const t = f.text.trim().replace(/−/g, '-');
  if (!t) return { error: mode === 'numbers' ? 'Type the numbers in the order in which they came.' : 'Type the sequence, such as H H T H T T.' };
  const items = mode === 'numbers' ? t.split(/[\s,;]+/).filter(Boolean) : [...t.toUpperCase().replace(/[\s,;]+/g, '')];
  if (items.length > RUNSTEST_LIMITS.maxValues) return { error: `Use at most ${RUNSTEST_LIMITS.maxValues} values.` };
  let kinds: [number, number];
  if (mode === 'numbers') {
    const bad = items.find((x) => !Number.isFinite(Number(x)));
    if (bad !== undefined) return { error: `"${bad.slice(0, 12)}" is not a number.` };
    const m = runsMedian(items.map(Number));
    kinds = [items.filter((x) => Number(x) > m).length, items.filter((x) => Number(x) < m).length];
  } else {
    const set = [...new Set(items)];
    if (set.length !== 2) return { error: `The sequence must have exactly two different symbols. This one has ${set.length}.` };
    kinds = [items.filter((x) => x === set[0]).length, items.filter((x) => x === set[1]).length];
  }
  if (Math.min(...kinds) < 2) return { error: mode === 'numbers' ? 'At least 2 numbers must lie above the median and 2 below it.' : 'Each symbol must come at least twice.' };
  return { values: { mode, items, alpha } };
}

export function runsMedian(xs: number[]): number {
  const s = xs.slice().sort((a, b) => a - b);
  const h = s.length >> 1;
  return s.length % 2 ? s[h]! : (s[h - 1]! + s[h]!) / 2;
}

export function solveRunsTest(input: RunsInput): RunsResult {
  const { mode, items, alpha } = input;
  const median = mode === 'numbers' ? runsMedian(items.map(Number)) : null;
  const seq = median === null ? items : items.filter((x) => Number(x) !== median).map((x) => (Number(x) > median ? 'A' : 'B'));
  const names: [string, string] = median === null ? [seq[0]!, seq.find((x) => x !== seq[0])!] : ['A', 'B'];
  const runs: string[] = [];
  seq.forEach((x, i) => {
    if (i && seq[i - 1] === x) runs[runs.length - 1] += x;
    else runs.push(x);
  });
  const n1 = seq.filter((x) => x === names[0]).length;
  const n2 = seq.length - n1;
  const n = n1 + n2;
  const r = runs.length;
  const mean = 1 + (2 * n1 * n2) / n;
  const variance = (2 * n1 * n2 * (2 * n1 * n2 - n)) / (n * n * (n - 1));
  const sd = Math.sqrt(variance);
  const z = (r - mean) / sd;
  const dist = runsDistribution(n1, n2);
  const lower = (k: number) => dist.slice(0, k + 1).reduce((a, b) => a + b, 0);
  const upper = (k: number) => dist.slice(k).reduce((a, b) => a + b, 0);
  const [lo, hi] = [lower(r), upper(r)];
  const p = Math.min(1, 2 * Math.min(lo, hi));
  const pNormal = 2 * (1 - phi(Math.abs(z)));
  // A hair of slack, so that a tail of exactly α/2 counts in spite of rounding.
  const cut = alpha / 2 + 1e-12;
  let low: number | null = null;
  let high: number | null = null;
  for (let k = 2; k <= n; k++) if (dist[k]! > 0 && lower(k) <= cut) low = k;
  for (let k = n; k >= 2; k--) if (dist[k]! > 0 && upper(k) <= cut) high = k;
  const verdict = low !== null && r <= low ? 'few' : high !== null && r >= high ? 'many' : 'random';
  const pct = `${s4(alpha * 100)}%`;
  const region = [low === null ? '' : `${low} or fewer`, high === null ? '' : `${high} or more`].filter(Boolean).join(', or ');
  const left = items.length - seq.length;
  const lines = [
    ...(median === null ? [] : [`Median ${s4(median)}: A stands for above it and B for below.${left ? ` ${left} ${left === 1 ? 'value equals' : 'values equal'} the median and ${left === 1 ? 'is' : 'are'} left out.` : ''}`]),
    `${names[0]} comes ${n1} times and ${names[1]} ${n2} times, in ${r} runs: ${runs.join(' ')}.`,
    `Expected runs: 1 + 2n₁n₂/n = 1 + 2 × ${n1} × ${n2} ÷ ${n} = ${s4(mean)}.`,
    `Variance: 2n₁n₂(2n₁n₂ − n) ÷ n²(n − 1) = ${2 * n1 * n2} × ${2 * n1 * n2 - n} ÷ ${n * n * (n - 1)} = ${s4(variance)}, so the standard deviation is ${s4(sd)}.`,
    `z = (${r} − ${s4(mean)}) ÷ ${s4(sd)} = ${s4(z)}, which gives p = ${runsP(pNormal)} from the normal curve.`,
    `Counting all orders exactly: P(${r} or fewer) = ${runsP(lo)} and P(${r} or more) = ${runsP(hi)}. Twice the smaller one gives p = ${runsP(p)}.`,
    region ? `At ${pct} the order is called not random with ${region} runs.` : `With so few values no number of runs is rare enough to reject at ${pct}.`,
  ];
  const head = `${r} runs, ${s4(mean)} expected (p = ${runsP(p)})`;
  const answer =
    verdict === 'few'
      ? `${head}: too few runs at ${pct}. Equal values stick together, so the order is not random.`
      : verdict === 'many'
        ? `${head}: too many runs at ${pct}. The values swap too regularly, so the order is not random.`
        : `${head}: at ${pct} there is no evidence against a random order.`;
  return { input, names, seq, median, left, runs, n1, n2, r, mean, sd, z, dist, p, pNormal, low, high, verdict, lines, answer };
}
