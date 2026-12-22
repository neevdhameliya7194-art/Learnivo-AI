/**
 * Acceptance sampling by attributes: a single sampling plan (sample n, accept on c or fewer
 * defectives), its operating characteristic curve, the two risks, average outgoing quality and
 * total inspection. Binomial model. Deterministic, no AI.
 */

export const ACC_SAMP_LIMITS = { maxLot: 1e6, maxSample: 2000, maxC: 50 } as const;
/** The usual targets for the two risks when a plan is chosen. */
export const ACC_SAMP_TARGET = { alpha: 0.05, beta: 0.1 } as const;

export interface AccSampInput {
  lot: number;
  n: number;
  c: number;
  /** Acceptable quality level and lot tolerance (rejectable quality), as fractions. */
  aql: number;
  ltpd: number;
}

export interface AccSampPoint {
  p: number;
  /** Probability of accepting the lot. */
  pa: number;
  /** Average outgoing quality when rejected lots are fully inspected and corrected. */
  aoq: number;
  /** Average number of items inspected per lot. */
  ati: number;
}

export interface AccSampResult {
  input: AccSampInput;
  atAql: AccSampPoint;
  atLtpd: AccSampPoint;
  /** Producer’s and consumer’s risk. */
  alpha: number;
  beta: number;
  aoql: { p: number; value: number };
  curve: AccSampPoint[];
  /** The plan with the smallest sample that meets α ≤ 5% and β ≤ 10%, if one fits the limits. */
  suggested: { n: number; c: number; alpha: number; beta: number } | null;
  lines: string[];
  answer: string;
}

export const showAccSamp = (x: number): string => String(Number(x.toPrecision(4)));
const pct = (x: number) => `${showAccSamp(x * 100)}%`;

/** P(at most c defectives in a sample of n), each defective with probability p. */
export function accSampPa(n: number, c: number, p: number): number {
  if (c >= n || p <= 0) return 1;
  if (p >= 1) return 0;
  // Logarithms keep (1 − p)ⁿ from underflowing in large samples.
  let log = n * Math.log1p(-p);
  let sum = Math.exp(log);
  for (let k = 1; k <= c; k++) {
    log += Math.log((n - k + 1) / k) + Math.log(p) - Math.log1p(-p);
    sum += Math.exp(log);
  }
  return Math.min(1, sum);
}

export function accSampPoint({ lot, n, c }: Pick<AccSampInput, 'lot' | 'n' | 'c'>, p: number): AccSampPoint {
  const pa = accSampPa(n, c, p);
  return { p, pa, aoq: (pa * p * (lot - n)) / lot, ati: n + (1 - pa) * (lot - n) };
}

export function parseAccSamp(f: { lot: string; n: string; c: string; aql: string; ltpd: string }): { values?: AccSampInput; error?: string } {
  const L = ACC_SAMP_LIMITS;
  const whole = (s: string) => (/^\d+$/.test(s.trim()) ? Number(s.trim()) : NaN);
  const num = (s: string) => (s.trim() === '' ? NaN : Number(s.trim()));
  const [lot, n, c] = [whole(f.lot), whole(f.n), whole(f.c)];
  if (!(lot >= 2 && lot <= L.maxLot)) return { error: 'The lot size must be a whole number from 2 to 1000000.' };
  if (!(n >= 1 && n <= L.maxSample)) return { error: `The sample size must be a whole number from 1 to ${L.maxSample}.` };
  if (n >= lot) return { error: 'The sample must be smaller than the lot.' };
  if (!(c >= 0 && c <= L.maxC)) return { error: `The acceptance number must be a whole number from 0 to ${L.maxC}.` };
  if (c >= n) return { error: 'The acceptance number must be less than the sample size, or every lot would pass.' };
  const [aql, ltpd] = [num(f.aql), num(f.ltpd)];
  if (!(aql > 0 && aql < 50)) return { error: 'The AQL must be above 0% and below 50%.' };
  if (!(ltpd > aql && ltpd <= 60)) return { error: 'The LTPD must be above the AQL and at most 60%.' };
  return { values: { lot, n, c, aql: aql / 100, ltpd: ltpd / 100 } };
}

function suggest(aql: number, ltpd: number, lot: number): AccSampResult['suggested'] {
  const top = Math.min(ACC_SAMP_LIMITS.maxSample, lot - 1);
  let n = 1;
  for (let c = 0; c <= ACC_SAMP_LIMITS.maxC; c++) {
    n = Math.max(n, c + 1);
    // β falls as n grows, so the first n that is small enough also gives this c its lowest α.
    while (n <= top && accSampPa(n, c, ltpd) > ACC_SAMP_TARGET.beta) n++;
    if (n > top) return null;
    const alpha = 1 - accSampPa(n, c, aql);
    if (alpha <= ACC_SAMP_TARGET.alpha) return { n, c, alpha, beta: accSampPa(n, c, ltpd) };
  }
  return null;
}

export function solveAccSamp(input: AccSampInput): AccSampResult {
  const { lot, n, c, aql, ltpd } = input;
  const s = showAccSamp;
  const atAql = accSampPoint(input, aql);
  const atLtpd = accSampPoint(input, ltpd);
  const alpha = 1 - atAql.pa;
  const beta = atLtpd.pa;
  // p·Pa(p) has a single peak: scan coarsely, then close in on it.
  let best = 0;
  for (let i = 1; i <= 400; i++) if (accSampPoint(input, i / 400).aoq > accSampPoint(input, best / 400).aoq) best = i;
  let lo = Math.max(0, (best - 1) / 400);
  let hi = Math.min(1, (best + 1) / 400);
  for (let i = 0; i < 80; i++) {
    const [a, b] = [lo + (hi - lo) / 3, hi - (hi - lo) / 3];
    if (accSampPoint(input, a).aoq < accSampPoint(input, b).aoq) lo = a;
    else hi = b;
  }
  const aoql = { p: (lo + hi) / 2, value: accSampPoint(input, (lo + hi) / 2).aoq };
  // Draw as far as the curve is interesting: past the LTPD and until few lots pass.
  let end = ltpd * 1.25;
  while (end < 1 && accSampPa(n, c, end) > 0.02) end *= 1.1;
  end = Math.min(1, end);
  const curve = Array.from({ length: 101 }, (_, i) => accSampPoint(input, (end * i) / 100));
  const suggested = suggest(aql, ltpd, lot);
  return {
    input,
    atAql,
    atLtpd,
    alpha,
    beta,
    aoql,
    curve,
    suggested,
    lines: [
      `Good lots (${pct(aql)} defective): Pa = ${s(atAql.pa)}, so the producer’s risk α = 1 − Pa = ${s(alpha)}.`,
      `Bad lots (${pct(ltpd)} defective): Pa = ${s(beta)}, which is the consumer’s risk β.`,
      `At the AQL, average outgoing quality = Pa·p(N − n)/N = ${pct(atAql.aoq)}, and items inspected per lot = n + (1 − Pa)(N − n) = ${s(atAql.ati)}.`,
      `Worst average outgoing quality (AOQL) = ${pct(aoql.value)}, when lots arrive ${pct(aoql.p)} defective.`,
      suggested
        ? `Smallest plan with α ≤ 5% and β ≤ 10%: n = ${suggested.n}, c = ${suggested.c} (α = ${s(suggested.alpha)}, β = ${s(suggested.beta)}).`
        : 'No plan within the limits of this page keeps α ≤ 5% and β ≤ 10%: the AQL and LTPD are too close, or the lot is too small.',
    ],
    answer: `The plan n = ${n}, c = ${c} accepts ${pct(atAql.pa)} of good lots and ${pct(beta)} of bad lots.`,
  };
}
