/**
 * One-sample z-test for a proportion: p̂ = x/n, the standard error under H₀, the test statistic,
 * critical value, p-value and decision, the normal-approximation check, the exact binomial
 * p-value for comparison, the (1 − α) Wald confidence interval and the sample size needed for a
 * chosen margin of error. Deterministic, no AI.
 */
import { phi } from './statlab';
import { logGammaT } from './ttest';
import type { ZAlpha, ZTail } from './ztest';

export interface PropInput {
  x: number;
  n: number;
  p0: number;
  tail: ZTail;
  alpha: ZAlpha;
  /** Margin of error for the sample-size question, or null to skip it. */
  margin: number | null;
}

export interface PropResult {
  input: PropInput;
  phat: number;
  se0: number;
  z: number;
  critical: number;
  p: number;
  reject: boolean;
  /** np₀ and n(1 − p₀) are both at least 5. */
  approxOk: boolean;
  exactP: number;
  low: number;
  high: number;
  /** Sample size for the margin with p̂ and with the safe guess p = 0.5. */
  sizeWithPhat: number | null;
  sizeSafe: number | null;
  lines: string[];
  answer: string;
}

const TWO: Record<string, number> = { '0.1': 1.645, '0.05': 1.96, '0.01': 2.576 };
const ONE: Record<string, number> = { '0.1': 1.282, '0.05': 1.645, '0.01': 2.326 };

const s4 = (x: number) => (Math.abs(x) < 5e-10 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
export const showProp = s4;
const showP = (p: number) => (p < 0.0001 ? '< 0.0001' : `= ${(Math.round(p * 10000) / 10000).toFixed(4)}`);

const parseNum = (text: string) => {
  const t = text.trim().replace('−', '-').replace(/,/g, '');
  return /^-?(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : NaN;
};

export function parseProp(x: string, n: string, p0: string, margin: string, tail: ZTail, alpha: ZAlpha): { values?: PropInput; error?: string } {
  const nn = parseNum(n);
  if (!Number.isInteger(nn) || nn < 1 || nn > 100_000) return { error: 'Enter the sample size n as a whole number from 1 to 100000.' };
  const xx = parseNum(x);
  if (!Number.isInteger(xx) || xx < 0 || xx > nn) return { error: `Enter the number of successes x as a whole number from 0 to n (${nn}).` };
  let pp = parseNum(p0.replace('%', ''));
  if (p0.includes('%')) pp /= 100;
  if (!Number.isFinite(pp) || pp <= 0 || pp >= 1) return { error: 'Enter the claimed proportion p₀ between 0 and 1 (or as a percentage, like 40%).' };
  let m: number | null = null;
  if (margin.trim()) {
    m = parseNum(margin.replace('%', ''));
    if (margin.includes('%')) m /= 100;
    if (!Number.isFinite(m) || m < 0.001 || m > 0.5) return { error: 'Enter the margin of error between 0.001 and 0.5 (or leave it empty).' };
  }
  return { values: { x: xx, n: nn, p0: pp, tail, alpha, margin: m } };
}

/** P(X = k) for X ~ Binomial(n, p), through log-gamma so large n stays accurate. */
export function propBinomialPmf(n: number, p: number, k: number): number {
  if (k < 0 || k > n) return 0;
  const logC = logGammaT(n + 1) - logGammaT(k + 1) - logGammaT(n - k + 1);
  return Math.exp(logC + k * Math.log(p) + (n - k) * Math.log(1 - p));
}

/** Exact binomial tail probabilities, summed from the far end of each tail. */
function binomialTails(n: number, p: number, x: number): { upper: number; lower: number } {
  let upper = 0;
  for (let k = n; k >= x; k--) upper += propBinomialPmf(n, p, k);
  let lower = 0;
  for (let k = 0; k <= x; k++) lower += propBinomialPmf(n, p, k);
  return { upper: Math.min(1, upper), lower: Math.min(1, lower) };
}

export function solveProp(input: PropInput): PropResult {
  const { x, n, p0, tail, alpha, margin } = input;
  const phat = x / n;
  const se0 = Math.sqrt((p0 * (1 - p0)) / n);
  const z = (phat - p0) / se0;
  const critical = (tail === 'two' ? TWO : ONE)[String(alpha)]!;
  const p = tail === 'two' ? 2 * (1 - phi(Math.abs(z))) : tail === 'greater' ? 1 - phi(z) : phi(z);
  const reject = tail === 'two' ? Math.abs(z) > critical : tail === 'greater' ? z > critical : z < -critical;
  const approxOk = n * p0 >= 5 && n * (1 - p0) >= 5;
  const tails = binomialTails(n, p0, x);
  const exactP = tail === 'greater' ? tails.upper : tail === 'less' ? tails.lower : Math.min(1, 2 * Math.min(tails.upper, tails.lower));
  const zc = TWO[String(alpha)]!;
  const seHat = Math.sqrt((phat * (1 - phat)) / n);
  const low = Math.max(0, phat - zc * seHat);
  const high = Math.min(1, phat + zc * seHat);
  const size = (q: number) => (margin === null ? null : Math.ceil((zc * zc * q * (1 - q)) / (margin * margin) - 1e-9));
  const sizeWithPhat = phat > 0 && phat < 1 ? size(phat) : null;
  const sizeSafe = size(0.5);
  const h1 = tail === 'two' ? '≠' : tail === 'greater' ? '>' : '<';
  const pct = `${alpha * 100}%`;
  const region = tail === 'two' ? `|z| > ${critical}` : tail === 'greater' ? `z > ${critical}` : `z < −${critical}`;
  const lines = [
    `H₀: p = ${s4(p0)} against H₁: p ${h1} ${s4(p0)}, at the ${pct} level. Sample proportion p̂ = ${x}/${n} = ${s4(phat)}`,
    `Standard error under H₀: √(p₀(1 − p₀)/n) = √(${s4(p0)} × ${s4(1 - p0)}/${n}) = ${s4(se0)}`,
    `z = (p̂ − p₀)/SE = (${s4(phat)} − ${s4(p0)})/${s4(se0)} = ${s4(z)}; reject H₀ when ${region}`,
    `p-value ${showP(p)}. ${reject ? `z is in the critical region, so H₀ is rejected at ${pct}` : `z is not in the critical region, so H₀ is not rejected at ${pct} (this does not prove H₀)`}`,
    approxOk
      ? `Normal approximation is reasonable: np₀ = ${s4(n * p0)} and n(1 − p₀) = ${s4(n * (1 - p0))} are both at least 5`
      : `Careful: np₀ = ${s4(n * p0)} and n(1 − p₀) = ${s4(n * (1 - p0))}; one is under 5, so the normal approximation is poor. Trust the exact binomial p-value`,
    `Exact binomial p-value${tail === 'two' ? ' (twice the smaller tail)' : ''} ${showP(exactP)}${exactP < alpha === reject ? ', which gives the same decision' : `, so the exact test would ${exactP < alpha ? 'reject' : 'not reject'} H₀: the two decisions differ`}`,
    `${100 - alpha * 100}% confidence interval for p: p̂ ± ${zc} × √(p̂(1 − p̂)/n) = (${s4(low)}, ${s4(high)})`,
  ];
  if (margin !== null) {
    lines.push(
      `Sample size for a margin of ±${s4(margin)} at ${100 - alpha * 100}%: n = z²p(1 − p)/E² = ${sizeWithPhat !== null ? `${sizeWithPhat} using p̂, ` : ''}${sizeSafe} using the safe guess p = 0.5 (round up)`,
    );
  }
  const answer = `p̂ = ${s4(phat)}, z = ${s4(z)}, p-value ${showP(p)}: ${reject ? 'reject H₀' : 'do not reject H₀'} at ${pct}.`;
  return { input, phat, se0, z, critical, p, reject, approxOk, exactP, low, high, sizeWithPhat, sizeSafe, lines, answer };
}
