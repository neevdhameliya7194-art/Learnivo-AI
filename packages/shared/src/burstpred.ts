/**
 * Predicting the next CPU burst for shortest-job-first by exponential averaging:
 *   τ(n+1) = α·t(n) + (1 − α)·τ(n)
 * where t(n) is the length of burst n and τ(n) the prediction made for it. Unrolled,
 *   τ(n+1) = α·t(n) + (1 − α)α·t(n−1) + … + (1 − α)^n·α·t(1) + (1 − α)^(n+1)·τ(1)
 * so older bursts count less and less. α = 0 ignores history; α = 1 trusts only the last burst.
 * Deterministic, no AI.
 */

export const BURSTPRED_LIMITS = { maxBursts: 20, maxValue: 10_000 } as const;

export interface BurstPredInput {
  alpha: number;
  /** The first guess τ(1), before any burst has been seen. */
  tau0: number;
  /** Measured burst lengths t(1), t(2), … */
  bursts: number[];
}

export interface BurstPredRow {
  n: number;
  /** Prediction made before burst n ran. */
  tau: number;
  /** The burst that actually happened. */
  t: number;
  /** t − τ. */
  error: number;
  /** The prediction for the next burst, α·t + (1 − α)·τ. */
  next: number;
}

export interface BurstPredWeight {
  /** 'τ(1)' or 't(k)'. */
  label: string;
  value: number;
  weight: number;
}

export interface BurstPredResult {
  input: BurstPredInput;
  rows: BurstPredRow[];
  /** τ(n+1), the prediction for the burst after the last one. */
  nextPrediction: number;
  /** Mean of |t − τ| over all bursts. */
  mae: number;
  /** Weights of every burst and of τ(1) in the next prediction (they sum to 1). */
  weights: BurstPredWeight[];
  /** Mean absolute error for α = 0, 0.1, …, 1. */
  sweep: { alpha: number; mae: number }[];
  bestAlpha: number;
  bestMae: number;
  answer: string;
}

export function fmtBurstPred(v: number): string {
  if (Math.abs(v) < 1e-9) return '0';
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

export function parseBurstPred(alphaText: string, tau0Text: string, burstsText: string): { values?: BurstPredInput; error?: string } {
  const lim = BURSTPRED_LIMITS;
  const a = alphaText.trim();
  const alpha = a === '' ? NaN : Number(a);
  if (!Number.isFinite(alpha) || alpha < 0 || alpha > 1) return { error: 'α is a number from 0 to 1, such as 0.5.' };
  const t0 = tau0Text.trim();
  const tau0 = t0 === '' ? NaN : Number(t0);
  if (!Number.isFinite(tau0) || tau0 < 0 || tau0 > lim.maxValue) return { error: `The first guess τ(1) is a number of milliseconds from 0 to ${lim.maxValue}.` };
  const parts = burstsText
    .split(/[\s,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (!parts.length) return { error: 'Type the measured burst lengths, such as 6 4 6 4 13 13 13.' };
  if (parts.length > lim.maxBursts) return { error: `Use at most ${lim.maxBursts} bursts.` };
  const bursts: number[] = [];
  for (const p of parts) {
    const v = Number(p);
    if (!Number.isFinite(v) || v <= 0 || v > lim.maxValue) return { error: `"${p}" is not a burst length. Each burst is a number of milliseconds above 0 and at most ${lim.maxValue}.` };
    bursts.push(v);
  }
  return { values: { alpha, tau0, bursts } };
}

/** The predictions τ(1) … τ(n+1) for the given α. */
export function burstPredictions(alpha: number, tau0: number, bursts: readonly number[]): number[] {
  const out = [tau0];
  let tau = tau0;
  for (const t of bursts) {
    tau = alpha * t + (1 - alpha) * tau;
    out.push(tau);
  }
  return out;
}

function maeFor(alpha: number, tau0: number, bursts: readonly number[]): number {
  const p = burstPredictions(alpha, tau0, bursts);
  let s = 0;
  bursts.forEach((t, i) => (s += Math.abs(t - p[i]!)));
  return s / bursts.length;
}

export function solveBurstPred(input: BurstPredInput): BurstPredResult {
  const { alpha, tau0, bursts } = input;
  const f = fmtBurstPred;
  const preds = burstPredictions(alpha, tau0, bursts);
  const rows: BurstPredRow[] = bursts.map((t, i) => ({ n: i + 1, tau: preds[i]!, t, error: t - preds[i]!, next: preds[i + 1]! }));
  const nextPrediction = preds[bursts.length]!;
  const mae = maeFor(alpha, tau0, bursts);
  const n = bursts.length;
  const weights: BurstPredWeight[] = [];
  for (let k = n; k >= 1; k--) weights.push({ label: `t(${k})`, value: bursts[k - 1]!, weight: alpha * Math.pow(1 - alpha, n - k) });
  weights.push({ label: 'τ(1)', value: tau0, weight: Math.pow(1 - alpha, n) });
  const sweep: { alpha: number; mae: number }[] = [];
  for (let k = 0; k <= 10; k++) sweep.push({ alpha: k / 10, mae: maeFor(k / 10, tau0, bursts) });
  let best = sweep[0]!;
  for (const s of sweep) if (s.mae < best.mae - 1e-12) best = s;
  const lastT = bursts[n - 1]!;
  const lastTau = preds[n - 1]!;
  const how =
    alpha === 0
      ? `α = 0 ignores every burst, so every prediction stays at τ(1) = ${f(tau0)} ms.`
      : alpha === 1
        ? `α = 1 trusts only the last burst, so the next prediction is simply t(${n}) = ${f(lastT)} ms.`
        : `τ(${n + 1}) = α·t(${n}) + (1 − α)·τ(${n}) = ${f(alpha)} × ${f(lastT)} + ${f(1 - alpha)} × ${f(lastTau)} = ${f(nextPrediction)} ms.`;
  const answer =
    `With α = ${f(alpha)} and a first guess τ(1) = ${f(tau0)} ms, the next CPU burst is predicted to be ${f(nextPrediction)} ms. ` +
    `${how} Over the ${n} measured burst${n === 1 ? '' : 's'} the mean absolute error is ${f(mae)} ms; ` +
    `of α = 0, 0.1, …, 1 the smallest error, ${f(best.mae)} ms, comes with α = ${f(best.alpha)}.`;
  return { input, rows, nextPrediction, mae, weights, sweep, bestAlpha: best.alpha, bestMae: best.mae, answer };
}
