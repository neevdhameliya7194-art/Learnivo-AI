/**
 * The birthday problem: n people (or keys), each equally likely to get any of d days (or hash
 * slots), independently. P(no two match) = ∏_{k=0}^{n−1} (1 − k/d), exact; the usual
 * approximation is 1 − e^(−n(n−1)/(2d)). Also the expected number of matching pairs C(n, 2)/d
 * and the smallest group whose chance of a match reaches a target. Deterministic, no AI.
 */

export const BIRTHDAY_LIMITS = { maxD: 1_000_000, maxN: 100_000 } as const;

export interface BirthdayInput {
  n: number;
  d: number;
  /** Target chance of a match, as a percentage strictly between 0 and 100. */
  target: number;
}

export interface BirthdayResult {
  input: BirthdayInput;
  /** Exact P(at least one match). */
  exact: number;
  approx: number;
  /** Expected number of pairs with the same day. */
  pairs: number;
  /** Smallest group with P(match) ≥ target. */
  needed: number;
  /** √(2d ln(1/(1 − p))), the approximation's answer for the needed group. */
  neededApprox: number;
  /** [group size, exact P(match)] for the curve. */
  curve: [number, number][];
  answer: string;
}

/** 4 significant figures, "−" for negatives. */
export const bdSig = (v: number) => {
  if (v === 0) return '0';
  return Number(v.toPrecision(4)).toString().replace('-', '−');
};

/** A probability as a percentage to 4 significant figures, with "> 99.99%" near certainty. */
export const bdPct = (p: number) => (p >= 1 ? '100%' : p > 0.9999 ? '> 99.99%' : p > 0 && p < 1e-6 ? '< 0.0001%' : `${bdSig(p * 100)}%`);

export function parseBirthday(nText: string, dText: string, targetText: string): { values?: BirthdayInput; error?: string } {
  const d = Number(dText.trim().replace(/[,_ ]/g, ''));
  if (!dText.trim() || !Number.isInteger(d) || d < 2 || d > BIRTHDAY_LIMITS.maxD) return { error: `The number of days (or slots) is a whole number from 2 to ${BIRTHDAY_LIMITS.maxD.toLocaleString('en-US')}.` };
  const n = Number(nText.trim().replace(/[,_ ]/g, ''));
  if (!nText.trim() || !Number.isInteger(n) || n < 1 || n > BIRTHDAY_LIMITS.maxN) return { error: `The group size is a whole number from 1 to ${BIRTHDAY_LIMITS.maxN.toLocaleString('en-US')}.` };
  const target = Number(targetText.trim().replace(/%$/, ''));
  if (!targetText.trim() || !Number.isFinite(target) || target <= 0 || target >= 100) return { error: 'The target chance is a percentage between 0 and 100, such as 50.' };
  return { values: { n, d, target } };
}

/** Exact P(no match) for each group size 0…upTo, stopping early once it is 0. */
function noMatch(d: number, upTo: number): number[] {
  const q = [1];
  for (let k = 1; k <= upTo; k++) q.push(q[k - 1]! * Math.max(0, 1 - (k - 1) / d));
  return q;
}

export function solveBirthday(input: BirthdayInput): BirthdayResult {
  const { n, d, target } = input;
  const p = target / 100;
  // The needed group is at most d + 1 (pigeonhole), and near √(2d ln(1/(1−p))).
  const neededApprox = Math.sqrt(2 * d * Math.log(1 / (1 - p)));
  let q = 1;
  let needed = 1;
  while (1 - q < p && needed <= d) {
    q *= 1 - needed / d;
    needed++;
  }
  const span = Math.min(d + 1, Math.max(n, needed) * 2, BIRTHDAY_LIMITS.maxN);
  const qs = noMatch(d, Math.max(span, Math.min(n, d + 1)));
  const exact = n > d ? 1 : 1 - qs[n]!;
  const approx = 1 - Math.exp((-n * (n - 1)) / (2 * d));
  const pairs = (n * (n - 1)) / 2 / d;
  const step = Math.max(1, Math.ceil(span / 80));
  const curve: [number, number][] = [];
  for (let k = 1; k <= span; k += step) curve.push([k, 1 - qs[k]!]);
  if (curve.at(-1)![0] !== span) curve.push([span, 1 - qs[span]!]);
  const answer = `With ${n.toLocaleString('en-US')} ${n === 1 ? 'person' : 'people'} and ${d.toLocaleString('en-US')} days, the chance that at least two share a day is ${bdPct(exact)}. A ${bdSig(target)}% chance needs a group of ${needed.toLocaleString('en-US')}.`;
  return { input, exact, approx, pairs, needed, neededApprox, curve, answer };
}
