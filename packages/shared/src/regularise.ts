/**
 * Ridge (L2) and lasso (L1) regularisation of a straight-line fit y = w·x + b.
 * With x̄, ȳ the means, Sxx = Σ(x − x̄)² and Sxy = Σ(x − x̄)(y − ȳ):
 *   least squares  minimises Σ(y − b − wx)²            →  w = Sxy/Sxx
 *   ridge          minimises Σ(y − b − wx)² + λw²      →  w = Sxy/(Sxx + λ)
 *   lasso          minimises Σ(y − b − wx)² + λ|w|     →  w = sign(Sxy)·max(|Sxy| − λ/2, 0)/Sxx
 * The intercept is not penalised, so b = ȳ − w·x̄ in every case.
 * Deterministic, no AI.
 */

export const REGULARISE_LIMITS = { minPoints: 3, maxPoints: 10, maxValue: 1000, maxLambda: 10000 } as const;

export interface RegulariseInput {
  xs: number[];
  ys: number[];
  lambda: number;
}

export interface RegulariseFit {
  slope: number;
  intercept: number;
  /** Sum of squared errors of this line on the points. */
  sse: number;
  /** The line as text, such as y = 1.1x + 0.9. */
  line: string;
}

export interface RegulariseResult {
  input: RegulariseInput;
  n: number;
  meanX: number;
  meanY: number;
  sxx: number;
  sxy: number;
  syy: number;
  ols: RegulariseFit;
  ridge: RegulariseFit;
  lasso: RegulariseFit;
  /** The smallest λ at which lasso makes the slope exactly 0: 2|Sxy|. */
  lassoZeroAt: number;
  lassoIsZero: boolean;
  steps: string[];
  answer: string;
}

/** Rounding noise such as 0.30000000000000004 removed. */
function tidy(v: number): number {
  const r = Number(v.toFixed(9));
  return r === 0 ? 0 : r;
}

/** 4 significant figures with a proper minus sign. */
export function regulariseShow(v: number): string {
  const t = tidy(v);
  const n = Number.isInteger(t) ? t : Number(t.toPrecision(4));
  return String(n).replace('-', '−');
}

/** A line as text: y = 1.1x + 0.9, y = −2x − 3, y = 4.2 when the slope is 0. */
export function regulariseLine(slope: number, intercept: number): string {
  const w = tidy(slope);
  const b = tidy(intercept);
  if (w === 0) return `y = ${regulariseShow(b)}`;
  const wx = `${w === 1 ? '' : w === -1 ? '−' : regulariseShow(w)}x`;
  if (b === 0) return `y = ${wx}`;
  return `y = ${wx} ${b < 0 ? '−' : '+'} ${regulariseShow(Math.abs(b))}`;
}

const NUMBER = /^[-−]?(\d+\.?\d*|\.\d+)$/;

function list(text: string, name: string): { values?: number[]; error?: string } {
  const L = REGULARISE_LIMITS;
  const tokens = text
    .split(/[\s,;]+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 0);
  const values: number[] = [];
  for (const t of tokens) {
    if (!NUMBER.test(t)) return { error: `"${t}" in the ${name} values is not a number. Use numbers such as 3, −1.5 or 0.25.` };
    const v = Number(t.replace('−', '-'));
    if (Math.abs(v) > L.maxValue) return { error: `Keep every ${name} value between −${L.maxValue} and ${L.maxValue}.` };
    values.push(v === 0 ? 0 : v);
  }
  return { values };
}

export function parseRegularise(xText: string, yText: string, lambdaText: string): { values?: RegulariseInput; error?: string } {
  const L = REGULARISE_LIMITS;
  const x = list(xText, 'x');
  if (x.error) return { error: x.error };
  const y = list(yText, 'y');
  if (y.error) return { error: y.error };
  const xs = x.values!;
  const ys = y.values!;
  if (xs.length < L.minPoints || xs.length > L.maxPoints) return { error: `Type ${L.minPoints} to ${L.maxPoints} x values separated by spaces, such as 1 2 3 4 5.` };
  if (ys.length !== xs.length) return { error: `There are ${xs.length} x values but ${ys.length} y ${ys.length === 1 ? 'value' : 'values'}. Every point needs one of each.` };
  if (xs.every((v) => v === xs[0])) return { error: 'All the x values are equal, so no slope can be fitted. Use at least two different x values.' };
  const lt = lambdaText.trim();
  const lambda = Number(lt.replace('−', '-'));
  if (!NUMBER.test(lt) || lambda < 0 || lambda > L.maxLambda) return { error: `Type the penalty λ as a number from 0 to ${L.maxLambda}, such as 4 or 0.5.` };
  return { values: { xs, ys, lambda: lambda === 0 ? 0 : lambda } };
}

export function solveRegularise(input: RegulariseInput): RegulariseResult {
  const { xs, ys, lambda } = input;
  const n = xs.length;
  const meanX = xs.reduce((s, v) => s + v, 0) / n;
  const meanY = ys.reduce((s, v) => s + v, 0) / n;
  const sxx = tidy(xs.reduce((s, v) => s + (v - meanX) ** 2, 0));
  const sxy = tidy(xs.reduce((s, v, i) => s + (v - meanX) * (ys[i]! - meanY), 0));
  const syy = tidy(ys.reduce((s, v) => s + (v - meanY) ** 2, 0));
  const fit = (w: number): RegulariseFit => {
    const slope = tidy(w);
    const intercept = tidy(meanY - slope * meanX);
    return { slope, intercept, sse: tidy(Math.max(0, syy - 2 * slope * sxy + slope * slope * sxx)), line: regulariseLine(slope, intercept) };
  };
  const ols = fit(sxy / sxx);
  const ridge = fit(sxy / (sxx + lambda));
  const shrunk = Math.max(Math.abs(sxy) - lambda / 2, 0);
  const lasso = fit((Math.sign(sxy) * shrunk) / sxx);
  const lassoZeroAt = tidy(2 * Math.abs(sxy));
  const lassoIsZero = lasso.slope === 0;
  const show = regulariseShow;
  const absSxy = show(Math.abs(sxy));
  const steps = [
    `Means: x̄ = ${show(meanX)}, ȳ = ${show(meanY)} (${n} points).`,
    `Sxx = Σ(x − x̄)² = ${show(sxx)}; Sxy = Σ(x − x̄)(y − ȳ) = ${show(sxy)}.`,
    `Least squares: w = Sxy/Sxx = ${show(sxy)}/${show(sxx)} = ${show(ols.slope)}; b = ȳ − w·x̄ = ${show(ols.intercept)}; squared error ${show(ols.sse)}.`,
    `Ridge: w = Sxy/(Sxx + λ) = ${show(sxy)}/${show(sxx + lambda)} = ${show(ridge.slope)}; b = ${show(ridge.intercept)}; squared error ${show(ridge.sse)}.`,
    `Lasso: w = sign(Sxy) × max(|Sxy| − λ/2, 0)/Sxx = ${sxy < 0 ? '−' : ''}max(${absSxy} − ${show(lambda / 2)}, 0)/${show(sxx)} = ${show(lasso.slope)}; b = ${show(lasso.intercept)}; squared error ${show(lasso.sse)}.`,
    sxy === 0
      ? 'The least-squares slope is already 0, so there is nothing to shrink.'
      : `Shrinkage: ridge keeps ${show((ridge.slope / ols.slope) * 100)}% of the least-squares slope and lasso keeps ${show((lasso.slope / ols.slope) * 100)}%. Lasso reaches exactly 0 at λ = 2|Sxy| = ${show(lassoZeroAt)}; ridge never does.`,
  ];
  let answer: string;
  if (sxy === 0) answer = `The least-squares slope is already 0 (x and y do not rise or fall together), so no penalty changes it: all three lines are ${ols.line}.`;
  else if (lambda === 0) answer = `With λ = 0 there is no penalty, so ridge and lasso both give the least-squares line ${ols.line}. Lasso would switch this feature off completely once λ reaches ${show(lassoZeroAt)}.`;
  else if (lassoIsZero) answer = `With λ = ${show(lambda)} the least-squares slope ${show(ols.slope)} shrinks to ${show(ridge.slope)} under ridge (L2) and to exactly 0 under lasso (L1), which switches the feature off because λ is at least 2|Sxy| = ${show(lassoZeroAt)}. Lines: least squares ${ols.line}; ridge ${ridge.line}; lasso ${lasso.line}.`;
  else answer = `With λ = ${show(lambda)} the least-squares slope ${show(ols.slope)} shrinks to ${show(ridge.slope)} under ridge (L2) and to ${show(lasso.slope)} under lasso (L1). Lines: least squares ${ols.line}; ridge ${ridge.line}; lasso ${lasso.line}. Lasso would switch this feature off completely once λ reaches ${show(lassoZeroAt)}.`;
  return { input, n, meanX, meanY, sxx, sxy, syy, ols, ridge, lasso, lassoZeroAt, lassoIsZero, steps, answer };
}
