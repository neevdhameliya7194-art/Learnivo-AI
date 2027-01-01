/**
 * The Haar wavelet transform: pairs of samples become averages and differences, and the averages
 * are treated the same way again. Small differences can be dropped to compress the signal.
 * Orthonormal form: a = (x + y) ÷ √2, d = (x − y) ÷ √2, so energy is kept. Deterministic, no AI.
 */

export const HAAR_LIMITS = { maxSize: 1000 } as const;

export interface HaarInput {
  samples: number[];
  /** Coefficients smaller than this in size are set to 0; 0 keeps them all. */
  threshold: number;
}

export interface HaarLevel {
  level: number;
  /** What this level starts from. */
  from: number[];
  approx: number[];
  detail: number[];
  note: string;
}

export interface HaarResult {
  input: HaarInput;
  levels: HaarLevel[];
  /** [last approximation, coarsest details, …, finest details] */
  coefficients: number[];
  kept: number[];
  zeros: number;
  dropped: number;
  rebuilt: number[];
  energy: number;
  /** Energy of the dropped coefficients = energy of the error. */
  lost: number;
  /** Largest error of a rebuilt sample. */
  worst: number;
  lines: string[];
  answer: string;
}

const clean = (x: number) => (Math.abs(x) < 1e-9 ? 0 : x);
export const showHaar = (x: number): string => String(Number(clean(x).toPrecision(4))).replace('-', '−');
const s4 = showHaar;
const list = (v: readonly number[]) => v.map(s4).join(', ');

export function parseHaar(f: { samples: string; threshold: string }): { values?: HaarInput; error?: string } {
  const parts = f.samples.replace(/[−–]/g, '-').split(/[\s,;]+/).filter(Boolean);
  const bad = parts.find((x) => !Number.isFinite(Number(x)));
  if (bad !== undefined) return { error: `"${bad}" is not a number. Write the samples like 9 7 3 5.` };
  if (![2, 4, 8, 16].includes(parts.length)) return { error: `Type 2, 4, 8 or 16 samples; there ${parts.length === 1 ? 'is' : 'are'} ${parts.length}.` };
  const samples = parts.map(Number);
  if (samples.some((x) => Math.abs(x) > HAAR_LIMITS.maxSize)) return { error: `Keep every sample between −${HAAR_LIMITS.maxSize} and ${HAAR_LIMITS.maxSize}.` };
  const threshold = f.threshold.trim() ? Number(f.threshold) : 0;
  if (!(threshold >= 0 && threshold <= 10000)) return { error: 'The threshold must be 0 or more, and at most 10000.' };
  return { values: { samples, threshold } };
}

/** One step back: averages and differences to twice as many samples. */
export function haarBack(approx: readonly number[], detail: readonly number[]): number[] {
  return approx.flatMap((a, i) => [(a + detail[i]!) / Math.SQRT2, (a - detail[i]!) / Math.SQRT2]);
}

/** Rebuild the samples from all coefficients in the order [average, coarse … fine]. */
export function haarInverse(coefficients: readonly number[]): number[] {
  let a = coefficients.slice(0, 1);
  while (a.length < coefficients.length) a = haarBack(a, coefficients.slice(a.length, 2 * a.length));
  return a;
}

export function solveHaar(input: HaarInput): HaarResult {
  const { samples, threshold } = input;
  const n = samples.length;
  const levels: HaarLevel[] = [];
  let from = samples.slice();
  while (from.length > 1) {
    const pairs = Array.from({ length: from.length / 2 }, (_, i) => [from[2 * i]!, from[2 * i + 1]!] as const);
    const approx = pairs.map(([x, y]) => clean((x + y) / Math.SQRT2));
    const detail = pairs.map(([x, y]) => clean((x - y) / Math.SQRT2));
    const level = levels.length + 1;
    const p = (x: number) => (x < 0 ? `(${s4(x)})` : s4(x));
    levels.push({
      level,
      from,
      approx,
      detail,
      note: `Level ${level}, first pair ${s4(from[0]!)} and ${s4(from[1]!)}: a = (${s4(from[0]!)} + ${p(from[1]!)}) ÷ √2 = ${s4(approx[0]!)}, d = (${s4(from[0]!)} − ${p(from[1]!)}) ÷ √2 = ${s4(detail[0]!)}. Averages: ${list(approx)}. Details: ${list(detail)}.`,
    });
    from = approx;
  }
  const coefficients = [...from, ...levels.slice().reverse().flatMap((l) => l.detail)];
  // The average carries the level of the whole signal, so it is always kept.
  const kept = coefficients.map((x, i) => (i > 0 && Math.abs(x) < threshold ? 0 : x));
  const dropped = coefficients.filter((x, i) => x !== 0 && kept[i] === 0).length;
  const zeros = kept.filter((x) => x === 0).length;
  const rebuilt = haarInverse(kept).map(clean);
  const sum2 = (v: readonly number[]) => v.reduce((s, x) => s + x * x, 0);
  const energy = sum2(samples);
  const lost = sum2(coefficients.map((x, i) => x - kept[i]!));
  const worst = clean(Math.max(...samples.map((x, i) => Math.abs(x - rebuilt[i]!))));
  const share = energy ? (100 * lost) / energy : 0;
  return {
    input,
    levels,
    coefficients,
    kept,
    zeros,
    dropped,
    rebuilt,
    energy,
    lost,
    worst,
    lines: [
      `All coefficients, average first, then details from coarse to fine: ${list(coefficients)}.`,
      `Energy: Σx² = ${s4(energy)}, and the squares of the coefficients add up to ${s4(sum2(coefficients))}. The transform keeps energy.`,
      `The average coefficient is the mean × √${n}: ${s4(samples.reduce((a, b) => a + b, 0) / n)} × ${s4(Math.sqrt(n))} = ${s4(coefficients[0]!)}.`,
      dropped
        ? `Threshold ${s4(threshold)} drops ${dropped} detail${dropped === 1 ? '' : 's'}. Rebuilt: ${list(rebuilt)}. Energy lost: ${s4(lost)}, or ${s4(share)}%. Largest error: ${s4(worst)}.`
        : 'Nothing is dropped, so the samples come back exactly.',
    ],
    answer: `${zeros} of the ${n} coefficients ${zeros === 1 ? 'is' : 'are'} 0${dropped ? ` after dropping ${dropped}` : ''}. ${dropped ? `The rebuilt signal keeps ${s4(100 - share)}% of the energy.` : 'The signal is rebuilt exactly.'}`,
  };
}
