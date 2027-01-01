/**
 * Discrete cosine transform (DCT-II, the one in JPEG) of up to eight samples: the coefficients,
 * rounding to a step size, and the signal rebuilt cosine by cosine. Deterministic, no AI.
 */
import { showPlate } from './plateflow';

export interface DctInput {
  samples: number[];
  /** Coefficients are stored as whole numbers of this step. */
  step: number;
}

export interface DctFrame {
  /** The coefficient added in this step, if any. */
  k?: number;
  /** The sum of the cosines added so far, at every sample. */
  sum: number[];
  note: string;
}

export interface DctResult {
  input: DctInput;
  coefficients: number[];
  /** Whole numbers that are stored. */
  levels: number[];
  /** The levels times the step. */
  used: number[];
  rebuilt: number[];
  rms: number;
  kept: number;
  frames: DctFrame[];
  lines: string[];
  answer: string;
}

const s4 = showPlate;
const scale = (k: number, n: number) => Math.sqrt((k ? 2 : 1) / n);

/** The value of cosine number k, with weight 1, at place t of n samples (t need not be whole). */
export const dctWave = (k: number, t: number, n: number) => scale(k, n) * Math.cos(((2 * t + 1) * k * Math.PI) / (2 * n));

export function dct(samples: number[]): number[] {
  return samples.map((_, k) => samples.reduce((a, x, t) => a + x * dctWave(k, t, samples.length), 0));
}

export function parseDct(f: { samples: string; step: string }): { values?: DctInput; error?: string } {
  const samples = f.samples.replace(/−/g, '-').split(/[\s,]+/).filter(Boolean).map(Number);
  if (samples.length < 2 || samples.length > 8 || !samples.every((x) => Math.abs(x) <= 1000)) return { error: 'Give 2 to 8 samples from −1000 to 1000, such as 52, 55, 61, 66.' };
  if (samples.every((x) => x === 0)) return { error: 'Every sample is 0, so there is nothing to transform.' };
  const step = Number(f.step.trim() || NaN);
  if (!(step >= 0.01 && step <= 1000)) return { error: 'The step size must be from 0.01 to 1000.' };
  return { values: { samples, step } };
}

export function solveDct(input: DctInput): DctResult {
  const { samples, step } = input;
  const n = samples.length;
  // Sums that should be 0 can miss it by a rounding error of the computer.
  const tiny = 1e-9 * Math.max(...samples.map(Math.abs));
  const clean = (v: number) => (Math.abs(v) < tiny ? 0 : v);
  const coefficients = dct(samples).map(clean);
  // Halves are rounded away from 0, the same way on both sides.
  const levels = coefficients.map((x) => Math.sign(x) * Math.floor(Math.abs(x) / step + 0.5 + 1e-12) || 0);
  const used = levels.map((x) => x * step);
  const frames: DctFrame[] = [{ sum: samples.map(() => 0), note: 'Start with nothing. The stored cosines are added one at a time.' }];
  used.forEach((x, k) => {
    if (!x) return;
    const before = frames.at(-1)!.sum;
    const shape = k === 0 ? 'a level line, the average of the signal' : `a cosine with ${k} half-wave${k === 1 ? '' : 's'} across the samples`;
    frames.push({ k, sum: before.map((v, t) => clean(v + x * dctWave(k, t, n))), note: `Add X[${k}] = ${levels[k] === 1 ? '' : `${s4(levels[k]!)} × `}${s4(step)}${levels[k] === 1 ? '' : ` = ${s4(x)}`}: ${shape}.` });
  });
  const rebuilt = frames.at(-1)!.sum;
  const rms = clean(Math.sqrt(rebuilt.reduce((a, v, t) => a + (v - samples[t]!) ** 2, 0) / n));
  const kept = levels.filter(Boolean).length;
  const energy = coefficients.reduce((a, x) => a + x * x, 0);
  const low = Math.max(1, Math.round(n / 4));
  const lowShare = coefficients.slice(0, low).reduce((a, x) => a + x * x, 0) / energy;
  const lines = [
    `X[0] = √(1/${n}) × (${samples.map((x, i) => (i ? (x < 0 ? `− ${s4(-x)}` : `+ ${s4(x)}`) : s4(x))).join(' ')}) = ${s4(coefficients[0]!)}. That is √${n} times the average.`,
    `X[1] = √(2/${n}) × the sum of x[n]·cos((2n + 1)π/${2 * n}) = ${s4(coefficients[1]!)}.`,
    `All coefficients: ${coefficients.map(s4).join(', ')}.`,
    `Divided by ${s4(step)} and rounded: ${levels.map(s4).join(', ')}. ${n - kept === 0 ? 'None is 0.' : `${n - kept} of ${n} ${n - kept === 1 ? 'is' : 'are'} 0 and cost${n - kept === 1 ? 's' : ''} almost nothing to store.`}`,
    `Rebuilt from them: ${rebuilt.map(s4).join(', ')}.`,
    `Root mean square error: ${s4(rms)}. It can never be more than half a step, ${s4(step / 2)}.`,
    `${low === 1 ? 'X[0] alone holds' : `The first ${low} coefficients hold`} ${Number((lowShare * 100).toPrecision(4))}% of the energy (the sum of squares).`,
  ];
  return {
    input,
    coefficients,
    levels,
    used,
    rebuilt,
    rms,
    kept,
    frames,
    lines,
    answer: `${kept} of the ${n} coefficients ${kept === 1 ? 'is' : 'are'} left. The rebuilt signal ${rms ? `is off by ${s4(rms)} (root mean square)` : 'is exact'}.`,
  };
}
