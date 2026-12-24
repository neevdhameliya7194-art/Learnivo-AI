/**
 * Uniform PCM quantiser (mid-rise): a sample between −Vmax and +Vmax falls into one of
 * L = 2^n equal steps of width Δ = 2·Vmax / L, is sent as the n-bit number of that step
 * and is rebuilt at the middle of the step, so the error is at most Δ/2.
 * Quantisation noise power is Δ²/12 and a full-scale sine has SQNR ≈ 6.02n + 1.76 dB.
 * Deterministic, no AI.
 */

export const QUANTISER_LIMITS = { maxPeak: 1000, minBits: 1, maxBits: 8, maxSamples: 12 } as const;

export interface QuantiserInput {
  /** The quantiser covers −peak to +peak volts. */
  peak: number;
  /** Bits per sample. */
  bits: number;
  samples: number[];
}

export interface QuantiserRow {
  sample: number;
  /** Step the sample falls in, 0 for the lowest. */
  level: number;
  /** The level as an n-bit binary number. */
  code: string;
  /** Rebuilt value: the middle of the step. */
  rebuilt: number;
  /** rebuilt − sample. */
  error: number;
}

export interface QuantiserResult {
  input: QuantiserInput;
  levels: number;
  step: number;
  maxError: number;
  rows: QuantiserRow[];
  /** All codes joined with spaces. */
  stream: string;
  totalBits: number;
  /** Δ²/12 in V². */
  noisePower: number;
  /** 6.02n + 1.76 dB, for a sine that fills the whole range. */
  sineSqnr: number;
  /** Mean square of the samples and of their errors, in V². */
  signalPower: number;
  errorPower: number;
  /** 10 log₁₀(signalPower / errorPower); absent when either is 0. */
  measuredSqnr?: number;
  steps: string[];
  answer: string;
}

/** Four significant figures; values below 0.0001 are written as a power of ten instead of a long run of zeros. */
const show = (v: number): string => {
  if (Number.isInteger(v)) return String(v).replace('-', '−');
  if (Math.abs(v) < 1e-4) {
    const [mant, exp] = v.toExponential(3).split('e');
    return `${String(Number(mant)).replace('-', '−')} × 10^${String(Number(exp)).replace('-', '−')}`;
  }
  return String(Number(v.toPrecision(4))).replace('-', '−');
};
const NUMBER = /^-?(\d+\.?\d*|\.\d+)$/;

/** Step number (0 for the lowest) of a sample; a sample exactly on a boundary goes to the step above. */
export function quantiserLevel(sample: number, peak: number, bits: number): number {
  const levels = 2 ** bits;
  const step = (2 * peak) / levels;
  return Math.min(levels - 1, Math.max(0, Math.floor((sample + peak) / step + 1e-9)));
}

/** Textbook SQNR of a full-scale sine through an n-bit uniform quantiser, in dB. */
export function quantiserSineSqnr(bits: number): number {
  return 6.02 * bits + 1.76;
}

export function parseQuantiser(peak: string, bits: string, samples: string): { values?: QuantiserInput; error?: string } {
  const pt = peak.trim();
  if (!NUMBER.test(pt) || Number(pt) <= 0) return { error: 'Type the peak voltage as a number above 0, such as 4.' };
  const v = Number(pt);
  if (v > QUANTISER_LIMITS.maxPeak) return { error: `Keep the peak voltage at ${QUANTISER_LIMITS.maxPeak} V or less.` };
  const bt = bits.trim();
  if (!/^\d+$/.test(bt)) return { error: 'Type the bits per sample as a whole number, such as 3.' };
  const n = Number(bt);
  if (n < QUANTISER_LIMITS.minBits || n > QUANTISER_LIMITS.maxBits) return { error: `Use ${QUANTISER_LIMITS.minBits} to ${QUANTISER_LIMITS.maxBits} bits per sample.` };
  const parts = samples.replace(/−/g, '-').split(/[\s,;]+/).filter(Boolean);
  if (parts.length === 0) return { error: 'Type the sample voltages, such as 1.3, 3.6, -2.2.' };
  const xs: number[] = [];
  for (const p of parts) {
    if (!NUMBER.test(p)) return { error: `“${p.slice(0, 12)}” is not a number. Use values such as 1.3 or -2.2.` };
    xs.push(Number(p));
  }
  if (xs.length > QUANTISER_LIMITS.maxSamples) return { error: `Use 1 to ${QUANTISER_LIMITS.maxSamples} samples; you typed ${xs.length}.` };
  const out = xs.find((x) => Math.abs(x) > v);
  if (out !== undefined) return { error: `Every sample must lie between −${show(v)} V and +${show(v)} V; ${show(out)} V is outside that range.` };
  return { values: { peak: v, bits: n, samples: xs } };
}

export function solveQuantiser(input: QuantiserInput): QuantiserResult {
  const { peak, bits, samples } = input;
  const levels = 2 ** bits;
  const step = (2 * peak) / levels;
  const rows: QuantiserRow[] = samples.map((sample) => {
    const level = quantiserLevel(sample, peak, bits);
    const rebuilt = -peak + (level + 0.5) * step;
    return { sample, level, code: level.toString(2).padStart(bits, '0'), rebuilt, error: rebuilt - sample };
  });
  const m = rows.length;
  const stream = rows.map((r) => r.code).join(' ');
  const noisePower = (step * step) / 12;
  const sineSqnr = quantiserSineSqnr(bits);
  const signalPower = rows.reduce((t, r) => t + r.sample * r.sample, 0) / m;
  const errorPower = rows.reduce((t, r) => t + r.error * r.error, 0) / m;
  const measuredSqnr = signalPower > 0 && errorPower > 1e-18 ? 10 * Math.log10(signalPower / errorPower) : undefined;

  const first = rows[0]!;
  const steps = [
    `Levels L = 2^n = 2^${bits} = ${levels}`,
    `Step Δ = (Vmax − Vmin) / L = ${show(2 * peak)} / ${levels} = ${show(step)} V, so the error is at most Δ/2 = ${show(step / 2)} V`,
    `Sample 1: level = ⌊(${show(first.sample)} + ${show(peak)}) / ${show(step)}⌋ = ${first.level}, code ${first.code}, rebuilt at −${show(peak)} + ${show(first.level + 0.5)} × ${show(step)} = ${show(first.rebuilt)} V, error ${show(first.error)} V`,
    `Quantisation noise power = Δ²/12 = ${show(noisePower)} V²`,
    `SQNR of a full-scale sine ≈ 6.02 × ${bits} + 1.76 = ${show(sineSqnr)} dB`,
  ];
  if (measuredSqnr !== undefined) steps.push(`These samples: signal power ${show(signalPower)} V², error power ${show(errorPower)} V², SQNR = 10 log₁₀(${show(signalPower)} / ${show(errorPower)}) = ${show(measuredSqnr)} dB`);

  const answer = `${bits} bit${bits === 1 ? '' : 's'} give${bits === 1 ? 's' : ''} ${levels} levels ${show(step)} V apart, so no sample is off by more than ${show(step / 2)} V. The ${m === 1 ? 'sample becomes' : `${m} samples become`} ${m * bits} bit${m * bits === 1 ? '' : 's'}: ${stream}. A full-scale sine would have an SQNR of about ${show(sineSqnr)} dB.`;
  return { input, levels, step, maxError: step / 2, rows, stream, totalBits: m * bits, noisePower, sineSqnr, signalPower, errorPower, ...(measuredSqnr === undefined ? {} : { measuredSqnr }), steps, answer };
}
