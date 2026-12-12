/**
 * Fitting a binomial or Poisson distribution to a frequency table x = 0, 1, 2, …:
 * the mean of the data gives p = x̄/n or λ = x̄, the model gives a probability and an expected
 * frequency N·P(x) for each class, and a chi-square goodness-of-fit test (classes pooled until
 * every expected frequency is at least 5, one degree of freedom lost for the estimated
 * parameter) says whether the model fits. Deterministic, no AI.
 */
import { CHI_ALPHAS, chiCritical, chiTail, type ChiAlpha } from './chisq';

export const DIST_FIT_MODELS = ['binomial', 'poisson'] as const;
export type DistFitModel = (typeof DIST_FIT_MODELS)[number];
export const DIST_FIT_LIMITS = { minClasses: 2, maxClasses: 12, maxCount: 1e6 } as const;
export const DIST_FIT_ALPHAS = CHI_ALPHAS;

export interface DistFitInput {
  /** Frequencies of x = 0, 1, 2, … */
  freq: number[];
  model: DistFitModel;
  alpha: ChiAlpha;
}

export interface DistFitClass {
  x: number;
  /** "3", or "≥ 4" for the last Poisson class, which takes the whole tail. */
  label: string;
  observed: number;
  prob: number;
  expected: number;
}

export interface DistFitGroup {
  label: string;
  observed: number;
  expected: number;
  /** (O − E)²/E */
  part: number;
}

export interface DistFitResult {
  input: DistFitInput;
  total: number;
  mean: number;
  /** Variance of the data, dividing by N. */
  variance: number;
  /** Number of trials (binomial only): the largest x. */
  n?: number;
  /** p for the binomial, λ for the Poisson. */
  param: number;
  /** Variance of the fitted model: npq or λ. */
  modelVariance: number;
  classes: DistFitClass[];
  groups: DistFitGroup[];
  /** False when pooling leaves too few groups for any degree of freedom. */
  testable: boolean;
  chi: number;
  df: number;
  critical: number;
  p: number;
  fits: boolean;
  answer: string;
  lines: string[];
}

/** Four significant figures, with a true minus sign. */
export const showDistFit = (x: number): string => {
  if (!Number.isFinite(x)) return '—';
  if (Math.abs(x) < 1e-12) return '0';
  return String(Number(x.toPrecision(4))).replace('-', '−');
};

export function parseDistFit(freqText: string, model: DistFitModel, alpha: ChiAlpha): { values?: DistFitInput; error?: string } {
  const parts = freqText.split(/[\s,;]+/).filter(Boolean);
  if (!parts.length) return { error: 'Type the frequencies for x = 0, 1, 2, … such as 109 65 22 3 1.' };
  const freq: number[] = [];
  for (const p of parts) {
    if (!/^\d+$/.test(p)) return { error: `"${p}" is not a whole number of 0 or more. Frequencies are counts.` };
    const v = Number(p);
    if (v > DIST_FIT_LIMITS.maxCount) return { error: 'Use frequencies of 1,000,000 or less.' };
    freq.push(v);
  }
  if (freq.length < DIST_FIT_LIMITS.minClasses || freq.length > DIST_FIT_LIMITS.maxClasses) return { error: `Give 2 to 12 frequencies (x = 0 up to x = 11).` };
  const total = freq.reduce((a, b) => a + b, 0);
  if (total === 0) return { error: 'The frequencies add up to 0. At least one observation is needed.' };
  const name = model === 'binomial' ? 'p' : 'λ';
  if (freq.every((f, x) => x === 0 || f === 0)) return { error: `Every observation is at x = 0, so the fitted ${name} would be 0. The data need some spread to fit a model.` };
  if (model === 'binomial' && freq.every((f, x) => x === freq.length - 1 || f === 0)) return { error: `Every observation is at x = n = ${freq.length - 1}, so the fitted p would be 1. The data need some spread to fit a model.` };
  return { values: { freq, model, alpha } };
}

function binomialProbs(n: number, p: number): number[] {
  // P(0) = qⁿ, then P(x + 1) = P(x) · (n − x)/(x + 1) · p/q.
  const out = new Array<number>(n + 1).fill(0);
  let c = 1;
  for (let x = 0; x <= n; x++) {
    out[x] = c * p ** x * (1 - p) ** (n - x);
    c = (c * (n - x)) / (x + 1);
  }
  return out;
}

function poissonProbs(lambda: number, k: number): number[] {
  const out: number[] = [];
  let term = Math.exp(-lambda);
  for (let x = 0; x < k - 1; x++) {
    out.push(term);
    term = (term * lambda) / (x + 1);
  }
  // The last class is the tail x ≥ k − 1, so the probabilities add up to 1.
  out.push(Math.max(0, 1 - out.reduce((a, b) => a + b, 0)));
  return out;
}

/** Join neighbouring classes from the left until each group expects at least 5; a short last group joins the one before. */
function pool(classes: DistFitClass[]): { from: number; to: number; observed: number; expected: number }[] {
  const groups: { from: number; to: number; observed: number; expected: number }[] = [];
  let cur: { from: number; to: number; observed: number; expected: number } | null = null;
  for (const [i, c] of classes.entries()) {
    if (!cur) cur = { from: i, to: i, observed: 0, expected: 0 };
    cur.to = i;
    cur.observed += c.observed;
    cur.expected += c.expected;
    if (cur.expected >= 5 - 1e-9) {
      groups.push(cur);
      cur = null;
    }
  }
  if (cur) {
    const prev = groups.pop();
    groups.push(prev ? { from: prev.from, to: cur.to, observed: prev.observed + cur.observed, expected: prev.expected + cur.expected } : cur);
  }
  return groups;
}

export function solveDistFit(input: DistFitInput): DistFitResult {
  const { freq, model, alpha } = input;
  const k = freq.length;
  const total = freq.reduce((a, b) => a + b, 0);
  const mean = freq.reduce((a, f, x) => a + f * x, 0) / total;
  const variance = freq.reduce((a, f, x) => a + f * (x - mean) ** 2, 0) / total;
  const n = model === 'binomial' ? k - 1 : undefined;
  const param = model === 'binomial' ? mean / n! : mean;
  const probs = model === 'binomial' ? binomialProbs(n!, param) : poissonProbs(param, k);
  const modelVariance = model === 'binomial' ? n! * param * (1 - param) : param;
  const classes: DistFitClass[] = freq.map((f, x) => ({
    x,
    label: model === 'poisson' && x === k - 1 ? `≥ ${x}` : String(x),
    observed: f,
    prob: probs[x]!,
    expected: total * probs[x]!,
  }));
  const raw = pool(classes);
  const groups: DistFitGroup[] = raw.map((g) => {
    const last = classes[g.to]!;
    const label = g.from === 0 && g.to === k - 1 ? 'all x' : g.from === g.to ? last.label : model === 'poisson' && g.to === k - 1 ? `≥ ${g.from}` : `${g.from}–${g.to}`;
    return { label, observed: g.observed, expected: g.expected, part: (g.observed - g.expected) ** 2 / g.expected };
  });
  const df = groups.length - 2;
  const testable = df >= 1;
  const chi = groups.reduce((a, g) => a + g.part, 0);
  const critical = testable ? chiCritical(df, alpha) : NaN;
  const p = testable ? chiTail(chi, df) : NaN;
  const fits = testable && chi <= critical;
  const pct = `${alpha * 100}%`;
  const name = model === 'binomial' ? 'Binomial' : 'Poisson';
  const paramText = model === 'binomial' ? `n = ${n}, p = ${showDistFit(param)}` : `λ = ${showDistFit(param)}`;
  const answer = testable
    ? `${name} fit with ${paramText}: χ² = ${showDistFit(chi)} on ${df} degree${df === 1 ? '' : 's'} of freedom ${fits ? 'is not above' : 'is above'} the ${pct} critical value ${showDistFit(critical)}, so the ${model === 'binomial' ? 'binomial' : 'Poisson'} model ${fits ? 'fits the data' : 'does not fit the data'}.`
    : `${name} fit with ${paramText}. After pooling classes so each expects at least 5, only ${groups.length} group${groups.length === 1 ? ' is' : 's are'} left, too few for a chi-square test (degrees of freedom = groups − 2).`;
  const lines: string[] = [];
  lines.push(`N = Σf = ${total}, x̄ = Σfx / N = ${showDistFit(mean)}, and the variance of the data is ${showDistFit(variance)}.`);
  if (model === 'binomial') {
    lines.push(`n = ${n} (the largest x), so p = x̄ / n = ${showDistFit(mean)} / ${n} = ${showDistFit(param)} and q = 1 − p = ${showDistFit(1 - param)}.`);
    lines.push(`P(x) = C(${n}, x) pˣ q^(${n} − x); expected frequency = N · P(x). Each next one is the last × (n − x)/(x + 1) × p/q.`);
    lines.push(`The model's variance npq = ${showDistFit(modelVariance)} against ${showDistFit(variance)} in the data.`);
  } else {
    lines.push(`λ = x̄ = ${showDistFit(param)}, so P(x) = e^(−λ) λˣ / x!, and each next one is the last × λ/(x + 1). The last class takes all of x ≥ ${k - 1}.`);
    lines.push(`A Poisson model has variance equal to its mean: λ = ${showDistFit(param)} against ${showDistFit(variance)} in the data.`);
  }
  if (groups.length < classes.length) lines.push(`Classes pooled so every expected frequency is at least 5: ${groups.map((g) => g.label).join(', ')}.`);
  if (testable) {
    lines.push(`χ² = Σ(O − E)²/E = ${groups.map((g) => showDistFit(g.part)).join(' + ')} = ${showDistFit(chi)}.`);
    lines.push(`Degrees of freedom = ${groups.length} groups − 1 − 1 estimated parameter = ${df}. Critical value at ${pct}: ${showDistFit(critical)}; p-value = ${p < 0.0001 ? 'less than 0.0001' : p.toFixed(4)}.`);
  }
  return { input, total, mean, variance, n, param, modelVariance, classes, groups, testable, chi, df, critical, p, fits, answer, lines };
}
