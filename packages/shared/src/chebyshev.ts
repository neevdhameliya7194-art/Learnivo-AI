/**
 * Markov's and Chebyshev's inequalities against the exact probabilities of a chosen distribution:
 *  - Chebyshev: P(|X − μ| ≥ kσ) ≤ 1/k² for any distribution with a finite variance;
 *  - Markov: P(X ≥ a) ≤ μ/a for any X ≥ 0 and a > 0.
 * The exact tails come from the distribution itself (normal, exponential, uniform, binomial or
 * Poisson). Discrete tails include the cut points (≥ and ≤). Deterministic, no AI.
 */

import { erf } from './statlab';

export type ChebDist = 'normal' | 'exponential' | 'uniform' | 'binomial' | 'poisson';

export const CHEB_DISTS: { id: ChebDist; name: string; p1: string; p2?: string }[] = [
  { id: 'normal', name: 'Normal', p1: 'Mean μ', p2: 'Standard deviation σ' },
  { id: 'exponential', name: 'Exponential', p1: 'Rate λ' },
  { id: 'uniform', name: 'Uniform', p1: 'Lower end a', p2: 'Upper end b' },
  { id: 'binomial', name: 'Binomial', p1: 'Trials n', p2: 'Success probability p' },
  { id: 'poisson', name: 'Poisson', p1: 'Mean λ' },
];

export interface ChebInput {
  dist: ChebDist;
  p1: number;
  /** 0 when the distribution has one parameter. */
  p2: number;
  k: number;
  /** Markov threshold; 0 for the normal distribution, where Markov does not apply. */
  a: number;
}

export interface ChebResult {
  input: ChebInput;
  mean: number;
  sd: number;
  low: number;
  high: number;
  exact: number;
  bound: number;
  /** Null when X can be negative. */
  markov: { bound: number; exact: number } | null;
  discrete: boolean;
  lines: string[];
  answer: string;
  markovAnswer: string;
}

export const showCheb = (x: number) => String(Number(x.toPrecision(4))).replace('-', '−');

const lnFact = (() => {
  const t = [0];
  for (let i = 1; i <= 2000; i++) t.push(t[i - 1]! + Math.log(i));
  return t;
})();

const phi = (z: number) => 0.5 * (1 + erf(z / Math.SQRT2));

/** Probability mass of a discrete distribution at a whole number x. */
export function chebPmf(dist: ChebDist, p1: number, p2: number, x: number): number {
  if (x < 0 || !Number.isInteger(x)) return 0;
  if (dist === 'binomial') {
    if (x > p1) return 0;
    if (p2 === 0) return x === 0 ? 1 : 0;
    if (p2 === 1) return x === p1 ? 1 : 0;
    return Math.exp(lnFact[p1]! - lnFact[x]! - lnFact[p1 - x]! + x * Math.log(p2) + (p1 - x) * Math.log(1 - p2));
  }
  return Math.exp(-p1 + x * Math.log(p1) - lnFact[x]!);
}

/** P(X ≤ x) for a continuous distribution. */
function cdf(dist: ChebDist, p1: number, p2: number, x: number): number {
  if (dist === 'normal') return phi((x - p1) / p2);
  if (dist === 'exponential') return x <= 0 ? 0 : 1 - Math.exp(-p1 * x);
  return x <= p1 ? 0 : x >= p2 ? 1 : (x - p1) / (p2 - p1);
}

/** Largest value worth summing for a discrete distribution. */
export function chebMax(dist: ChebDist, p1: number): number {
  return dist === 'binomial' ? p1 : Math.ceil(p1 + 12 * Math.sqrt(p1) + 20);
}

export function parseCheb(dist: ChebDist, p1Text: string, p2Text: string, kText: string, aText: string): { values?: ChebInput; error?: string } {
  const num = (t: string) => (t.trim() === '' ? NaN : Number(t.trim()));
  const p1 = num(p1Text);
  const two = CHEB_DISTS.find((d) => d.id === dist)!.p2 !== undefined;
  const p2 = two ? num(p2Text) : 0;
  if (dist === 'normal') {
    if (!Number.isFinite(p1) || Math.abs(p1) > 1e6) return { error: 'The mean must be a number between −1,000,000 and 1,000,000.' };
    if (!Number.isFinite(p2) || p2 <= 0 || p2 > 1e6) return { error: 'The standard deviation must be more than 0 (at most 1,000,000).' };
  } else if (dist === 'exponential') {
    if (!Number.isFinite(p1) || p1 <= 0 || p1 > 1000) return { error: 'The rate λ must be more than 0 and at most 1000.' };
  } else if (dist === 'uniform') {
    if (!Number.isFinite(p1) || !Number.isFinite(p2) || Math.abs(p1) > 1e6 || Math.abs(p2) > 1e6) return { error: 'Type both ends of the interval as numbers between −1,000,000 and 1,000,000.' };
    if (p2 <= p1) return { error: 'The upper end b must be bigger than the lower end a.' };
  } else if (dist === 'binomial') {
    if (!Number.isInteger(p1) || p1 < 1 || p1 > 1000) return { error: 'The number of trials n must be a whole number from 1 to 1000.' };
    if (!Number.isFinite(p2) || p2 <= 0 || p2 >= 1) return { error: 'The success probability p must be between 0 and 1 (not 0 or 1).' };
  } else if (!Number.isFinite(p1) || p1 <= 0 || p1 > 500) return { error: 'The Poisson mean λ must be more than 0 and at most 500.' };
  const k = num(kText);
  if (!Number.isFinite(k) || k <= 0 || k > 20) return { error: 'k (the number of standard deviations) must be more than 0 and at most 20.' };
  const canMarkov = dist !== 'normal' && !(dist === 'uniform' && p1 < 0);
  let a = 0;
  if (canMarkov) {
    a = num(aText);
    if (!Number.isFinite(a) || a <= 0 || a > 1e7) return { error: 'The Markov threshold a must be more than 0.' };
  }
  return { values: { dist, p1, p2, k, a } };
}

export function solveCheb(input: ChebInput): ChebResult {
  const { dist, p1, p2, k, a } = input;
  let mean: number;
  let sd: number;
  if (dist === 'normal') [mean, sd] = [p1, p2];
  else if (dist === 'exponential') [mean, sd] = [1 / p1, 1 / p1];
  else if (dist === 'uniform') [mean, sd] = [(p1 + p2) / 2, (p2 - p1) / Math.sqrt(12)];
  else if (dist === 'binomial') [mean, sd] = [p1 * p2, Math.sqrt(p1 * p2 * (1 - p2))];
  else [mean, sd] = [p1, Math.sqrt(p1)];
  const low = mean - k * sd;
  const high = mean + k * sd;
  const discrete = dist === 'binomial' || dist === 'poisson';
  const eps = 1e-9 * Math.max(1, Math.abs(mean) + sd);
  let exact = 0;
  let markovExact = 0;
  if (discrete) {
    for (let x = 0; x <= chebMax(dist, p1); x++) {
      const p = chebPmf(dist, p1, p2, x);
      if (x <= low + eps || x >= high - eps) exact += p;
      if (x >= a - eps) markovExact += p;
    }
  } else {
    exact = cdf(dist, p1, p2, low) + (1 - cdf(dist, p1, p2, high));
    markovExact = 1 - cdf(dist, p1, p2, a);
  }
  exact = Math.min(1, exact);
  const bound = Math.min(1, 1 / (k * k));
  const markov = a > 0 ? { bound: Math.min(1, mean / a), exact: Math.min(1, markovExact) } : null;
  const ks = k * sd;
  const lines = [
    `μ = ${showCheb(mean)}, σ = ${showCheb(sd)}, so kσ = ${showCheb(k)} × ${showCheb(sd)} = ${showCheb(ks)}.`,
    `The two tails are X ≤ ${showCheb(low)} and X ≥ ${showCheb(high)}; together they have probability ${showCheb(exact)}.`,
    `Chebyshev: P(|X − μ| ≥ kσ) ≤ 1/k² = 1/${showCheb(k * k)} = ${showCheb(1 / (k * k))}${k <= 1 ? ', which is at least 1, so it says nothing' : ''}.`,
    `So at least ${showCheb(Math.max(0, 1 - 1 / (k * k)))} of the probability lies within ${showCheb(k)} standard deviations; here the true share is ${showCheb(1 - exact)}.`,
  ];
  if (markov) lines.push(`Markov: P(X ≥ ${showCheb(a)}) ≤ μ/a = ${showCheb(mean)}/${showCheb(a)} = ${showCheb(mean / a)}${mean / a >= 1 ? ', which is at least 1, so it says nothing' : ''}; the exact value is ${showCheb(markov.exact)}.`);
  else lines.push('Markov’s inequality needs X ≥ 0, and this distribution can be negative, so it does not apply.');
  const answer = `P(|X − ${showCheb(mean)}| ≥ ${showCheb(ks)}) = ${showCheb(exact)} exactly; Chebyshev’s bound is ${showCheb(bound)}.`;
  const markovAnswer = markov ? `P(X ≥ ${showCheb(a)}) = ${showCheb(markov.exact)} exactly; Markov’s bound is ${showCheb(markov.bound)}.` : 'Markov’s inequality does not apply: X can be negative.';
  return { input, mean, sd, low, high, exact, bound, markov, discrete, lines, answer, markovAnswer };
}

/** Density of a continuous distribution at x (for the plot). */
export function chebPdf(dist: ChebDist, p1: number, p2: number, x: number): number {
  if (dist === 'normal') return Math.exp(-(((x - p1) / p2) ** 2) / 2) / (p2 * Math.sqrt(2 * Math.PI));
  if (dist === 'exponential') return x < 0 ? 0 : p1 * Math.exp(-p1 * x);
  return x < p1 || x > p2 ? 0 : 1 / (p2 - p1);
}
