/**
 * Chi-square goodness-of-fit test: expected counts from equal shares or a given ratio, each
 * category's contribution, the test statistic, degrees of freedom, critical value, p-value
 * and the decision. Deterministic, no AI.
 */

export const CHI_ALPHAS = [0.1, 0.05, 0.01] as const;
export type ChiAlpha = (typeof CHI_ALPHAS)[number];
export const CHI_LIMITS = { minCategories: 2, maxCategories: 12, maxCount: 1e6 } as const;

/** Upper critical values of χ² as printed in the usual tables, for 1 to 11 degrees of freedom. */
const CRITICAL: Record<ChiAlpha, number[]> = {
  0.1: [2.706, 4.605, 6.251, 7.779, 9.236, 10.645, 12.017, 13.362, 14.684, 15.987, 17.275],
  0.05: [3.841, 5.991, 7.815, 9.488, 11.07, 12.592, 14.067, 15.507, 16.919, 18.307, 19.675],
  0.01: [6.635, 9.21, 11.345, 13.277, 15.086, 16.812, 18.475, 20.09, 21.666, 23.209, 24.725],
};

export const chiCritical = (df: number, alpha: ChiAlpha): number => CRITICAL[alpha][df - 1]!;

export interface ChiInput {
  observed: number[];
  /** Shares of the total, in any units; undefined for equal shares. */
  ratio?: number[];
  alpha: ChiAlpha;
}

export interface ChiResult {
  input: ChiInput;
  total: number;
  expected: number[];
  /** (O − E)²/E for each category. */
  parts: number[];
  chi: number;
  df: number;
  critical: number;
  p: number;
  reject: boolean;
  /** True when an expected count is below 5, where the test is not reliable. */
  small: boolean;
  answer: string;
  lines: { id: 'h' | 'expected' | 'stat' | 'df' | 'crit' | 'p' | 'decision' | 'small'; text: string }[];
}

/** Four significant figures. */
export const showChi = (x: number): string => {
  if (!Number.isFinite(x)) return '—';
  if (Math.abs(x) < 1e-12) return '0';
  return String(Number(x.toPrecision(4))).replace('-', '−');
};

const showP = (p: number) => (p < 0.0001 ? 'is less than 0.0001' : `= ${(Math.round(p * 10000) / 10000).toFixed(4)}`);

function lnGamma(x: number): number {
  const c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.001208650973866179, -0.000005395239384953];
  let y = x;
  let tmp = x + 5.5;
  tmp -= (x + 0.5) * Math.log(tmp);
  let ser = 1.000000000190015;
  for (const cj of c) ser += cj / ++y;
  return -tmp + Math.log((2.5066282746310005 * ser) / x);
}

/** Upper tail of the chi-square distribution: P(χ² > x) with df degrees of freedom. */
export function chiTail(x: number, df: number): number {
  if (x <= 0) return 1;
  const a = df / 2;
  const z = x / 2;
  if (z < a + 1) {
    // Series for the lower incomplete gamma function.
    let term = 1 / a;
    let sum = term;
    for (let n = 1; n < 500; n++) {
      term *= z / (a + n);
      sum += term;
      if (Math.abs(term) < Math.abs(sum) * 1e-14) break;
    }
    return Math.max(0, 1 - sum * Math.exp(-z + a * Math.log(z) - lnGamma(a)));
  }
  // Continued fraction for the upper incomplete gamma function (modified Lentz).
  const tiny = 1e-300;
  let b = z + 1 - a;
  let c = 1 / tiny;
  let d = 1 / b;
  let h = d;
  for (let i = 1; i < 500; i++) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b;
    if (Math.abs(d) < tiny) d = tiny;
    c = b + an / c;
    if (Math.abs(c) < tiny) c = tiny;
    d = 1 / d;
    const delta = d * c;
    h *= delta;
    if (Math.abs(delta - 1) < 1e-14) break;
  }
  return Math.min(1, Math.exp(-z + a * Math.log(z) - lnGamma(a)) * h);
}

function parseList(text: string, name: string, whole: boolean): { values?: number[]; error?: string } {
  const parts = text.replace(/:/g, ' ').split(/[\s,;]+/).filter(Boolean);
  const values: number[] = [];
  for (const p of parts) {
    if (!/^(\d+\.?\d*|\.\d+)$/.test(p)) return { error: `${name}: "${p}" is not a number of 0 or more.` };
    const v = Number(p);
    if (whole && !Number.isInteger(v)) return { error: `${name}: ${p} is not a whole number. Observed values are counts.` };
    if (v > CHI_LIMITS.maxCount) return { error: `${name}: use values of 1,000,000 or less.` };
    values.push(v);
  }
  return { values };
}

export function parseChi(observedText: string, ratioText: string, alpha: ChiAlpha): { values?: ChiInput; error?: string } {
  if (observedText.trim() === '') return { error: 'Type the observed counts, such as 18 22 20 for three categories.' };
  const observed = parseList(observedText, 'Observed', true);
  if (observed.error) return { error: observed.error };
  const k = observed.values!.length;
  if (k < CHI_LIMITS.minCategories) return { error: 'Type at least 2 observed counts: one for each category.' };
  if (k > CHI_LIMITS.maxCategories) return { error: `Use ${CHI_LIMITS.maxCategories} categories or fewer.` };
  if (observed.values!.reduce((a, b) => a + b, 0) === 0) return { error: 'The observed counts cannot all be 0.' };
  let ratio: number[] | undefined;
  if (ratioText.trim() !== '') {
    const r = parseList(ratioText, 'Expected ratio', false);
    if (r.error) return { error: r.error };
    if (r.values!.length !== k) return { error: `The expected ratio has ${r.values!.length} value${r.values!.length === 1 ? '' : 's'}, but there are ${k} observed counts.` };
    if (r.values!.some((v) => v === 0)) return { error: 'Every expected share must be more than 0: a category that is never expected cannot be tested.' };
    ratio = r.values!;
  }
  return { values: { observed: observed.values!, ratio, alpha } };
}

export function solveChi(input: ChiInput): ChiResult {
  const { observed, ratio, alpha } = input;
  const n = showChi;
  const k = observed.length;
  const total = observed.reduce((a, b) => a + b, 0);
  const shares = ratio ?? new Array<number>(k).fill(1);
  const shareSum = shares.reduce((a, b) => a + b, 0);
  const expected = shares.map((s) => (total * s) / shareSum);
  const parts = observed.map((o, i) => (o - expected[i]!) ** 2 / expected[i]!);
  const chi = parts.reduce((a, b) => a + b, 0);
  const df = k - 1;
  const critical = chiCritical(df, alpha);
  const p = chiTail(chi, df);
  const reject = chi > critical;
  const small = expected.some((e) => e < 5);
  const pct = `${alpha * 100}%`;
  const lines: ChiResult['lines'] = [
    { id: 'h', text: ratio ? `H₀: the categories occur in the ratio ${ratio.map(n).join(' : ')}. H₁: they do not.` : 'H₀: every category is equally likely. H₁: they are not all equally likely.' },
    {
      id: 'expected',
      text: ratio
        ? `Expected counts: total ${n(total)} shared in the ratio ${ratio.map(n).join(' : ')} gives E = ${expected.map(n).join(', ')}`
        : `Expected counts: total ${n(total)} ÷ ${k} categories gives E = ${n(expected[0]!)} for each`,
    },
    { id: 'stat', text: `Test statistic: χ² = Σ(O − E)²/E = ${parts.map(n).join(' + ')} = ${n(chi)}` },
    { id: 'df', text: `Degrees of freedom: categories − 1 = ${k} − 1 = ${df}` },
    { id: 'crit', text: `Critical value at ${pct} with ${df} degree${df === 1 ? '' : 's'} of freedom: ${critical}. Reject H₀ when χ² is larger.` },
    { id: 'p', text: `p-value: P(χ² > ${n(chi)}) ${showP(p)}` },
    {
      id: 'decision',
      text: reject
        ? `χ² = ${n(chi)} is more than ${critical}, so H₀ is rejected: at the ${pct} level the counts do not fit the expected pattern.`
        : `χ² = ${n(chi)} is not more than ${critical}, so H₀ is not rejected: at the ${pct} level the counts are consistent with the expected pattern. This does not prove the pattern is true.`,
    },
  ];
  if (small) lines.push({ id: 'small', text: 'Warning: an expected count is below 5. The chi-square test is not reliable here; combine small categories or collect more data.' });
  return { input, total, expected, parts, chi, df, critical, p, reject, small, answer: `χ² = ${n(chi)}: ${reject ? 'reject H₀' : 'do not reject H₀'} at ${pct}`, lines };
}
