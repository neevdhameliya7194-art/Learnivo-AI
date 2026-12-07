/**
 * Probability and statistics lab: a data summary with the working, correlation and regression
 * lines, binomial, Poisson and normal probabilities, and Bayes' theorem in exact fractions.
 * All arithmetic is done on the device; no AI.
 */
import { parseQ, q, showQ, type Q } from './mathlab';

export const STAT_LIMITS = { values: 200, pairs: 100, trials: 1000, lambda: 500, hypotheses: 8 } as const;

/** Up to 4 decimal places, without trailing zeros. */
export const r4 = (v: number) => (Number.isFinite(v) ? String(Math.round(v * 1e4) / 1e4).replace(/^-0$/, '0') : 'undefined');
const r6s = (v: number) => (Number.isFinite(v) ? String(Math.round(v * 1e6) / 1e6).replace(/^-0$/, '0') : 'undefined');
/** A probability to 4 decimal places, or in scientific form when it is too small to show that way. */
export const showP = (p: number) => (p !== 0 && Math.abs(p) < 0.00005 ? p.toExponential(3) : r4(p));

const NUMBER = /^-?(\d+\.?\d*|\.\d+)$/;

export function parseNumbers(text: string): { values?: number[]; error?: string } {
  const parts = text.split(/[\s,;]+/).filter(Boolean);
  if (!parts.length) return { error: 'Type the values, separated by commas or spaces.' };
  if (parts.length > STAT_LIMITS.values) return { error: `Use at most ${STAT_LIMITS.values} values.` };
  const bad = parts.find((p) => !NUMBER.test(p.replace('−', '-')));
  if (bad !== undefined) return { error: `"${bad}" is not a number.` };
  return { values: parts.map((p) => Number(p.replace('−', '-'))) };
}

export interface Summary {
  n: number;
  sorted: number[];
  sum: number;
  mean: number;
  median: number;
  /** Empty when no value repeats. */
  modes: number[];
  min: number;
  max: number;
  range: number;
  /** Σ(x − mean)² */
  squares: number;
  popVariance: number;
  popSd: number;
  /** Null for a single value. */
  sampleVariance: number | null;
  sampleSd: number | null;
  q1: number | null;
  q3: number | null;
  iqr: number | null;
  steps: string[];
}

const middle = (s: readonly number[]) => (s.length % 2 ? s[(s.length - 1) / 2]! : (s[s.length / 2 - 1]! + s[s.length / 2]!) / 2);

export function summarise(values: readonly number[]): Summary {
  const sorted = [...values].sort((a, b) => a - b);
  const n = sorted.length;
  const sum = sorted.reduce((s, v) => s + v, 0);
  const mean = sum / n;
  const median = middle(sorted);
  const count = new Map<number, number>();
  for (const v of sorted) count.set(v, (count.get(v) ?? 0) + 1);
  const top = Math.max(...count.values());
  const modes = top > 1 ? [...count].filter(([, c]) => c === top).map(([v]) => v) : [];
  const squares = sorted.reduce((s, v) => s + (v - mean) ** 2, 0);
  const popVariance = squares / n;
  const sampleVariance = n > 1 ? squares / (n - 1) : null;
  const half = Math.floor(n / 2);
  const q1 = n >= 4 ? middle(sorted.slice(0, half)) : null;
  const q3 = n >= 4 ? middle(sorted.slice(n - half)) : null;
  const steps = [
    `In order: ${sorted.map(r4).join(', ')}.`,
    `Mean = Σx ÷ n = ${r4(sum)} ÷ ${n} = ${r4(mean)}.`,
    n % 2 ? `Median = the middle value (position ${(n + 1) / 2} of ${n}) = ${r4(median)}.` : `Median = the mean of the two middle values (positions ${n / 2} and ${n / 2 + 1}) = (${r4(sorted[n / 2 - 1]!)} + ${r4(sorted[n / 2]!)}) ÷ 2 = ${r4(median)}.`,
    modes.length ? `Mode = ${modes.map(r4).join(', ')} (${modes.length === 1 ? 'it appears' : 'each appears'} ${top} times).` : 'No mode: every value appears once.',
    `Σ(x − mean)² = ${r4(squares)}.`,
    `Population variance σ² = ${r4(squares)} ÷ ${n} = ${r4(popVariance)}, so σ = ${r4(Math.sqrt(popVariance))}.`,
    sampleVariance === null ? 'A sample variance needs at least two values.' : `Sample variance s² = ${r4(squares)} ÷ ${n - 1} = ${r4(sampleVariance)}, so s = ${r4(Math.sqrt(sampleVariance))}.`,
  ];
  if (q1 !== null && q3 !== null) steps.push(`Quartiles (medians of the lower and upper halves${n % 2 ? ', leaving out the middle value' : ''}): Q1 = ${r4(q1)}, Q3 = ${r4(q3)}, interquartile range = ${r4(q3 - q1)}.`);
  return {
    n,
    sorted,
    sum,
    mean,
    median,
    modes,
    min: sorted[0]!,
    max: sorted[n - 1]!,
    range: sorted[n - 1]! - sorted[0]!,
    squares,
    popVariance,
    popSd: Math.sqrt(popVariance),
    sampleVariance,
    sampleSd: sampleVariance === null ? null : Math.sqrt(sampleVariance),
    q1,
    q3,
    iqr: q1 !== null && q3 !== null ? q3 - q1 : null,
    steps,
  };
}

export function parsePairs(text: string): { pairs?: [number, number][]; error?: string } {
  const lines = text.replace(/\r/g, '').split(/\n|;/).map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2) return { error: 'Type at least two pairs, one per line, as x, y.' };
  if (lines.length > STAT_LIMITS.pairs) return { error: `Use at most ${STAT_LIMITS.pairs} pairs.` };
  const pairs: [number, number][] = [];
  for (let i = 0; i < lines.length; i++) {
    const parts = lines[i]!.replace(/[()]/g, '').split(/[\s,]+/).filter(Boolean).map((p) => p.replace('−', '-'));
    if (parts.length !== 2 || !parts.every((p) => NUMBER.test(p))) return { error: `Line ${i + 1} must be two numbers, x and y, but it is "${lines[i]}".` };
    pairs.push([Number(parts[0]), Number(parts[1])]);
  }
  return { pairs };
}

export interface Regression {
  n: number;
  sx: number;
  sy: number;
  sxy: number;
  sxx: number;
  syy: number;
  meanX: number;
  meanY: number;
  /** Pearson's coefficient; null when x or y does not vary. */
  r: number | null;
  /** y = a + b·x; null when every x is the same. */
  yOnX: { a: number; b: number; text: string } | null;
  /** x = c + d·y; null when every y is the same. */
  xOnY: { a: number; b: number; text: string } | null;
  strength: string;
  rows: string[][];
  steps: string[];
}

const line = (lhs: string, a: number, b: number, v: string) => `${lhs} = ${r4(a)} ${b < 0 ? '−' : '+'} ${r4(Math.abs(b))}${v}`;

export function regression(pairs: readonly [number, number][]): Regression {
  const n = pairs.length;
  let sx = 0;
  let sy = 0;
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (const [x, y] of pairs) {
    sx += x;
    sy += y;
    sxy += x * y;
    sxx += x * x;
    syy += y * y;
  }
  const meanX = sx / n;
  const meanY = sy / n;
  const cov = n * sxy - sx * sy;
  const vx = n * sxx - sx * sx;
  const vy = n * syy - sy * sy;
  const tiny = (v: number, scale: number) => Math.abs(v) <= 1e-12 * Math.max(1, Math.abs(scale));
  const flatX = tiny(vx, n * sxx);
  const flatY = tiny(vy, n * syy);
  const r = flatX || flatY ? null : Math.max(-1, Math.min(1, cov / Math.sqrt(vx * vy)));
  const byx = flatX ? null : cov / vx;
  const bxy = flatY ? null : cov / vy;
  const yOnX = byx === null ? null : { a: meanY - byx * meanX, b: byx, text: line('y', meanY - byx * meanX, byx, 'x') };
  const xOnY = bxy === null ? null : { a: meanX - bxy * meanY, b: bxy, text: line('x', meanX - bxy * meanY, bxy, 'y') };
  const size = r === null ? 0 : Math.abs(r);
  const strength = r === null ? 'Not defined, because one of the variables does not vary.' : `${size === 1 ? 'Perfect' : size >= 0.8 ? 'Strong' : size >= 0.5 ? 'Moderate' : size >= 0.2 ? 'Weak' : 'Very weak or no'} ${size < 0.2 ? 'linear' : r > 0 ? 'positive linear' : 'negative linear'} relationship.`;
  const steps = [
    `n = ${n}, Σx = ${r4(sx)}, Σy = ${r4(sy)}, Σxy = ${r4(sxy)}, Σx² = ${r4(sxx)}, Σy² = ${r4(syy)}.`,
    `x̄ = ${r4(meanX)}, ȳ = ${r4(meanY)}.`,
    r === null ? 'r is not defined: a variable with no spread cannot be correlated.' : `r = (nΣxy − ΣxΣy) ÷ √[(nΣx² − (Σx)²)(nΣy² − (Σy)²)] = ${r4(cov)} ÷ √(${r4(vx)} × ${r4(vy)}) = ${r4(r)}.`,
    byx === null ? 'Every x is the same, so there is no line of y on x.' : `Slope of y on x: b = (nΣxy − ΣxΣy) ÷ (nΣx² − (Σx)²) = ${r4(cov)} ÷ ${r4(vx)} = ${r4(byx)}; intercept a = ȳ − b·x̄ = ${r4(meanY - byx * meanX)}.`,
    bxy === null ? 'Every y is the same, so there is no line of x on y.' : `Slope of x on y: ${r4(cov)} ÷ ${r4(vy)} = ${r4(bxy)}; intercept = x̄ − slope·ȳ = ${r4(meanX - bxy * meanY)}.`,
  ];
  return { n, sx, sy, sxy, sxx, syy, meanX, meanY, r, yOnX, xOnY, strength, rows: pairs.map(([x, y]) => [r4(x), r4(y), r4(x * y), r4(x * x), r4(y * y)]), steps };
}

// ---------- Distributions ----------

const LOG_FACT: number[] = [0];
function logFact(n: number): number {
  for (let i = LOG_FACT.length; i <= n; i++) LOG_FACT.push(LOG_FACT[i - 1]! + Math.log(i));
  return LOG_FACT[n]!;
}

/** C(n, k) exactly. */
export function choose(n: number, k: number): bigint {
  let out = 1n;
  const m = Math.min(k, n - k);
  for (let i = 1; i <= m; i++) out = (out * BigInt(n - m + i)) / BigInt(i);
  return out;
}

const big = (v: bigint) => (v < 10n ** 15n ? String(v) : Number(v).toExponential(4));

export interface DiscreteResult {
  /** P(X = k) */
  exactly: number;
  /** P(X ≤ k) */
  atMost: number;
  /** P(X ≥ k) */
  atLeast: number;
  mean: number;
  variance: number;
  steps: string[];
  /** P(X = i) around k, for a small table. */
  table: string[][];
}

export function checkBinomial(n: number, p: number, k: number): string | null {
  if (!Number.isInteger(n) || n < 1 || n > STAT_LIMITS.trials) return `The number of trials n must be a whole number from 1 to ${STAT_LIMITS.trials}.`;
  if (!Number.isFinite(p) || p < 0 || p > 1) return 'The probability of success p must be from 0 to 1.';
  if (!Number.isInteger(k) || k < 0 || k > n) return `The number of successes k must be a whole number from 0 to n (${n}).`;
  return null;
}

function tableAround(k: number, max: number, pmf: (i: number) => number): string[][] {
  const from = Math.max(0, Math.min(k - 3, max - 6));
  const rows: string[][] = [];
  let cum = 0;
  for (let i = 0; i < from; i++) cum += pmf(i);
  for (let i = from; i <= Math.min(max, from + 6); i++) {
    const v = pmf(i);
    cum += v;
    rows.push([String(i), showP(v), showP(Math.min(1, cum))]);
  }
  return rows;
}

export function binomial(n: number, p: number, k: number): DiscreteResult {
  const pmf = (i: number) => {
    if (p === 0) return i === 0 ? 1 : 0;
    if (p === 1) return i === n ? 1 : 0;
    return Math.exp(logFact(n) - logFact(i) - logFact(n - i) + i * Math.log(p) + (n - i) * Math.log(1 - p));
  };
  let below = 0;
  for (let i = 0; i < k; i++) below += pmf(i);
  const exactly = pmf(k);
  const atMost = Math.min(1, below + exactly);
  const atLeast = Math.max(0, Math.min(1, 1 - below));
  const c = choose(n, k);
  return {
    exactly,
    atMost,
    atLeast,
    mean: n * p,
    variance: n * p * (1 - p),
    steps: [
      `P(X = k) = C(n, k) · p^k · (1 − p)^(n − k), with n = ${n}, p = ${r6s(p)}, k = ${k}.`,
      `C(${n}, ${k}) = ${big(c)}.`,
      `P(X = ${k}) = ${big(c)} × ${r6s(p)}^${k} × ${r6s(1 - p)}^${n - k} = ${showP(exactly)}.`,
      `P(X ≤ ${k}) adds P(X = 0) up to P(X = ${k}) = ${showP(atMost)}; P(X ≥ ${k}) = 1 − P(X ≤ ${k - 1}) = ${showP(atLeast)}.`,
      `Mean = n·p = ${r4(n * p)}; variance = n·p·(1 − p) = ${r4(n * p * (1 - p))}.`,
    ],
    table: tableAround(k, n, pmf),
  };
}

export function checkPoisson(lambda: number, k: number): string | null {
  if (!Number.isFinite(lambda) || lambda <= 0 || lambda > STAT_LIMITS.lambda) return `The mean λ must be above 0, up to ${STAT_LIMITS.lambda}.`;
  if (!Number.isInteger(k) || k < 0 || k > 2000) return 'k must be a whole number from 0 to 2000.';
  return null;
}

export function poisson(lambda: number, k: number): DiscreteResult {
  const pmf = (i: number) => Math.exp(-lambda + i * Math.log(lambda) - logFact(i));
  let below = 0;
  for (let i = 0; i < k; i++) below += pmf(i);
  const exactly = pmf(k);
  const atMost = Math.min(1, below + exactly);
  const atLeast = Math.max(0, Math.min(1, 1 - below));
  return {
    exactly,
    atMost,
    atLeast,
    mean: lambda,
    variance: lambda,
    steps: [
      `P(X = k) = e^(−λ) · λ^k ÷ k!, with λ = ${r6s(lambda)}, k = ${k}.`,
      `e^(−${r6s(lambda)}) = ${showP(Math.exp(-lambda))}.`,
      `P(X = ${k}) = ${showP(Math.exp(-lambda))} × ${r6s(lambda)}^${k} ÷ ${k}! = ${showP(exactly)}.`,
      `P(X ≤ ${k}) adds P(X = 0) up to P(X = ${k}) = ${showP(atMost)}; P(X ≥ ${k}) = 1 − P(X ≤ ${k - 1}) = ${showP(atLeast)}.`,
      `Mean = variance = λ = ${r6s(lambda)}.`,
    ],
    table: tableAround(k, Math.max(k + 3, Math.ceil(lambda + 4 * Math.sqrt(lambda))), pmf),
  };
}

/** erf by its Taylor series for small |x| and a continued fraction for the tails; accurate to about 1e-12. */
export function erf(x: number): number {
  const ax = Math.abs(x);
  if (ax > 3) {
    let f = 0;
    for (let k = 60; k >= 1; k--) f = k / 2 / (ax + f);
    const erfc = Math.exp(-ax * ax) / Math.sqrt(Math.PI) / (ax + f);
    return x > 0 ? 1 - erfc : erfc - 1;
  }
  let term = ax;
  let sum = ax;
  for (let n = 1; n < 200; n++) {
    term *= (-ax * ax) / n;
    const add = term / (2 * n + 1);
    sum += add;
    if (Math.abs(add) < 1e-17) break;
  }
  const v = (2 / Math.sqrt(Math.PI)) * sum;
  return x < 0 ? -v : v;
}

/** The standard normal cumulative probability Φ(z). */
export const phi = (z: number) => 0.5 * (1 + erf(z / Math.SQRT2));

export function checkNormal(mu: number, sigma: number, a: number | null, b: number | null): string | null {
  if (!Number.isFinite(mu)) return 'The mean μ must be a number.';
  if (!Number.isFinite(sigma) || sigma <= 0) return 'The standard deviation σ must be greater than 0.';
  if (a === null && b === null) return 'Type a lower value, an upper value, or both.';
  if ((a !== null && !Number.isFinite(a)) || (b !== null && !Number.isFinite(b))) return 'The values must be numbers. Leave a box empty for "no limit".';
  if (a !== null && b !== null && a >= b) return 'The lower value must be less than the upper value.';
  return null;
}

export interface NormalResult {
  probability: number;
  /** e.g. "P(60 < X < 80)" */
  label: string;
  steps: string[];
}

/** P(a < X < b) for X ~ N(μ, σ²); a null limit means no limit on that side. */
export function normalProbability(mu: number, sigma: number, a: number | null, b: number | null): NormalResult {
  const z = (x: number) => (x - mu) / sigma;
  const steps = [`Standardise with z = (x − μ) ÷ σ, where μ = ${r6s(mu)} and σ = ${r6s(sigma)}.`];
  const pa = a === null ? 0 : phi(z(a));
  const pb = b === null ? 1 : phi(z(b));
  if (a !== null) steps.push(`x = ${r6s(a)}: z = (${r6s(a)} − ${r6s(mu)}) ÷ ${r6s(sigma)} = ${r4(z(a))}, and Φ(${r4(z(a))}) = ${r4(pa)}.`);
  if (b !== null) steps.push(`x = ${r6s(b)}: z = (${r6s(b)} − ${r6s(mu)}) ÷ ${r6s(sigma)} = ${r4(z(b))}, and Φ(${r4(z(b))}) = ${r4(pb)}.`);
  const probability = Math.max(0, pb - pa);
  let label: string;
  if (a === null) {
    label = `P(X < ${r6s(b!)})`;
    steps.push(`${label} = Φ(${r4(z(b!))}) = ${showP(probability)}.`);
  } else if (b === null) {
    label = `P(X > ${r6s(a)})`;
    steps.push(`${label} = 1 − Φ(${r4(z(a))}) = 1 − ${r4(pa)} = ${showP(probability)}.`);
  } else {
    label = `P(${r6s(a)} < X < ${r6s(b)})`;
    steps.push(`${label} = Φ(${r4(z(b))}) − Φ(${r4(z(a))}) = ${r4(pb)} − ${r4(pa)} = ${showP(probability)}.`);
  }
  return { probability, label, steps };
}

// ---------- Bayes' theorem ----------

export interface Hypothesis {
  name: string;
  /** P(H), as typed: 0.3, 3/10 or 30%. */
  prior: string;
  /** P(E | H), as typed. */
  likelihood: string;
}

export interface BayesResult {
  /** P(E) */
  total: string;
  totalDecimal: number;
  rows: { name: string; prior: string; likelihood: string; joint: string; posterior: string; posteriorDecimal: number }[];
  steps: string[];
}

function probability(text: string): Q | null {
  const t = text.trim();
  const pct = /^(.*)%$/.exec(t);
  const v = parseQ(pct ? pct[1]!.trim() : t);
  if (!v) return null;
  const out = pct ? q(v.n, v.d * 100n) : v;
  return out.n < 0n || out.n > out.d ? null : out;
}

const mul = (a: Q, b: Q) => q(a.n * b.n, a.d * b.d);
const add = (a: Q, b: Q) => q(a.n * b.d + b.n * a.d, a.d * b.d);
const div = (a: Q, b: Q) => q(a.n * b.d, a.d * b.n);
const dec = (a: Q) => Number(a.n) / Number(a.d);

export function bayes(hyps: readonly Hypothesis[]): { result?: BayesResult; error?: string } {
  const used = hyps.filter((h) => h.prior.trim() || h.likelihood.trim());
  if (used.length < 2) return { error: 'Fill in at least two cases, each with its probability and the chance of the evidence in that case.' };
  if (used.length > STAT_LIMITS.hypotheses) return { error: `Use at most ${STAT_LIMITS.hypotheses} cases.` };
  const rows: { name: string; prior: Q; likelihood: Q }[] = [];
  for (let i = 0; i < used.length; i++) {
    const h = used[i]!;
    const name = h.name.trim() || `Case ${i + 1}`;
    const prior = probability(h.prior);
    const likelihood = probability(h.likelihood);
    if (!prior) return { error: `${name}: the probability must be from 0 to 1, written as 0.3, 3/10 or 30%.` };
    if (!likelihood) return { error: `${name}: the chance of the evidence must be from 0 to 1, written as 0.3, 3/10 or 30%.` };
    rows.push({ name, prior, likelihood });
  }
  const priorSum = rows.reduce((s, r) => add(s, r.prior), q(0));
  if (priorSum.n !== priorSum.d) return { error: `The probabilities of the cases must add up to 1, but they add up to ${showQ(priorSum)}${priorSum.d === 1n ? '' : ` (${r4(dec(priorSum))})`}.` };
  const joints = rows.map((r) => mul(r.prior, r.likelihood));
  const total = joints.reduce((s, j) => add(s, j), q(0));
  if (total.n === 0n) return { error: 'The evidence has probability 0 in every case, so it cannot have happened and there is nothing to update.' };
  const out = rows.map((r, i) => {
    const post = div(joints[i]!, total);
    return { name: r.name, prior: showQ(r.prior), likelihood: showQ(r.likelihood), joint: showQ(joints[i]!), posterior: showQ(post), posteriorDecimal: dec(post) };
  });
  return {
    result: {
      total: showQ(total),
      totalDecimal: dec(total),
      rows: out,
      steps: [
        `Total probability of the evidence: P(E) = Σ P(case) × P(E | case) = ${out.map((r) => `${r.prior} × ${r.likelihood}`).join(' + ')} = ${showQ(total)}${total.d === 1n ? '' : ` ≈ ${r4(dec(total))}`}.`,
        ...out.map((r) => `P(${r.name} | E) = P(${r.name}) × P(E | ${r.name}) ÷ P(E) = ${r.joint} ÷ ${showQ(total)} = ${r.posterior}${r.posterior.includes('/') ? ` ≈ ${r4(r.posteriorDecimal)}` : ''}.`),
      ],
    },
  };
}
