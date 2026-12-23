/**
 * The Poisson process with rate λ (events per unit time):
 *   N(t) ~ Poisson(μ = λt): P(N = k) = e^(−μ) μ^k / k!, mean = variance = μ
 *   time to the first event T ~ Exponential(λ): P(T > t) = e^(−λt), mean 1/λ (memoryless)
 *   time to the k-th event S_k ~ Erlang(k, λ): P(S_k ≤ t) = P(N(t) ≥ k), mean k/λ
 *   thinning: keeping each event with probability p gives a Poisson process of rate pλ
 * A sample path is drawn from a fixed seed (exponential gaps from a linear congruential generator), so the same
 * inputs always give the same picture. Deterministic, no AI.
 */

export const POISSONPROC_LIMITS = { maxRate: 1000, maxT: 1000, maxMean: 500, maxK: 1000, maxSeed: 99999, maxDrawn: 300 } as const;

export interface PoissonProcInput {
  rate: number;
  t: number;
  k: number;
  /** Probability of keeping each event (thinning), 0 < p ≤ 1. */
  p: number;
  seed: number;
}

export interface PoissonProcResult {
  input: PoissonProcInput;
  mean: number;
  sd: number;
  pmf: number;
  cdf: number;
  /** P(N ≥ k) = P(S_k ≤ t). */
  atLeast: number;
  /** P(no event in [0, t]) = P(T₁ > t). */
  none: number;
  /** Mean time to the k-th event, k/λ (0 when k = 0). */
  waitK: number;
  thinRate: number;
  thinPmf: number;
  /** Bars for the chart: k from lo to hi. */
  bars: { k: number; p: number }[];
  /** Sample event times in [0, t] (at most maxDrawn) and how many there were. */
  sample: number[];
  sampleCount: number;
  answer: string;
}

export function poissonProcShow(v: number): string {
  if (v === 0) return '0';
  if (Math.abs(v) < 1e-4) return v.toExponential(3).replace('-', '−').replace('e−', '×10^−').replace('e+', '×10^');
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

export function parsePoissonProc(rateText: string, tText: string, kText: string, pText: string, seedText: string): { values?: PoissonProcInput; error?: string } {
  const L = POISSONPROC_LIMITS;
  const num = (s: string) => (s.trim() ? Number(s.trim()) : NaN);
  const rate = num(rateText);
  if (!Number.isFinite(rate) || rate <= 0 || rate > L.maxRate) return { error: `The rate λ must be more than 0 and at most ${L.maxRate} events per unit time.` };
  const t = num(tText);
  if (!Number.isFinite(t) || t <= 0 || t > L.maxT) return { error: `The time t must be more than 0 and at most ${L.maxT}.` };
  if (rate * t > L.maxMean) return { error: `λt = ${poissonProcShow(rate * t)} is too large; keep λt at most ${L.maxMean}.` };
  const k = num(kText);
  if (!Number.isInteger(k) || k < 0 || k > L.maxK) return { error: `k is a whole number from 0 to ${L.maxK}.` };
  const p = pText.trim() ? Number(pText.trim()) : 1;
  if (!Number.isFinite(p) || p <= 0 || p > 1) return { error: 'The keep probability p must be more than 0 and at most 1.' };
  const seed = num(seedText);
  if (!Number.isInteger(seed) || seed < 1 || seed > L.maxSeed) return { error: `The seed is a whole number from 1 to ${L.maxSeed}.` };
  return { values: { rate, t, k, p, seed } };
}

/** P(N = j) for j = 0..n with mean mu, by the recurrence p_j = p_(j−1)·mu/j in log form. */
export function poissonPmf(mu: number, k: number): number {
  let lg = -mu;
  for (let j = 1; j <= k; j++) lg += Math.log(mu / j);
  return Math.exp(lg);
}

export function poissonCdf(mu: number, k: number): number {
  let s = 0;
  for (let j = 0; j <= k; j++) s += poissonPmf(mu, j);
  return Math.min(1, s);
}

/** Exponential gaps from a fixed linear congruential generator. */
export function poissonSample(rate: number, t: number, seed: number, cap: number): { times: number[]; count: number } {
  let state = seed % 2147483647;
  const next = () => {
    state = (state * 48271) % 2147483647;
    return state / 2147483647;
  };
  const times: number[] = [];
  let now = 0;
  let count = 0;
  for (;;) {
    now += -Math.log(1 - next()) / rate;
    if (now > t) break;
    count++;
    if (times.length < cap) times.push(now);
  }
  return { times, count };
}

export function solvePoissonProc(input: PoissonProcInput): PoissonProcResult {
  const { rate, t, k, p, seed } = input;
  const mean = rate * t;
  const sd = Math.sqrt(mean);
  const pmf = poissonPmf(mean, k);
  const cdf = poissonCdf(mean, k);
  // Far in the right tail, 1 − cdf loses digits, so add the tail terms instead.
  let atLeast: number;
  if (k === 0) atLeast = 1;
  else if (k <= mean) atLeast = Math.max(0, 1 - poissonCdf(mean, k - 1));
  else {
    atLeast = 0;
    let term = poissonPmf(mean, k);
    for (let j = k; term > 1e-300 && term > atLeast * 1e-17; j++) {
      atLeast += term;
      term *= mean / (j + 1);
    }
  }
  const none = Math.exp(-mean);
  const thinRate = p * rate;
  const thinPmf = poissonPmf(thinRate * t, k);
  const lo = Math.max(0, Math.min(k, Math.floor(mean - 4 * sd)));
  const hi = Math.max(k, Math.ceil(mean + 4 * sd), lo + 5);
  const step = Math.max(1, Math.ceil((hi - lo + 1) / 41));
  const bars: { k: number; p: number }[] = [];
  for (let j = lo; j <= hi; j += step) bars.push({ k: j, p: poissonPmf(mean, j) });
  if (!bars.some((b) => b.k === k)) bars.push({ k, p: pmf });
  bars.sort((a, b) => a.k - b.k);
  const { times, count } = poissonSample(rate, t, seed, POISSONPROC_LIMITS.maxDrawn);
  const show = poissonProcShow;
  const kth = k === 0 ? 'k = 0 needs no event' : `the ${k}${k % 10 === 1 && k % 100 !== 11 ? 'st' : k % 10 === 2 && k % 100 !== 12 ? 'nd' : k % 10 === 3 && k % 100 !== 13 ? 'rd' : 'th'} event comes by t with probability ${show(atLeast)} (mean wait ${show(k / rate)})`;
  const answer = `N(${show(t)}) ~ Poisson(λt = ${show(mean)}): P(N = ${k}) = ${show(pmf)} and P(N ≤ ${k}) = ${show(cdf)}; ${kth}.`;
  return { input, mean, sd, pmf, cdf, atLeast, none, waitK: k / rate, thinRate, thinPmf, bars, sample: times, sampleCount: count, answer };
}
