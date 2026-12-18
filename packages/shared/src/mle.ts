/**
 * Maximum likelihood estimation for one parameter of a common model, from a sample:
 * - Bernoulli (0/1 data): p̂ = x̄, ℓ(p) = k ln p + (n − k) ln(1 − p), SE = √(p̂(1 − p̂)/n);
 * - Poisson (counts): λ̂ = x̄, ℓ(λ) = Σx ln λ − nλ − Σ ln x!, SE = √(λ̂/n);
 * - exponential (waiting times): λ̂ = 1/x̄, ℓ(λ) = n ln λ − λΣx, SE = λ̂/√n;
 * - normal (mean, with σ at its MLE): μ̂ = x̄, σ̂² = Σ(x − x̄)²/n (divides by n, not n − 1), SE = σ̂/√n;
 * - uniform on [0, θ]: θ̂ = max x, ℓ(θ) = −n ln θ for θ ≥ max x (the likelihood has no zero
 *   derivative; it is largest at the edge of the allowed range, so no SE formula applies).
 * SE comes from the Fisher information; θ̂ ± 1.96 SE is the approximate (Wald) 95% interval.
 * Deterministic, no AI.
 */

export const MLE_LIMITS = { maxValues: 200, maxValue: 1e6 } as const;

export type MleModel = 'bernoulli' | 'poisson' | 'exponential' | 'normal' | 'uniform';

export const MLE_MODEL_LABEL: Record<MleModel, string> = {
  bernoulli: 'Bernoulli p',
  poisson: 'Poisson λ',
  exponential: 'Exponential λ',
  normal: 'Normal μ (and σ)',
  uniform: 'Uniform on [0, θ]',
};

const PARAM: Record<MleModel, string> = { bernoulli: 'p', poisson: 'λ', exponential: 'λ', normal: 'μ', uniform: 'θ' };

export interface MleInput {
  model: MleModel;
  xs: number[];
}

export interface MleResult {
  input: MleInput;
  param: string;
  n: number;
  sum: number;
  mean: number;
  estimate: number;
  /** For the normal model, σ̂ (divide by n) and s (divide by n − 1). */
  sigma?: number;
  s?: number;
  logLik: number;
  /** Standard error from the Fisher information (none for the uniform model). */
  se: number | null;
  ci: [number, number] | null;
  /** The range of the parameter to plot. */
  range: [number, number];
  formula: string;
  answer: string;
}

export const mleSig = (v: number) => {
  if (Math.abs(v) < 1e-9) return '0';
  return Number(v.toPrecision(4)).toString().replace('-', '−');
};

const lnFact = (k: number) => {
  let s = 0;
  for (let i = 2; i <= k; i++) s += Math.log(i);
  return s;
};

/** The log-likelihood of the sample at parameter value t (σ fixed at its MLE for the normal model). */
export function mleLogLik(model: MleModel, xs: readonly number[], t: number, sigma = 1): number {
  const n = xs.length;
  const sum = xs.reduce((a, b) => a + b, 0);
  switch (model) {
    case 'bernoulli': {
      if (t < 0 || t > 1) return -Infinity;
      const k = sum;
      const a = k === 0 ? 0 : k * Math.log(t);
      const b = n - k === 0 ? 0 : (n - k) * Math.log(1 - t);
      return a + b;
    }
    case 'poisson': {
      if (t < 0) return -Infinity;
      const facts = xs.reduce((a, x) => a + lnFact(x), 0);
      return (sum === 0 ? 0 : sum * Math.log(t)) - n * t - facts;
    }
    case 'exponential':
      return t <= 0 ? -Infinity : n * Math.log(t) - t * sum;
    case 'normal': {
      const ss = xs.reduce((a, x) => a + (x - t) ** 2, 0);
      return (-n / 2) * Math.log(2 * Math.PI * sigma * sigma) - ss / (2 * sigma * sigma);
    }
    case 'uniform': {
      const max = Math.max(...xs);
      return t < max || t <= 0 ? -Infinity : -n * Math.log(t);
    }
  }
}

const num = (t: string) => Number(t.trim().replace(/[−–]/g, '-'));

export function parseMle(model: MleModel, dataText: string): { values?: MleInput; error?: string } {
  const words = dataText
    .split(/[\s,;]+/)
    .map((w) => w.trim())
    .filter(Boolean);
  if (!words.length) return { error: 'Type the sample, such as 2 0 3 1 4.' };
  if (words.length > MLE_LIMITS.maxValues) return { error: `Use at most ${MLE_LIMITS.maxValues} values.` };
  const xs: number[] = [];
  for (const w of words) {
    const x = num(w);
    if (!Number.isFinite(x) || Math.abs(x) > MLE_LIMITS.maxValue) return { error: `"${w.slice(0, 12)}" is not a number this lab can use.` };
    xs.push(x);
  }
  if (model === 'bernoulli' && xs.some((x) => x !== 0 && x !== 1)) return { error: 'Bernoulli data are 0 (failure) or 1 (success).' };
  if (model === 'poisson' && xs.some((x) => x < 0 || !Number.isInteger(x))) return { error: 'Poisson data are counts: whole numbers 0, 1, 2, …' };
  if (model === 'poisson' && xs.some((x) => x > 1000)) return { error: 'Keep Poisson counts at most 1000.' };
  if (model === 'exponential' && xs.some((x) => x <= 0)) return { error: 'Exponential data are waiting times, so every value must be above 0.' };
  if (model === 'uniform' && xs.some((x) => x < 0)) return { error: 'Data from a uniform distribution on [0, θ] cannot be negative.' };
  if (model === 'uniform' && xs.every((x) => x === 0)) return { error: 'At least one value must be above 0 to estimate θ.' };
  if (model === 'normal' && xs.length < 2) return { error: 'The normal model needs at least 2 values to estimate σ.' };
  if (model === 'normal' && xs.every((x) => x === xs[0])) return { error: 'All the values are the same, so the MLE of σ would be 0. Use data that vary.' };
  return { values: { model, xs } };
}

export function solveMle(input: MleInput): MleResult {
  const { model, xs } = input;
  const n = xs.length;
  const sum = xs.reduce((a, b) => a + b, 0);
  const mean = sum / n;
  const param = PARAM[model];
  let estimate: number;
  let se: number | null;
  let sigma: number | undefined;
  let s: number | undefined;
  let range: [number, number];
  let formula: string;
  switch (model) {
    case 'bernoulli':
      estimate = mean;
      se = Math.sqrt((estimate * (1 - estimate)) / n);
      range = [0, 1];
      formula = `dℓ/dp = k/p − (n − k)/(1 − p) = 0 gives the MLE p = k/n = ${mleSig(sum)}/${n}.`;
      break;
    case 'poisson':
      estimate = mean;
      se = Math.sqrt(estimate / n);
      range = [estimate / 20, Math.max(estimate * 2.2, estimate + 3)];
      formula = `dℓ/dλ = Σx/λ − n = 0 gives the MLE λ = Σx/n = ${mleSig(sum)}/${n}.`;
      break;
    case 'exponential':
      estimate = 1 / mean;
      se = estimate / Math.sqrt(n);
      range = [estimate / 10, estimate * 3];
      formula = `dℓ/dλ = n/λ − Σx = 0 gives the MLE λ = n/Σx = ${n}/${mleSig(sum)}.`;
      break;
    case 'normal': {
      estimate = mean;
      const ss = xs.reduce((a, x) => a + (x - mean) ** 2, 0);
      sigma = Math.sqrt(ss / n);
      s = Math.sqrt(ss / (n - 1));
      se = sigma / Math.sqrt(n);
      const half = Math.max(4 * se, sigma);
      range = [estimate - half, estimate + half];
      formula = `dℓ/dμ = Σ(x − μ)/σ² = 0 gives the MLE μ = x̄ = ${mleSig(sum)}/${n}; dℓ/dσ = 0 gives σ² = Σ(x − x̄)²/n.`;
      break;
    }
    case 'uniform': {
      estimate = Math.max(...xs);
      se = null;
      range = [estimate * 0.5, estimate * 2];
      formula = `L(θ) = 1/θⁿ for θ ≥ max x and 0 below it; it only falls as θ grows, so the MLE is θ = max x.`;
      break;
    }
  }
  const logLik = mleLogLik(model, xs, estimate, sigma);
  const ci: [number, number] | null = se === null ? null : [estimate - 1.96 * se, estimate + 1.96 * se];
  const what = model === 'normal' ? `the MLEs are μ = ${mleSig(estimate)} and σ = ${mleSig(sigma!)}` : `the MLE is ${param} = ${mleSig(estimate)}`;
  const answer =
    `${MLE_MODEL_LABEL[model]} from ${n} value${n === 1 ? '' : 's'}: ${what}, log-likelihood ${mleSig(logLik)}. ` +
    (se === null || ci === null
      ? 'The likelihood has no turning point here, so there is no standard-error formula.'
      : se === 0
        ? 'The standard error is 0 because the estimate sits on the edge of its range; the usual interval does not apply.'
        : `Standard error ${mleSig(se)}, so an approximate 95% interval is ${mleSig(ci[0])} to ${mleSig(ci[1])}.`);
  return { input, param, n, sum, mean, estimate, sigma, s, logLik, se, ci, range, formula, answer };
}
