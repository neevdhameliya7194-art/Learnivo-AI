/**
 * Three more distributions beside the binomial, Poisson and normal of the probability lab:
 * geometric (the trial of the first success), hypergeometric (successes in a sample drawn without
 * replacement) and exponential (waiting time at a constant rate). For each: P(X = a), P(X ≤ a),
 * P(X ≥ a) or P(a ≤ X ≤ b) with the working, the mean and the variance. Deterministic, no AI.
 */

export type MoreDistKind = 'geometric' | 'hypergeometric' | 'exponential';
export type MoreDistQuery = 'eq' | 'le' | 'ge' | 'between';

export const MORE_DIST_LIMITS = { maxN: 50, maxLambda: 1000, maxA: 1000 } as const;

export interface MoreDistText {
  kind: MoreDistKind;
  /** Geometric: probability of success p. */
  p: string;
  /** Hypergeometric: population N, successes in it K, sample size n. */
  N: string;
  K: string;
  n: string;
  /** Exponential: rate λ. */
  lambda: string;
  query: MoreDistQuery;
  a: string;
  b: string;
}

export interface MoreDistInput {
  kind: MoreDistKind;
  p: number;
  N: number;
  K: number;
  n: number;
  lambda: number;
  query: MoreDistQuery;
  a: number;
  b: number;
}

export interface MoreDistBar {
  k: number;
  prob: number;
  inRange: boolean;
}

export interface MoreDistResult {
  input: MoreDistInput;
  prob: number;
  mean: number;
  variance: number;
  /** Discrete: bars over the support shown; empty for the exponential. */
  bars: MoreDistBar[];
  /** Exponential: the x range drawn. */
  xMax: number;
  /** Symbolic statement, such as P(X ≤ 3). */
  event: string;
  lines: string[];
  answer: string;
}

const s4 = (x: number) => (Math.abs(x) < 5e-10 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
/** A probability: 4 significant figures, scientific below 0.0001. */
export const showMoreDistP = (x: number) => (x !== 0 && Math.abs(x) < 1e-4 ? x.toExponential(3).replace('-', '−') : s4(x));

/** C(n, k) as an exact integer for n ≤ 50 (below 2^53). */
export function moreDistChoose(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  let c = 1;
  for (let i = 1; i <= Math.min(k, n - k); i++) c = (c * (n - Math.min(k, n - k) + i)) / i;
  return Math.round(c);
}

function num(t: string): number {
  const x = t.trim().replace(/−/g, '-');
  return x === '' ? NaN : Number(x);
}

const NAMES: Record<MoreDistKind, string> = { geometric: 'geometric', hypergeometric: 'hypergeometric', exponential: 'exponential' };

export function parseMoreDist(t: MoreDistText): { values?: MoreDistInput; error?: string } {
  const v: MoreDistInput = { kind: t.kind, p: 0, N: 0, K: 0, n: 0, lambda: 0, query: t.query, a: 0, b: 0 };
  if (t.kind === 'geometric') {
    v.p = num(t.p);
    if (!Number.isFinite(v.p) || v.p <= 0 || v.p > 1) return { error: 'p must be a probability above 0 and at most 1.' };
  } else if (t.kind === 'hypergeometric') {
    v.N = num(t.N);
    if (!Number.isInteger(v.N) || v.N < 1 || v.N > MORE_DIST_LIMITS.maxN) return { error: `N, the population, must be a whole number from 1 to ${MORE_DIST_LIMITS.maxN}.` };
    v.K = num(t.K);
    if (!Number.isInteger(v.K) || v.K < 0 || v.K > v.N) return { error: 'K, the successes in the population, must be a whole number from 0 to N.' };
    v.n = num(t.n);
    if (!Number.isInteger(v.n) || v.n < 1 || v.n > v.N) return { error: 'n, the sample size, must be a whole number from 1 to N.' };
  } else {
    v.lambda = num(t.lambda);
    if (!Number.isFinite(v.lambda) || v.lambda <= 0 || v.lambda > MORE_DIST_LIMITS.maxLambda) return { error: `λ must be a rate above 0 and at most ${MORE_DIST_LIMITS.maxLambda}.` };
    if (t.query === 'eq') return { error: 'For a continuous distribution P(X = a) is 0; choose ≤, ≥ or between.' };
  }
  const discrete = t.kind !== 'exponential';
  const okA = (x: number) => (discrete ? Number.isInteger(x) && x >= 0 && x <= MORE_DIST_LIMITS.maxA : Number.isFinite(x) && x >= 0 && x <= 1e6);
  const what = discrete ? `a whole number from 0 to ${MORE_DIST_LIMITS.maxA}` : 'a number from 0 to 1000000';
  v.a = num(t.a);
  if (!okA(v.a)) return { error: `a must be ${what}.` };
  if (t.query === 'between') {
    v.b = num(t.b);
    if (!okA(v.b)) return { error: `b must be ${what}.` };
    if (v.b < v.a) return { error: 'b must not be less than a.' };
  }
  return { values: v };
}

function inRange(x: number, q: MoreDistQuery, a: number, b: number) {
  return q === 'eq' ? x === a : q === 'le' ? x <= a : q === 'ge' ? x >= a : x >= a && x <= b;
}

export function solveMoreDist(input: MoreDistInput): MoreDistResult {
  const { kind, p, N, K, n, lambda, query: q, a, b } = input;
  const event = q === 'eq' ? `P(X = ${s4(a)})` : q === 'le' ? `P(X ≤ ${s4(a)})` : q === 'ge' ? `P(X ≥ ${s4(a)})` : `P(${s4(a)} ≤ X ≤ ${s4(b)})`;
  const lines: string[] = [];
  let prob = 0;
  let mean = 0;
  let variance = 0;
  let bars: MoreDistBar[] = [];
  let xMax = 0;
  let params = '';

  if (kind === 'geometric') {
    const qq = 1 - p;
    params = `p = ${s4(p)}`;
    mean = 1 / p;
    variance = qq / (p * p);
    const pk = (k: number) => (k < 1 ? 0 : qq ** (k - 1) * p);
    const cdf = (k: number) => (k < 1 ? 0 : 1 - qq ** k);
    lines.push(`X is the trial of the first success: P(X = k) = (1 − p)^(k − 1) × p for k = 1, 2, 3, …, with 1 − p = ${s4(qq)}.`);
    if (q === 'eq') {
      prob = pk(a);
      lines.push(a < 1 ? `X is at least 1, so ${event} = 0.` : `${event} = ${s4(qq)}^${a - 1} × ${s4(p)} = ${showMoreDistP(prob)}`);
    } else if (q === 'le') {
      prob = cdf(a);
      lines.push(a < 1 ? `X is at least 1, so ${event} = 0.` : `${event} = 1 − (1 − p)^${a} = 1 − ${s4(qq)}^${a} = ${showMoreDistP(prob)} (the first ${a} trials are not all failures)`);
    } else if (q === 'ge') {
      prob = 1 - cdf(a - 1);
      lines.push(a <= 1 ? `X is always at least 1, so ${event} = 1.` : `${event} = (1 − p)^${a - 1} = ${s4(qq)}^${a - 1} = ${showMoreDistP(prob)} (the first ${a - 1} trials all fail)`);
    } else {
      prob = Math.max(0, cdf(b) - cdf(a - 1));
      lines.push(`${event} = P(X ≤ ${b}) − P(X ≤ ${Math.max(0, a - 1)}) = ${showMoreDistP(cdf(b))} − ${showMoreDistP(cdf(a - 1))} = ${showMoreDistP(prob)}`);
    }
    lines.push(`Mean = 1 ÷ p = ${s4(mean)}; variance = (1 − p) ÷ p² = ${s4(variance)}.`);
    lines.push('Memoryless: P(X > s + t | X > s) = P(X > t), past failures do not change the wait still to come.');
    let top = Math.max(q === 'between' ? b : a, 1) + 2;
    while (top < 30 && cdf(top) < 0.99) top++;
    top = Math.min(Math.max(top, 6), 30);
    bars = Array.from({ length: top }, (_, i) => ({ k: i + 1, prob: pk(i + 1), inRange: inRange(i + 1, q, a, b) }));
  } else if (kind === 'hypergeometric') {
    params = `N = ${N}, K = ${K}, n = ${n}`;
    const total = moreDistChoose(N, n);
    const lo = Math.max(0, n - (N - K));
    const hi = Math.min(n, K);
    const pk = (k: number) => (k < lo || k > hi ? 0 : (moreDistChoose(K, k) * moreDistChoose(N - K, n - k)) / total);
    mean = (n * K) / N;
    variance = N > 1 ? n * (K / N) * (1 - K / N) * ((N - n) / (N - 1)) : 0;
    lines.push(`X counts successes in ${n} drawn without replacement from ${N} items, ${K} of them successes: P(X = k) = C(${K}, k) × C(${N - K}, ${n} − k) ÷ C(${N}, ${n}), for k = ${lo} to ${hi}.`);
    const ks: number[] = [];
    for (let k = lo; k <= hi; k++) if (inRange(k, q, a, b)) ks.push(k);
    for (const k of ks) {
      const c1 = moreDistChoose(K, k);
      const c2 = moreDistChoose(N - K, n - k);
      lines.push(`P(X = ${k}) = C(${K}, ${k}) × C(${N - K}, ${n - k}) ÷ C(${N}, ${n}) = ${c1} × ${c2} ÷ ${total} = ${showMoreDistP(pk(k))}`);
    }
    prob = ks.reduce((s, k) => s + pk(k), 0);
    if (!ks.length) lines.push(`No value from ${lo} to ${hi} is in the event, so ${event} = 0.`);
    else if (ks.length > 1) lines.push(`${event} = ${ks.map((k) => showMoreDistP(pk(k))).join(' + ')} = ${showMoreDistP(prob)}`);
    lines.push(`Mean = n × K ÷ N = ${s4(mean)}; variance = n(K/N)(1 − K/N)(N − n)/(N − 1) = ${s4(variance)}.`);
    bars = Array.from({ length: hi - lo + 1 }, (_, i) => ({ k: lo + i, prob: pk(lo + i), inRange: inRange(lo + i, q, a, b) }));
  } else {
    params = `λ = ${s4(lambda)}`;
    mean = 1 / lambda;
    variance = 1 / (lambda * lambda);
    const sf = (x: number) => Math.exp(-lambda * x);
    lines.push(`X is the waiting time at rate λ = ${s4(lambda)}: density λe^(−λx) for x ≥ 0, and P(X > x) = e^(−λx).`);
    if (q === 'le') {
      prob = 1 - sf(a);
      lines.push(`${event} = 1 − e^(−${s4(lambda)} × ${s4(a)}) = 1 − ${showMoreDistP(sf(a))} = ${showMoreDistP(prob)}`);
    } else if (q === 'ge') {
      prob = sf(a);
      lines.push(`${event} = e^(−${s4(lambda)} × ${s4(a)}) = ${showMoreDistP(prob)}`);
    } else {
      prob = sf(a) - sf(b);
      lines.push(`${event} = e^(−${s4(lambda)} × ${s4(a)}) − e^(−${s4(lambda)} × ${s4(b)}) = ${showMoreDistP(sf(a))} − ${showMoreDistP(sf(b))} = ${showMoreDistP(prob)}`);
    }
    lines.push(`Mean = 1 ÷ λ = ${s4(mean)}; variance = 1 ÷ λ² = ${s4(variance)}; median = ln 2 ÷ λ = ${s4(Math.LN2 / lambda)}.`);
    lines.push('Memoryless: P(X > s + t | X > s) = P(X > t), the time already waited does not change the wait still to come.');
    xMax = Math.max(5 / lambda, (q === 'between' ? b : a) * 1.25);
  }
  const answer = `${event} = ${showMoreDistP(prob)} for the ${NAMES[kind]} distribution with ${params}; mean ${s4(mean)}, variance ${s4(variance)}.`;
  return { input, prob, mean, variance, bars, xMax, event, lines, answer };
}
