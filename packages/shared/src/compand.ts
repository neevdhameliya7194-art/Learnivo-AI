/**
 * Companding for PCM: a sample is compressed by the μ-law or A-law curve, quantised in equal steps and
 * expanded again, which gives small samples small steps. Compared with equal steps of the same number
 * of bits, for one sample and for sine waves of any level. Deterministic, no AI.
 */

export type CompandLaw = 'mu' | 'a';
export const COMPAND_LIMITS = { minBits: 2, maxBits: 14, maxParameter: 1000, maxPeak: 1000 } as const;

export interface CompandInput {
  law: CompandLaw;
  /** μ or A. */
  k: number;
  bits: number;
  /** Peak voltage of the quantiser and the sample, in volts. */
  peak: number;
  sample: number;
}

export interface CompandCode {
  level: number;
  /** The rebuilt sample, V. */
  out: number;
  error: number;
  /** Width of the step the sample fell in, V. */
  step: number;
}

export interface CompandResult {
  input: CompandInput;
  /** Compressed value, from −1 to 1. */
  y: number;
  companded: CompandCode;
  uniform: CompandCode;
  /** Gain in SNR for very small signals, dB. */
  gain: number;
  /** Signal-to-noise ratio of a sine at each level below full load, dB. */
  snr: { level: number; companded: number; uniform: number }[];
  lines: string[];
  answer: string;
}

export const showCompand = (x: number): string => {
  const v = Number(x.toPrecision(4));
  return (Math.abs(x) < 1e-12 ? '0' : String(v)).replace('-', '−');
};

const showDb = (x: number) => x.toFixed(1).replace('-', '−');

/** Compress x (−1 to 1). */
export function compandCompress(law: CompandLaw, k: number, x: number): number {
  const a = Math.abs(x);
  const y = law === 'mu' ? Math.log1p(k * a) / Math.log1p(k) : a < 1 / k ? (k * a) / (1 + Math.log(k)) : (1 + Math.log(k * a)) / (1 + Math.log(k));
  return x < 0 ? -y : y;
}

/** Undo compandCompress. */
export function compandExpand(law: CompandLaw, k: number, y: number): number {
  const a = Math.abs(y);
  const c = 1 + Math.log(k);
  const x = law === 'mu' ? Math.expm1(a * Math.log1p(k)) / k : a < 1 / c ? (a * c) / k : Math.exp(a * c - 1) / k;
  return y < 0 ? -x : x;
}

export function parseCompand(law: CompandLaw, t: { k: string; bits: string; peak: string; sample: string }): { values?: CompandInput; error?: string } {
  const num = (s: string) => (s.trim() === '' ? NaN : Number(s.trim().replace(/−/g, '-')));
  const L = COMPAND_LIMITS;
  const k = num(t.k);
  if (!(k >= 1 && k <= L.maxParameter)) return { error: `${law === 'mu' ? 'μ' : 'A'} must be a number from 1 to ${L.maxParameter}.` };
  const bits = num(t.bits);
  if (!Number.isInteger(bits) || bits < L.minBits || bits > L.maxBits) return { error: `Use ${L.minBits} to ${L.maxBits} bits per sample.` };
  const peak = num(t.peak);
  if (!(peak >= 0.001 && peak <= L.maxPeak)) return { error: `The peak voltage must be a number from 0.001 to ${L.maxPeak} V.` };
  const sample = num(t.sample);
  if (!Number.isFinite(sample)) return { error: 'The sample must be a number of volts.' };
  if (Math.abs(sample) > peak) return { error: `The sample must lie between −${peak} and ${peak} V, or it would be clipped.` };
  return { values: { law, k, bits, peak, sample } };
}

/** Which of 2^bits equal steps between −1 and 1 holds v. */
const levelOf = (v: number, bits: number) => {
  const n = 2 ** bits;
  return Math.min(n - 1, Math.max(0, Math.floor(((v + 1) / 2) * n)));
};
const edge = (level: number, bits: number) => -1 + (2 * level) / 2 ** bits;

export function solveCompand(input: CompandInput): CompandResult {
  const { law, k, bits, peak, sample } = input;
  const F = (x: number) => compandCompress(law, k, x);
  const G = (y: number) => compandExpand(law, k, y);
  const same = (x: number) => x;
  const code = (f: (x: number) => number, g: (y: number) => number, x: number): CompandCode => {
    const level = levelOf(f(x), bits);
    const out = g(edge(level + 0.5, bits));
    return { level, out: out * peak, error: (out - x) * peak, step: (g(edge(level + 1, bits)) - g(edge(level, bits))) * peak };
  };
  const x = sample / peak;
  const y = F(x);
  const companded = code(F, G, x);
  const uniform = code(same, same, x);

  const M = 600;
  const snrOf = (f: (v: number) => number, g: (v: number) => number, amplitude: number) => {
    let signal = 0;
    let noise = 0;
    // A quarter of the wave is enough: the quantiser treats both signs alike.
    for (let i = 0; i < M; i++) {
      const v = amplitude * Math.sin(((i + 0.5) / M) * (Math.PI / 2));
      signal += v * v;
      noise += (g(edge(levelOf(f(v), bits) + 0.5, bits)) - v) ** 2;
    }
    return 10 * Math.log10(signal / noise);
  };
  const snr = Array.from({ length: 31 }, (_, i) => {
    const level = -2 * i;
    const amplitude = 10 ** (level / 20);
    return { level, companded: snrOf(F, G, amplitude), uniform: snrOf(same, same, amplitude) };
  });
  const slope = law === 'mu' ? k / Math.log1p(k) : k / (1 + Math.log(k));
  const gain = 20 * Math.log10(slope);
  const s = showCompand;
  const name = law === 'mu' ? 'μ-law' : 'A-law';
  const at = (level: number) => snr.find((q) => q.level === level)!;
  const rel = Math.abs(x);
  const formula =
    law === 'mu'
      ? `y = ln(1 + μ|x|)/ln(1 + μ) = ln(1 + ${s(k)} × ${s(rel)})/ln(${s(1 + k)})`
      : rel < 1 / k
        ? `|x| is below 1/A = ${s(1 / k)}, so y = A|x|/(1 + ln A) = ${s(k)} × ${s(rel)}/${s(1 + Math.log(k))}`
        : `|x| is at least 1/A = ${s(1 / k)}, so y = (1 + ln(A|x|))/(1 + ln A) = ${s(1 + Math.log(k * rel))}/${s(1 + Math.log(k))}`;
  const pct = (e: number) => (sample === 0 ? '' : `, ${s(Math.abs((e / sample) * 100))}% of the sample`);
  return {
    input,
    y,
    companded,
    uniform,
    gain,
    snr,
    lines: [
      `Relative to the peak, x = ${s(sample)}/${s(peak)} = ${s(x)}. Compressed: ${formula} = ${s(Math.abs(y))}${x < 0 ? ', with the sign of x' : ''}.`,
      `Quantised in ${2 ** bits} equal steps after compression: level ${companded.level}. Expanded again: ${s(companded.out)} V, an error of ${s(Math.abs(companded.error) * 1000)} mV${pct(companded.error)}.`,
      `With ${bits} bits but no companding: level ${uniform.level}, rebuilt as ${s(uniform.out)} V, an error of ${s(Math.abs(uniform.error) * 1000)} mV${pct(uniform.error)}.`,
      `The step here is ${s(companded.step * 1000)} mV with companding and ${s(uniform.step * 1000)} mV without.`,
      `Sine 40 dB below full load: SNR ${showDb(at(-40).companded)} dB with companding, ${showDb(at(-40).uniform)} dB without. At full load: ${showDb(at(0).companded)} dB against ${showDb(at(0).uniform)} dB.`,
      `For very small signals the steps are ${s(slope)} times finer, a gain of 20 log₁₀ ${s(slope)} = ${s(gain)} dB, as good as ${(gain / (20 * Math.log10(2))).toFixed(1)} more bits.`,
    ],
    answer: `${bits}-bit ${name} PCM rebuilds ${s(sample)} V as ${s(companded.out)} V; equal steps would give ${s(uniform.out)} V.`,
  };
}
