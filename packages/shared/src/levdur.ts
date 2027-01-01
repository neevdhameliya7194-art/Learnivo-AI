/**
 * Linear prediction by the Levinson–Durbin recursion: guess a sample from the p samples before
 * it,  x̂[n] = a1·x[n−1] + … + ap·x[n−p],  with the coefficients that make the mean squared error
 * smallest. From the autocorrelation r0 … rp the order grows by one each round:
 *   km = (rm − Σ ai·r(m−i)) / E,   am = km,   ai ← ai − km·a(m−i),   E ← E(1 − km²).
 * Deterministic, no AI.
 */

export const LEVDUR_LIMITS = { order: 6 } as const;

export interface LevdurInput {
  /** r0, r1, … rp. */
  r: number[];
  /** Latest samples, oldest first; as many as the order, or none. */
  recent: number[];
}

export interface LevdurRound {
  order: number;
  /** rm − Σ ai·r(m−i), the part that the last predictor cannot explain. */
  gap: number;
  k: number;
  a: number[];
  /** Mean squared error after this round. */
  error: number;
}

export interface LevdurResult {
  input: LevdurInput;
  rounds: LevdurRound[];
  a: number[];
  error: number;
  /** r0 / E, as a ratio and in dB. */
  gain: number;
  gainDb: number;
  next: number | null;
  answer: string;
}

export interface LevdurFields {
  r: string;
  recent: string;
}

export const LEVDUR_EXAMPLES: { label: string; fields: LevdurFields }[] = [
  { label: 'Order 2', fields: { r: '1, 0.8, 0.5', recent: '2, 3' } },
  { label: 'Fading echo', fields: { r: '4, 2, 1, 0.5', recent: '1, 2, 6' } },
  { label: 'Like a vowel', fields: { r: '10, 7.4, 2.9, -1.6, -4.5', recent: '1, 4, 5, 3' } },
  { label: 'White noise', fields: { r: '2, 0, 0, 0', recent: '1, -1, 2' } },
];

/** Four significant figures with a true minus sign; rounding noise reads as 0. */
export function fmtLevdur(v: number): string {
  if (Math.abs(v) < 1e-10) return '0';
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

export function parseLevdur(f: LevdurFields): { values?: LevdurInput; error?: string } {
  const split = (s: string) => s.replace(/−/g, '-').split(/[\s,;]+/).filter(Boolean);
  const words = split(f.r);
  if (words.length < 2 || words.length > LEVDUR_LIMITS.order + 1) return { error: `Type 2 to ${LEVDUR_LIMITS.order + 1} autocorrelation values, such as 1, 0.8, 0.5.` };
  const late = split(f.recent);
  for (const w of [...words, ...late]) if (!Number.isFinite(Number(w)) || Math.abs(Number(w)) > 1e6) return { error: `"${w}" is not a number between −1000000 and 1000000.` };
  const r = words.map(Number);
  if (r[0]! <= 0) return { error: 'r0 is the power of the signal, so it must be more than 0.' };
  const recent = late.map(Number);
  if (recent.length && recent.length !== r.length - 1) return { error: `Give ${r.length - 1} latest ${r.length === 2 ? 'sample' : 'samples'}, one for each coefficient, or leave the box empty.` };
  let [a, e] = [[] as number[], r[0]!];
  for (let m = 1; m < r.length; m++) {
    const step = levdurRound(r, a, e);
    if (!(Math.abs(step.k) < 1 - 1e-9)) return { error: `No signal has these values: k${m} = ${fmtLevdur(step.k)}, but it must lie between −1 and 1. Make r${m} ${step.k > 0 ? 'smaller' : 'larger'}.` };
    [a, e] = [step.a, step.error];
  }
  return { values: { r, recent } };
}

function levdurRound(r: number[], a: number[], error: number): LevdurRound {
  const m = a.length + 1;
  const gap = r[m]! - a.reduce((s, v, i) => s + v * r[m - 1 - i]!, 0);
  const k = gap / error;
  return { order: m, gap, k, a: [...a.map((v, i) => v - k * a[m - 2 - i]!), k], error: error * (1 - k * k) };
}

export function solveLevdur(input: LevdurInput): LevdurResult {
  const { r, recent } = input;
  const rounds: LevdurRound[] = [];
  let [a, error] = [[] as number[], r[0]!];
  for (let m = 1; m < r.length; m++) {
    const step = levdurRound(r, a, error);
    rounds.push(step);
    [a, error] = [step.a, step.error];
  }
  const next = recent.length ? a.reduce((s, v, i) => s + v * recent[recent.length - 1 - i]!, 0) : null;
  const gain = r[0]! / error;
  const useless = gain < 1 + 1e-9;
  const answer = useless ? 'Nothing can be predicted: the samples have no link with one another, so the best guess is always 0.' : `Prediction leaves ${fmtLevdur((100 * error) / r[0]!)}% of the power as error: ${fmtLevdur(error)} instead of ${fmtLevdur(r[0]!)}.`;
  return { input, rounds, a, error, gain, gainDb: 10 * Math.log10(gain), next, answer };
}
