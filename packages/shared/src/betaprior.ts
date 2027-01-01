/**
 * Bayesian updating of an unknown share p with a beta prior: Beta(a, b) and s successes in n trials
 * give Beta(a + s, b + n − s). Batch by batch, with credible intervals and the chance that p is
 * above a chosen value. Deterministic, no AI.
 */
import { incompleteBetaT, logGammaT } from './ttest';

export interface BetaPriorInput {
  a: number;
  b: number;
  batches: { hits: number; trials: number }[];
  /** Credible level, percent. */
  level: number;
  /** The share to compare p with. */
  mark: number;
}

export interface BetaPriorFrame {
  a: number;
  b: number;
  mean: number;
  low: number;
  high: number;
  /** P(p > mark). */
  above: number;
  note: string;
}

export interface BetaPriorResult {
  input: BetaPriorInput;
  frames: BetaPriorFrame[];
  hits: number;
  trials: number;
  /** Share of the final mean that still comes from the prior. */
  priorWeight: number;
  lines: string[];
  answer: string;
}

const s4 = (x: number) => String(Number(x.toPrecision(4)));

/** Density of Beta(a, b) at p, for 0 < p < 1. */
export function betaPriorDensity(p: number, a: number, b: number): number {
  return Math.exp(logGammaT(a + b) - logGammaT(a) - logGammaT(b) + (a - 1) * Math.log(p) + (b - 1) * Math.log(1 - p));
}

/** The p with P(share ≤ p) = q, by bisection. */
export function betaPriorQuantile(q: number, a: number, b: number): number {
  let [lo, hi] = [0, 1];
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (incompleteBetaT(mid, a, b) < q) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

export function parseBetaPrior(f: { a: string; b: string; data: string; level: string; mark: string }): { values?: BetaPriorInput; error?: string } {
  const [a, b, level, mark] = [f.a, f.b, f.level, f.mark].map((t) => Number(t.trim() || NaN)) as [number, number, number, number];
  if (!(a >= 0.5 && a <= 1000 && b >= 0.5 && b <= 1000)) return { error: 'The prior numbers a and b must be 0.5 to 1000.' };
  if (!(level >= 50 && level <= 99.9)) return { error: 'The credible level must be 50 to 99.9%.' };
  if (!(mark > 0 && mark < 1)) return { error: 'Compare p with a value between 0 and 1, such as 0.5.' };
  const words = f.data.split(/[,;\s]+/).filter(Boolean);
  if (!words.length) return { error: 'Write the results as successes/trials, such as 7/10, 12/20.' };
  if (words.length > 8) return { error: 'Use at most 8 batches.' };
  const batches: BetaPriorInput['batches'] = [];
  for (const w of words) {
    const m = /^(\d+)\/(\d+)$/.exec(w);
    if (!m) return { error: `"${w}" is not a batch. Write successes/trials, such as 7/10.` };
    const [hits, trials] = [Number(m[1]), Number(m[2])];
    if (trials < 1 || trials > 1000) return { error: 'A batch has 1 to 1000 trials.' };
    if (hits > trials) return { error: `${w} has more successes than trials.` };
    batches.push({ hits, trials });
  }
  return { values: { a, b, batches, level, mark } };
}

export function solveBetaPrior(input: BetaPriorInput): BetaPriorResult {
  const { batches, level, mark } = input;
  const tail = (1 - level / 100) / 2;
  const at = (a: number, b: number) => ({ a, b, mean: a / (a + b), low: betaPriorQuantile(tail, a, b), high: betaPriorQuantile(1 - tail, a, b), above: 1 - incompleteBetaT(mark, a, b) });
  const first = at(input.a, input.b);
  const frames: BetaPriorFrame[] = [{ ...first, note: `Before any data: Beta(${s4(first.a)}, ${s4(first.b)}). The best guess for p is ${s4(first.mean)}.` }];
  for (const [i, { hits, trials }] of batches.entries()) {
    const was = frames.at(-1)!;
    const now = at(was.a + hits, was.b + trials - hits);
    frames.push({ ...now, note: `Batch ${i + 1}: ${hits} of ${trials}. Add ${hits} to a and ${trials - hits} to b: Beta(${s4(now.a)}, ${s4(now.b)}). The best guess moves from ${s4(was.mean)} to ${s4(now.mean)}.` });
  }
  const hits = batches.reduce((x, y) => x + y.hits, 0);
  const trials = batches.reduce((x, y) => x + y.trials, 0);
  const end = frames.at(-1)!;
  const size = input.a + input.b;
  const priorWeight = size / (size + trials);
  const peak = end.a > 1 && end.b > 1 ? (end.a - 1) / (end.a + end.b - 2) : null;
  return {
    input,
    frames,
    hits,
    trials,
    priorWeight,
    lines: [
      `Prior Beta(a, b) = Beta(${s4(input.a)}, ${s4(input.b)}): mean a ÷ (a + b) = ${s4(first.mean)}. It counts like ${s4(size)} earlier trials.`,
      `All data: ${hits} success${hits === 1 ? '' : 'es'} in ${trials} trial${trials === 1 ? '' : 's'}, a share of ${s4(hits / trials)}.`,
      `Posterior: Beta(${s4(input.a)} + ${hits}, ${s4(input.b)} + ${trials - hits}) = Beta(${s4(end.a)}, ${s4(end.b)}).`,
      `Mean = ${s4(end.a)} ÷ ${s4(end.a + end.b)} = ${s4(end.mean)}. This is also the chance that the next trial succeeds.`,
      `The mean is a mix: ${s4(priorWeight * 100)}% prior mean and ${s4((1 - priorWeight) * 100)}% share in the data.`,
      peak === null ? 'The curve has no single peak inside 0 to 1.' : `Peak of the curve: (a − 1) ÷ (a + b − 2) = ${s4(peak)}.`,
      `${s4(level)}% credible interval: ${s4(end.low)} to ${s4(end.high)}, with ${s4(tail * 100)}% left out at each end. Before the data it was ${s4(first.low)} to ${s4(first.high)}.`,
      `Chance that p is above ${s4(mark)}: ${s4(end.above * 100)}%. Before the data it was ${s4(first.above * 100)}%.`,
    ],
    answer: `After ${hits} of ${trials}, p is about ${s4(end.mean)}, and lies between ${s4(end.low)} and ${s4(end.high)} with ${s4(level)}% probability.`,
  };
}
