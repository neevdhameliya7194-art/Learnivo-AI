/**
 * One-sample z-test for a mean and the matching confidence interval: standard error, test
 * statistic, critical value, p-value and the decision, for two-tailed and one-tailed tests at
 * the 10%, 5% and 1% levels. Deterministic, no AI.
 */
import { phi } from './statlab';

export type ZTail = 'two' | 'greater' | 'less';
export const Z_TAILS: { id: ZTail; name: string; h1: string }[] = [
  { id: 'two', name: 'Two-tailed (μ ≠ μ₀)', h1: '≠' },
  { id: 'greater', name: 'Right-tailed (μ > μ₀)', h1: '>' },
  { id: 'less', name: 'Left-tailed (μ < μ₀)', h1: '<' },
];
export const Z_ALPHAS = [0.1, 0.05, 0.01] as const;
export type ZAlpha = (typeof Z_ALPHAS)[number];

/** Critical values of the standard normal, as printed in tables. */
const TWO: Record<string, number> = { '0.1': 1.645, '0.05': 1.96, '0.01': 2.576 };
const ONE: Record<string, number> = { '0.1': 1.282, '0.05': 1.645, '0.01': 2.326 };

export interface ZInput {
  mean: number;
  mu0: number;
  sigma: number;
  n: number;
  tail: ZTail;
  alpha: ZAlpha;
}

export interface ZResult {
  input: ZInput;
  se: number;
  z: number;
  critical: number;
  p: number;
  reject: boolean;
  /** The (1 − α) confidence interval for the mean. */
  low: number;
  high: number;
  answer: string;
  lines: { id: 'h' | 'se' | 'z' | 'crit' | 'p' | 'decision' | 'ci'; text: string }[];
}

/** Four significant figures, without trailing zeros. */
export const showZ = (x: number): string => {
  if (!Number.isFinite(x)) return '—';
  if (Math.abs(x) < 1e-12) return '0';
  return String(Number(x.toPrecision(4))).replace('-', '−');
};
const showP = (p: number) => (p < 0.0001 ? 'is less than 0.0001' : `= ${(Math.round(p * 10000) / 10000).toFixed(4)}`);

const num = (text: string) => {
  const t = text.trim().replace('−', '-').replace(/,/g, '');
  return /^-?(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : NaN;
};

export function parseZ(meanText: string, mu0Text: string, sigmaText: string, nText: string): { values?: { mean: number; mu0: number; sigma: number; n: number }; error?: string } {
  const fields: [string, string][] = [
    [meanText, 'the sample mean'],
    [mu0Text, 'the claimed mean μ₀'],
    [sigmaText, 'the standard deviation σ'],
    [nText, 'the sample size n'],
  ];
  const v: number[] = [];
  for (const [text, what] of fields) {
    if (text.trim() === '') return { error: `Type ${what}.` };
    const x = num(text);
    if (Number.isNaN(x)) return { error: `"${text.trim()}" is not a number (${what}).` };
    if (Math.abs(x) > 1e9) return { error: `That is too large for ${what}.` };
    v.push(x);
  }
  if (v[2]! <= 0) return { error: 'The standard deviation must be more than 0.' };
  if (!Number.isInteger(v[3]!) || v[3]! < 2) return { error: 'The sample size must be a whole number, 2 or more.' };
  if (v[3]! > 1e7) return { error: 'Use a sample size of 10,000,000 or less.' };
  return { values: { mean: v[0]!, mu0: v[1]!, sigma: v[2]!, n: v[3]! } };
}

export function solveZ(input: ZInput): ZResult {
  const { mean, mu0, sigma, n, tail, alpha } = input;
  const s = showZ;
  const se = sigma / Math.sqrt(n);
  const z = (mean - mu0) / se;
  const critical = (tail === 'two' ? TWO : ONE)[String(alpha)]!;
  const p = tail === 'two' ? 2 * (1 - phi(Math.abs(z))) : tail === 'greater' ? 1 - phi(z) : phi(z);
  const reject = tail === 'two' ? Math.abs(z) > critical : tail === 'greater' ? z > critical : z < -critical;
  const zc = TWO[String(alpha)]!;
  const low = mean - zc * se;
  const high = mean + zc * se;
  const h1 = Z_TAILS.find((t) => t.id === tail)!.h1;
  const pct = `${alpha * 100}%`;
  const region = tail === 'two' ? `|z| > ${critical}` : tail === 'greater' ? `z > ${critical}` : `z < −${critical}`;
  const lines: ZResult['lines'] = [
    { id: 'h', text: `H₀: μ = ${s(mu0)} against H₁: μ ${h1} ${s(mu0)}, at the ${pct} level of significance.` },
    { id: 'se', text: `Standard error: σ/√n = ${s(sigma)}/√${n} = ${s(se)}` },
    { id: 'z', text: `Test statistic: z = (x̄ − μ₀)/(σ/√n) = (${s(mean)} − ${s(mu0)})/${s(se)} = ${s(z)}` },
    { id: 'crit', text: `Critical region for a ${tail === 'two' ? 'two-tailed' : 'one-tailed'} test at ${pct}: reject H₀ when ${region}.` },
    { id: 'p', text: `p-value: ${tail === 'two' ? `2 × P(Z > ${s(Math.abs(z))})` : tail === 'greater' ? `P(Z > ${s(z)})` : `P(Z < ${s(z)})`} ${showP(p)}` },
    {
      id: 'decision',
      text: reject
        ? `z = ${s(z)} is in the critical region, so H₀ is rejected: the sample gives evidence at the ${pct} level that the mean is ${tail === 'two' ? 'not' : tail === 'greater' ? 'more than' : 'less than'} ${s(mu0)}.`
        : `z = ${s(z)} is not in the critical region, so H₀ is not rejected: the sample does not give enough evidence at the ${pct} level that the mean is ${tail === 'two' ? 'different from' : tail === 'greater' ? 'more than' : 'less than'} ${s(mu0)}. This does not prove that H₀ is true.`,
    },
    { id: 'ci', text: `${100 - alpha * 100}% confidence interval for the mean: x̄ ± ${zc} × σ/√n = ${s(mean)} ± ${s(zc * se)} = (${s(low)}, ${s(high)})` },
  ];
  return { input, se, z, critical, p, reject, low, high, answer: `z = ${s(z)}: ${reject ? 'reject H₀' : 'do not reject H₀'} at ${pct}`, lines };
}
