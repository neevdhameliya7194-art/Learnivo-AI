/**
 * Student's t-test: one-sample (from x̄, s and n), two independent samples with pooled
 * variance or Welch's unequal variances, and paired samples from the two lists of data.
 * Standard error, t, degrees of freedom, critical value, p-value, decision and the matching
 * confidence interval. The t distribution comes from the regularised incomplete beta
 * function, so critical values and p-values work for any degrees of freedom, including
 * Welch's fractional ones. Deterministic, no AI.
 */

export type TKind = 'one' | 'pooled' | 'welch' | 'paired';
export const T_KINDS: { id: TKind; name: string }[] = [
  { id: 'one', name: 'One sample' },
  { id: 'pooled', name: 'Two samples, pooled' },
  { id: 'welch', name: 'Two samples, Welch' },
  { id: 'paired', name: 'Paired' },
];
export type TTail = 'two' | 'greater' | 'less';
export const T_TAILS: { id: TTail; name: string; h1: string }[] = [
  { id: 'two', name: 'Two-tailed (≠)', h1: '≠' },
  { id: 'greater', name: 'Right-tailed (>)', h1: '>' },
  { id: 'less', name: 'Left-tailed (<)', h1: '<' },
];
export const T_ALPHAS = [0.1, 0.05, 0.01] as const;
export type TAlpha = (typeof T_ALPHAS)[number];
export const T_LIMITS = { maxN: 1e6, maxPairs: 60 } as const;

export interface TInput {
  kind: TKind;
  /** Sample 1 (one-sample and two-sample tests). */
  mean1: number;
  sd1: number;
  n1: number;
  /** Sample 2 (two-sample tests). */
  mean2: number;
  sd2: number;
  n2: number;
  /** The claimed mean, or the claimed difference μ₁ − μ₂ or μ_d. */
  mu0: number;
  /** Paired test: the first and second measurement of each subject. */
  first: number[];
  second: number[];
  tail: TTail;
  alpha: TAlpha;
}

export interface TResult {
  input: TInput;
  /** Paired: the differences second − first. */
  diffs: number[];
  /** The estimate being tested: x̄, x̄₁ − x̄₂ or d̄. */
  estimate: number;
  se: number;
  df: number;
  t: number;
  critical: number;
  p: number;
  reject: boolean;
  /** Two-sided (1 − α) confidence interval for the mean or the difference. */
  low: number;
  high: number;
  /** The critical value used by the interval, t(α/2, df). */
  tHalf: number;
  /** Pooled standard deviation (pooled test only). */
  sp?: number;
  answer: string;
  lines: { id: 'h' | 'data' | 'pool' | 'se' | 't' | 'df' | 'crit' | 'p' | 'decision' | 'ci'; text: string }[];
}

/** Four significant figures, without trailing zeros, with a true minus sign. */
export const showT = (x: number): string => {
  if (!Number.isFinite(x)) return '—';
  if (Math.abs(x) < 1e-12) return '0';
  return String(Number(x.toPrecision(4))).replace('-', '−');
};
const showP = (p: number) => (p < 0.0001 ? 'is less than 0.0001' : `= ${(Math.round(p * 10000) / 10000).toFixed(4)}`);

/** ln Γ(x) for x > 0 (Lanczos, g = 7). */
export function logGammaT(x: number): number {
  const g = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - logGammaT(1 - x);
  const z = x - 1;
  let a = g[0]!;
  const t = z + 7.5;
  for (let i = 1; i < 9; i++) a += g[i]! / (z + i);
  return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(a);
}

/** Continued fraction for the incomplete beta function (modified Lentz). */
function betaFraction(a: number, b: number, x: number): number {
  const tiny = 1e-300;
  let c = 1;
  let d = 1 - ((a + b) * x) / (a + 1);
  if (Math.abs(d) < tiny) d = tiny;
  d = 1 / d;
  let h = d;
  for (let m = 1; m <= 300; m++) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((a + m2 - 1) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < tiny) d = tiny;
    c = 1 + aa / c;
    if (Math.abs(c) < tiny) c = tiny;
    d = 1 / d;
    h *= d * c;
    aa = (-(a + m) * (a + b + m) * x) / ((a + m2) * (a + m2 + 1));
    d = 1 + aa * d;
    if (Math.abs(d) < tiny) d = tiny;
    c = 1 + aa / c;
    if (Math.abs(c) < tiny) c = tiny;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < 1e-15) break;
  }
  return h;
}

/** The regularised incomplete beta function I_x(a, b). */
export function incompleteBetaT(x: number, a: number, b: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const front = Math.exp(logGammaT(a + b) - logGammaT(a) - logGammaT(b) + a * Math.log(x) + b * Math.log(1 - x));
  return x < (a + 1) / (a + b + 2) ? (front * betaFraction(a, b, x)) / a : 1 - (front * betaFraction(b, a, 1 - x)) / b;
}

/** P(T > t) for Student's t with df degrees of freedom. */
export function tUpper(t: number, df: number): number {
  const tail = 0.5 * incompleteBetaT(df / (df + t * t), df / 2, 0.5);
  return t >= 0 ? tail : 1 - tail;
}

/** The density of Student's t. */
export function tDensity(t: number, df: number): number {
  return Math.exp(logGammaT((df + 1) / 2) - logGammaT(df / 2) - 0.5 * Math.log(df * Math.PI) - ((df + 1) / 2) * Math.log(1 + (t * t) / df));
}

/** The value with P(T > t) = upper, by bisection. */
export function tQuantileUpper(upper: number, df: number): number {
  let lo = 0;
  let hi = 1;
  while (tUpper(hi, df) > upper) hi *= 2;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    if (tUpper(mid, df) > upper) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

const num = (text: string) => {
  const t = text.trim().replace(/−/g, '-').replace(/,/g, '');
  return /^-?(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : NaN;
};

export interface TFields {
  mean1: string;
  sd1: string;
  n1: string;
  mean2: string;
  sd2: string;
  n2: string;
  mu0: string;
  first: string;
  second: string;
}

type TValues = Omit<TInput, 'tail' | 'alpha'>;

function list(text: string, what: string): { values?: number[]; error?: string } {
  const parts = text.split(/[\s,;]+/).filter(Boolean);
  if (parts.length === 0) return { error: `Type ${what}, separated by spaces.` };
  const values: number[] = [];
  for (const p of parts) {
    const x = num(p);
    if (Number.isNaN(x)) return { error: `"${p}" is not a number (${what}).` };
    if (Math.abs(x) > 1e9) return { error: `${p} is too large (${what}).` };
    values.push(x);
  }
  return { values };
}

export function parseT(kind: TKind, f: TFields): { values?: TValues; error?: string } {
  const read = (text: string, what: string): number | string => {
    if (text.trim() === '') return `Type ${what}.`;
    const x = num(text);
    if (Number.isNaN(x)) return `"${text.trim()}" is not a number (${what}).`;
    if (Math.abs(x) > 1e9) return `That is too large for ${what}.`;
    return x;
  };
  const twoSample = kind === 'pooled' || kind === 'welch';
  const mu0 = read(f.mu0, kind === 'one' ? 'the claimed mean μ₀' : 'the claimed difference (usually 0)');
  if (typeof mu0 === 'string') return { error: mu0 };
  if (kind === 'paired') {
    const a = list(f.first, 'the first measurements');
    if (a.error) return { error: a.error };
    const b = list(f.second, 'the second measurements');
    if (b.error) return { error: b.error };
    const first = a.values!;
    const second = b.values!;
    if (first.length !== second.length) return { error: `Each subject needs two measurements: there are ${first.length} first and ${second.length} second values.` };
    if (first.length < 2) return { error: 'A paired test needs at least 2 pairs.' };
    if (first.length > T_LIMITS.maxPairs) return { error: `Use at most ${T_LIMITS.maxPairs} pairs.` };
    const d = second.map((x, i) => x - first[i]!);
    if (d.every((x) => Math.abs(x - d[0]!) < 1e-12)) return { error: 'All the differences are the same, so their standard deviation is 0 and t cannot be found.' };
    return { values: { kind, mean1: 0, sd1: 0, n1: first.length, mean2: 0, sd2: 0, n2: 0, mu0, first, second } };
  }
  const fields: [string, string][] = [
    [f.mean1, twoSample ? 'the mean of sample 1' : 'the sample mean x̄'],
    [f.sd1, twoSample ? 'the standard deviation of sample 1' : 'the sample standard deviation s'],
    [f.n1, twoSample ? 'the size of sample 1' : 'the sample size n'],
  ];
  if (twoSample) fields.push([f.mean2, 'the mean of sample 2'], [f.sd2, 'the standard deviation of sample 2'], [f.n2, 'the size of sample 2']);
  const v: number[] = [];
  for (const [text, what] of fields) {
    const x = read(text, what);
    if (typeof x === 'string') return { error: x };
    v.push(x);
  }
  const checkSd = (sd: number, which: string) => (sd <= 0 ? `The standard deviation${which} must be more than 0.` : null);
  const checkN = (n: number, which: string) => (!Number.isInteger(n) || n < 2 ? `The size${which} must be a whole number, 2 or more.` : n > T_LIMITS.maxN ? `Use a sample size of ${T_LIMITS.maxN.toLocaleString('en-US')} or less.` : null);
  const e = checkSd(v[1]!, twoSample ? ' of sample 1' : '') ?? checkN(v[2]!, twoSample ? ' of sample 1' : ' of the sample') ?? (twoSample ? (checkSd(v[4]!, ' of sample 2') ?? checkN(v[5]!, ' of sample 2')) : null);
  if (e) return { error: e };
  return { values: { kind, mean1: v[0]!, sd1: v[1]!, n1: v[2]!, mean2: twoSample ? v[3]! : 0, sd2: twoSample ? v[4]! : 0, n2: twoSample ? v[5]! : 0, mu0, first: [], second: [] } };
}

export function solveT(input: TInput): TResult {
  const { kind, mu0, tail, alpha } = input;
  const s = showT;
  const lines: TResult['lines'] = [];
  const param = kind === 'one' ? 'μ' : kind === 'paired' ? 'μ_d' : 'μ₁ − μ₂';
  const h1 = T_TAILS.find((x) => x.id === tail)!.h1;
  const pct = `${Math.round(alpha * 100)}%`;
  lines.push({ id: 'h', text: `H₀: ${param} = ${s(mu0)} against H₁: ${param} ${h1} ${s(mu0)}, at the ${pct} level of significance.` });

  let diffs: number[] = [];
  let estimate: number;
  let se: number;
  let df: number;
  let sp: number | undefined;
  if (kind === 'one' || kind === 'paired') {
    let mean = input.mean1;
    let sd = input.sd1;
    const n = input.n1;
    if (kind === 'paired') {
      diffs = input.second.map((x, i) => x - input.first[i]!);
      mean = diffs.reduce((a, b) => a + b, 0) / n;
      sd = Math.sqrt(diffs.reduce((a, d) => a + (d - mean) ** 2, 0) / (n - 1));
      lines.push({ id: 'data', text: `Differences d = second − first: ${diffs.map(s).join(', ')}. Mean d̄ = ${s(mean)}, standard deviation s_d = √(Σ(d − d̄)²/(n − 1)) = ${s(sd)}` });
    }
    estimate = mean;
    se = sd / Math.sqrt(n);
    df = n - 1;
    const sym = kind === 'paired' ? 's_d' : 's';
    lines.push({ id: 'se', text: `Standard error: ${sym}/√n = ${s(sd)}/√${n} = ${s(se)}` });
    lines.push({ id: 't', text: `t = (${kind === 'paired' ? 'd̄' : 'x̄'} − ${kind === 'paired' ? 'μ_d' : 'μ₀'})/SE = (${s(mean)} − ${s(mu0)})/${s(se)} = ${s((mean - mu0) / se)}` });
    lines.push({ id: 'df', text: `Degrees of freedom: n − 1 = ${df}` });
  } else {
    const { mean1, sd1, n1, mean2, sd2, n2 } = input;
    estimate = mean1 - mean2;
    if (kind === 'pooled') {
      const sp2 = ((n1 - 1) * sd1 * sd1 + (n2 - 1) * sd2 * sd2) / (n1 + n2 - 2);
      sp = Math.sqrt(sp2);
      se = sp * Math.sqrt(1 / n1 + 1 / n2);
      df = n1 + n2 - 2;
      lines.push({ id: 'pool', text: `Pooled variance: s_p² = ((n₁ − 1)s₁² + (n₂ − 1)s₂²)/(n₁ + n₂ − 2) = (${n1 - 1} × ${s(sd1 * sd1)} + ${n2 - 1} × ${s(sd2 * sd2)})/${df} = ${s(sp2)}, so s_p = ${s(sp)}` });
      lines.push({ id: 'se', text: `Standard error: s_p·√(1/n₁ + 1/n₂) = ${s(sp)} × √(1/${n1} + 1/${n2}) = ${s(se)}` });
    } else {
      const a = (sd1 * sd1) / n1;
      const b = (sd2 * sd2) / n2;
      se = Math.sqrt(a + b);
      df = (a + b) ** 2 / ((a * a) / (n1 - 1) + (b * b) / (n2 - 1));
      lines.push({ id: 'se', text: `Standard error: √(s₁²/n₁ + s₂²/n₂) = √(${s(a)} + ${s(b)}) = ${s(se)}` });
    }
    lines.push({ id: 't', text: `t = ((x̄₁ − x̄₂) − (${s(mu0)}))/SE = (${s(mean1)} − ${s(mean2)} − ${s(mu0)})/${s(se)} = ${s((estimate - mu0) / se)}` });
    lines.push({
      id: 'df',
      text: kind === 'pooled' ? `Degrees of freedom: n₁ + n₂ − 2 = ${df}` : `Degrees of freedom (Welch–Satterthwaite): (s₁²/n₁ + s₂²/n₂)² / [(s₁²/n₁)²/(n₁ − 1) + (s₂²/n₂)²/(n₂ − 1)] = ${s(df)}`,
    });
  }
  const t = (estimate - mu0) / se;
  const critical = tQuantileUpper(tail === 'two' ? alpha / 2 : alpha, df);
  const tHalf = tQuantileUpper(alpha / 2, df);
  const up = tUpper(Math.abs(t), df);
  const p = tail === 'two' ? Math.min(1, 2 * up) : tail === 'greater' ? tUpper(t, df) : 1 - tUpper(t, df);
  const reject = tail === 'two' ? Math.abs(t) > critical : tail === 'greater' ? t > critical : t < -critical;
  const dfText = Number.isInteger(df) ? String(df) : s(df);
  const cs = s(critical);
  const region = tail === 'two' ? `|t| > ${cs}` : tail === 'greater' ? `t > ${cs}` : `t < −${cs}`;
  lines.push({ id: 'crit', text: `Critical value t(${tail === 'two' ? `${alpha / 2}` : `${alpha}`}, ${dfText} df) = ${cs}: reject H₀ when ${region}.` });
  lines.push({ id: 'p', text: `p-value: ${tail === 'two' ? `2 × P(T > ${s(Math.abs(t))})` : tail === 'greater' ? `P(T > ${s(t)})` : `P(T < ${s(t)})`} with ${dfText} df ${showP(p)}` });
  const what = kind === 'one' ? 'the mean' : kind === 'paired' ? 'the mean difference' : 'the difference of the means';
  lines.push({
    id: 'decision',
    text: reject
      ? `t = ${s(t)} is in the critical region, so H₀ is rejected: the data give evidence at the ${pct} level that ${what} is ${tail === 'two' ? 'not' : tail === 'greater' ? 'more than' : 'less than'} ${s(mu0)}.`
      : `t = ${s(t)} is not in the critical region, so H₀ is not rejected: the data do not give enough evidence at the ${pct} level that ${what} is ${tail === 'two' ? 'different from' : tail === 'greater' ? 'more than' : 'less than'} ${s(mu0)}. This does not prove that H₀ is true.`,
  });
  const low = estimate - tHalf * se;
  const high = estimate + tHalf * se;
  const estName = kind === 'one' ? 'x̄' : kind === 'paired' ? 'd̄' : '(x̄₁ − x̄₂)';
  lines.push({ id: 'ci', text: `${100 - Math.round(alpha * 100)}% confidence interval for ${what}: ${estName} ± ${s(tHalf)} × SE = ${s(estimate)} ± ${s(tHalf * se)} = (${s(low)}, ${s(high)})` });
  return {
    input,
    diffs,
    estimate,
    se,
    df,
    t,
    critical,
    p,
    reject,
    low,
    high,
    tHalf,
    ...(sp === undefined ? {} : { sp }),
    answer: `t = ${s(t)} with ${dfText} df: ${reject ? 'reject H₀' : 'do not reject H₀'} at ${pct}`,
    lines,
  };
}
