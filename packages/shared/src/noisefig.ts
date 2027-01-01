/**
 * Noise in a receiver chain: Friis' formula for the noise factor of cascaded stages, the
 * equivalent noise temperature, the weakest usable signal, and the best order of the stages.
 * Matched stages and the standard 290 K are assumed. Deterministic, no AI.
 */

export const NOISEFIG_LIMITS = { maxStages: 6 } as const;
/** Standard noise temperature in kelvin and Boltzmann's constant in J/K. */
export const NOISE_T0 = 290;
const BOLTZMANN = 1.380649e-23;

export interface NoiseStage {
  name: string;
  /** Both in dB. */
  gain: number;
  nf: number;
}

export interface NoiseInput {
  stages: NoiseStage[];
  /** Bandwidth in kHz and the signal-to-noise ratio needed at the output, in dB. */
  bandwidth: number;
  snr: number;
}

export interface NoiseResult {
  input: NoiseInput;
  /** Plain ratios for each stage, the gain in front of it, and what it adds to the total. */
  parts: { factor: number; gain: number; before: number; adds: number }[];
  factor: number;
  nf: number;
  gain: number;
  temperature: number;
  /** Noise floor and weakest usable input, in dBm. */
  floor: number;
  sensitivity: number;
  /** Stage names in the order with the least noise, and its noise figure. */
  best: { order: string[]; nf: number };
  lines: string[];
  answer: string;
}

export const showNoise = (x: number): string => {
  const v = Number((Math.abs(x) < 1e-12 ? 0 : x).toPrecision(4));
  if (v !== 0 && (Math.abs(v) >= 1e6 || Math.abs(v) < 1e-4)) {
    const [m, e] = v.toExponential().split('e') as [string, string];
    return `${m.replace('-', '−')} × 10${[...String(Number(e))].map((d) => (d === '-' ? '⁻' : '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(d)])).join('')}`;
  }
  return String(v).replace('-', '−');
};
const ratio = (db: number) => 10 ** (db / 10);
const db = (x: number) => 10 * Math.log10(x);

/** Friis: F = F₁ + (F₂ − 1)/G₁ + (F₃ − 1)/(G₁G₂) + … */
export function friisFactor(stages: readonly NoiseStage[]): number {
  let before = 1;
  let f = 1;
  for (const s of stages) {
    f += (ratio(s.nf) - 1) / before;
    before *= ratio(s.gain);
  }
  return f;
}

export function parseNoise(f: { stages: string; bandwidth: string; snr: string }): { values?: NoiseInput; error?: string } {
  const L = NOISEFIG_LIMITS;
  const num = (s: string) => (/^[-−]?(\d+\.?\d*|\.\d+)$/.test(s.trim()) ? Number(s.trim().replace('−', '-')) : NaN);
  const lines = f.stages.split(/[\n;]+/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length || lines.length > L.maxStages) return { error: `Type 1 to ${L.maxStages} stages, one on each line: name, gain in dB, noise figure in dB.` };
  const stages: NoiseStage[] = [];
  for (const [i, line] of lines.entries()) {
    const w = line.split(/[\s,]+/).filter(Boolean);
    const [name = '', g = '', n = ''] = w;
    const [gain, nf] = [num(g), num(n)];
    if (w.length !== 3 || Number.isNaN(gain) || Number.isNaN(nf)) return { error: `Stage ${i + 1} needs a name of one word, a gain and a noise figure, like LNA 15 1.5.` };
    if (name.length > 10) return { error: `Keep the name of stage ${i + 1} to 10 letters.` };
    if (stages.some((s) => s.name === name)) return { error: `The name ${name} is used twice. Give each stage its own name.` };
    if (Math.abs(gain) > 60) return { error: `The gain of ${name} must be from −60 to 60 dB.` };
    if (!(nf >= 0 && nf <= 40)) return { error: `The noise figure of ${name} must be from 0 to 40 dB. No real stage removes noise.` };
    stages.push({ name, gain, nf });
  }
  const [bandwidth, snr] = [num(f.bandwidth), num(f.snr)];
  if (!(bandwidth > 0 && bandwidth <= 1e7)) return { error: 'The bandwidth must be above 0 and at most 10000000 kHz.' };
  if (!(Math.abs(snr) <= 60)) return { error: 'The signal-to-noise ratio must be from −60 to 60 dB.' };
  return { values: { stages, bandwidth, snr } };
}

function orders<T>(xs: readonly T[]): T[][] {
  return xs.length < 2 ? [[...xs]] : xs.flatMap((x, i) => orders([...xs.slice(0, i), ...xs.slice(i + 1)]).map((rest) => [x, ...rest]));
}

export function solveNoise(input: NoiseInput): NoiseResult {
  const { stages, bandwidth, snr } = input;
  const s = showNoise;
  let before = 1;
  const parts = stages.map((x, i) => {
    const [factor, gain] = [ratio(x.nf), ratio(x.gain)];
    const part = { factor, gain, before, adds: i === 0 ? factor : (factor - 1) / before };
    before *= gain;
    return part;
  });
  const factor = friisFactor(stages);
  const nf = db(factor);
  const gain = stages.reduce((t, x) => t + x.gain, 0);
  const temperature = NOISE_T0 * (factor - 1);
  const floor = db(BOLTZMANN * NOISE_T0 * bandwidth * 1e3 * 1e3);
  const sensitivity = floor + nf + snr;
  let best = stages;
  for (const o of orders(stages)) if (friisFactor(o) < friisFactor(best) - 1e-12) best = o;
  const bestNf = db(friisFactor(best));
  const top = parts.reduce((m, p, i) => ((i ? p.adds : p.adds - 1) > (m ? parts[m]!.adds : parts[0]!.adds - 1) ? i : m), 0);
  return {
    input,
    parts,
    factor,
    nf,
    gain,
    temperature,
    floor,
    sensitivity,
    best: { order: best.map((x) => x.name), nf: bestNf },
    lines: [
      `As ratios: ${stages.map((x, i) => `${x.name} F = ${s(parts[i]!.factor)}, G = ${s(parts[i]!.gain)}`).join('; ')}.`,
      `F = ${parts.map((p, i) => (i ? `(${s(p.factor)} − 1)/${s(p.before)}` : s(p.factor))).join(' + ')} = ${s(factor)}, so NF = 10 log₁₀ F = ${s(nf)} dB.`,
      `Noise temperature = 290 × (F − 1) = ${s(temperature)} K. Total gain ${s(gain)} dB.`,
      factor - 1 < 1e-12 ? 'No stage adds any noise.' : `${stages[top]!.name} adds the most noise: ${s(((top ? parts[top]!.adds : parts[0]!.adds - 1) / (factor - 1)) * 100)}% of what the chain adds.`,
      `Noise floor kT₀B = ${s(floor)} dBm in ${s(bandwidth)} kHz. Weakest usable input = ${s(floor)} + ${s(nf)} + ${s(snr).replace(/^−(.*)$/, '(−$1)')} = ${s(sensitivity)} dBm.`,
      bestNf < nf - 1e-9 ? `The quietest order is ${best.map((x) => x.name).join(', ')}, at ${s(bestNf)} dB.` : 'No other order of these stages is quieter.',
    ],
    answer: `The chain has a noise figure of ${s(nf)} dB and a noise temperature of ${s(temperature)} K. ${bestNf < nf - 1e-9 ? `Reordered, it could reach ${s(bestNf)} dB.` : 'This order is the quietest.'}`,
  };
}
