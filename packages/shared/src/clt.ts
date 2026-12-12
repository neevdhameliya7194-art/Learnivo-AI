/**
 * The central limit theorem made exact: for a discrete population on whole numbers, the distribution
 * of the sum S of n independent draws is the n-fold convolution of the population's probabilities,
 * so the sample mean X̄ = S/n has an exact distribution to compare with the normal curve
 * N(μ, σ²/n). Also: the standard error σ/√n, the skewness falling as γ/√n, and P(X̄ ≤ c) exactly,
 * by the plain normal approximation and with a continuity correction of half a lattice step.
 * Deterministic, no AI.
 */
import { phi } from './statlab';

export const CLT_LIMITS = { maxValues: 10, maxAbsValue: 50, maxN: 30 } as const;

export interface CltInput {
  values: number[];
  /** Relative weights, normalised to probabilities. */
  weights: number[];
  n: number;
  /** Threshold for P(X̄ ≤ c). */
  c: number;
}

export interface CltStep {
  /** Sample size for this step, 1..n. */
  k: number;
  /** Possible values of X̄ and their exact probabilities (only those above 1e-12). */
  xs: number[];
  ps: number[];
  se: number;
  skew: number;
  exact: number;
  normal: number;
  corrected: number;
  note: string;
}

export interface CltResult {
  input: CltInput;
  mu: number;
  sigma: number;
  /** Skewness of one draw, E[(X − μ)³]/σ³. */
  gamma: number;
  /** Lattice step: the gcd of the gaps between the values. */
  step: number;
  steps: CltStep[];
  lines: string[];
  answer: string;
}

const sig = (x: number) => {
  const v = Number(x.toPrecision(4));
  return (Object.is(v, -0) ? 0 : v).toString().replace('-', '−');
};

const gcd2 = (a: number, b: number): number => {
  [a, b] = [Math.abs(a), Math.abs(b)];
  while (b) [a, b] = [b, a % b];
  return a;
};

const nums = (t: string) => t.split(/[\s,;]+/).filter(Boolean);

export function parseClt(valuesText: string, weightsText: string, nText: string, cText: string): { values?: CltInput; error?: string } {
  const vs = nums(valuesText);
  if (vs.length < 2) return { error: 'Type at least two population values, such as 1 2 3 4 5 6.' };
  if (vs.length > CLT_LIMITS.maxValues) return { error: `Use at most ${CLT_LIMITS.maxValues} values.` };
  const values = vs.map(Number);
  if (!values.every((v) => Number.isInteger(v))) return { error: 'The values must be whole numbers, such as 0 1 2 or −3 5.' };
  if (values.some((v) => Math.abs(v) > CLT_LIMITS.maxAbsValue)) return { error: `Keep each value between −${CLT_LIMITS.maxAbsValue} and ${CLT_LIMITS.maxAbsValue}.` };
  if (new Set(values).size !== values.length) return { error: 'Each value may appear only once; give it a bigger weight instead.' };
  const ws = nums(weightsText);
  const weights = ws.length ? ws.map(Number) : values.map(() => 1);
  if (weights.length !== values.length) return { error: `Give one weight for each of the ${values.length} values (or leave the weights empty for equal chances).` };
  if (!weights.every((w) => Number.isFinite(w) && w >= 0)) return { error: 'Weights must be numbers of 0 or more.' };
  const total = weights.reduce((s, w) => s + w, 0);
  if (total <= 0) return { error: 'At least one weight must be more than 0.' };
  if (values.filter((_, i) => weights[i]! > 0).length < 2) return { error: 'Give at least two different values a weight above 0, or there is nothing random to average.' };
  const n = Number(nText.trim());
  if (!nText.trim() || !Number.isInteger(n) || n < 1 || n > CLT_LIMITS.maxN) return { error: `The sample size n must be a whole number from 1 to ${CLT_LIMITS.maxN}.` };
  const c = Number(cText.trim());
  if (!cText.trim() || !Number.isFinite(c)) return { error: 'Type the threshold c for P(X̄ ≤ c) as a number.' };
  return { values: { values, weights, n, c } };
}

export function solveClt(input: CltInput): CltResult {
  const total = input.weights.reduce((s, w) => s + w, 0);
  const pop = input.values.map((v, i) => ({ v, p: input.weights[i]! / total })).filter((x) => x.p > 0);
  const lo = Math.min(...pop.map((x) => x.v));
  const hi = Math.max(...pop.map((x) => x.v));
  const mu = pop.reduce((s, x) => s + x.p * x.v, 0);
  const variance = pop.reduce((s, x) => s + x.p * (x.v - mu) ** 2, 0);
  const sigma = Math.sqrt(variance);
  const gamma = pop.reduce((s, x) => s + x.p * (x.v - mu) ** 3, 0) / sigma ** 3;
  const step = pop.reduce((g, x) => gcd2(g, x.v - lo), 0);
  // One draw as an array indexed by value − lo.
  const base = new Array<number>(hi - lo + 1).fill(0);
  for (const x of pop) base[x.v - lo] = x.p;
  const steps: CltStep[] = [];
  let dist = [1]; // Distribution of S − k·lo, starting with k = 0.
  for (let k = 1; k <= input.n; k++) {
    const next = new Array<number>(dist.length + base.length - 1).fill(0);
    for (let i = 0; i < dist.length; i++) {
      const di = dist[i]!;
      if (di === 0) continue;
      for (let j = 0; j < base.length; j++) if (base[j]) next[i + j]! += di * base[j]!;
    }
    dist = next;
    const xs: number[] = [];
    const ps: number[] = [];
    let exact = 0;
    const limit = k * input.c;
    dist.forEach((p, i) => {
      const s = i + k * lo;
      if (s <= limit + 1e-9) exact += p;
      if (p > 1e-12) {
        xs.push(s / k);
        ps.push(p);
      }
    });
    exact = Math.min(1, exact);
    const se = sigma / Math.sqrt(k);
    const normal = phi((input.c - mu) / se);
    // Continuity correction: the largest reachable sum ≤ k·c, plus half a lattice step.
    const firstSum = k * lo;
    const sMax = Math.floor((limit + 1e-9 - firstSum) / step) * step + firstSum;
    const corrected = phi((sMax + step / 2 - k * mu) / (sigma * Math.sqrt(k)));
    const skew = gamma / Math.sqrt(k);
    const note = `n = ${k}: X̄ takes ${xs.length} values; mean ${sig(mu)}, standard error σ/√n = ${sig(sigma)}/√${k} = ${sig(se)}, skewness ${sig(skew)}. P(X̄ ≤ ${sig(input.c)}) = ${sig(exact)} exactly, ${sig(normal)} by the normal curve.`;
    steps.push({ k, xs, ps, se, skew, exact, normal, corrected, note });
  }
  const last = steps[steps.length - 1]!;
  const n = input.n;
  const lines = [
    `Population: μ = Σ x·p = ${sig(mu)}, σ² = Σ (x − μ)²·p = ${sig(variance)}, σ = ${sig(sigma)}, skewness γ = ${sig(gamma)}.`,
    `The sum of n = ${n} draws has the exact distribution found by convolving the population ${n} time${n === 1 ? '' : 's'}; X̄ = sum / n.`,
    `E[X̄] = μ = ${sig(mu)}; standard error σ/√n = ${sig(sigma)}/√${n} = ${sig(last.se)}; skewness γ/√n = ${sig(last.skew)}.`,
    `Exact: P(X̄ ≤ ${sig(input.c)}) = P(sum ≤ ${sig(n * input.c)}) = ${sig(last.exact)}.`,
    `Normal curve: z = (${sig(input.c)} − ${sig(mu)}) / ${sig(last.se)} = ${sig((input.c - mu) / last.se)}, Φ(z) = ${sig(last.normal)} (error ${sig(last.normal - last.exact)}).`,
    `With a continuity correction of half a step (${sig(step / 2)} on the sum): ${sig(last.corrected)} (error ${sig(last.corrected - last.exact)}).`,
  ];
  const answer = `For n = ${n} the sample mean has mean ${sig(mu)} and standard error ${sig(last.se)}; P(X̄ ≤ ${sig(input.c)}) = ${sig(last.exact)} exactly and ≈ ${sig(last.normal)} by the normal curve.`;
  return { input, mu, sigma, gamma, step, steps, lines, answer };
}
