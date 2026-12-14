/**
 * Pipes in series and in parallel (major losses only, Darcy–Weisbach).
 * Head loss in one pipe: h = f·L·V²/(2·g·d) = 8·f·L·Q²/(π²·g·d⁵).
 * Series: the same flow Q passes every pipe and the head losses add.
 * Parallel: every pipe has the same head loss and the flows add, so Qi ∝ √(di⁵ / (fi·Li)).
 * Equivalent pipe (Dupuit), using the first pipe's friction factor f1:
 *   series:   f1·ΣL / d⁵ = Σ fi·Li / di⁵, with length ΣL;
 *   parallel: √(d⁵ / (f1·L1)) = Σ √(di⁵ / (fi·Li)), with length L1.
 * Deterministic, no AI.
 */
import { sig4 } from './thermo';

export const PIPES_LIMITS = { minPipes: 2, maxPipes: 4, maxQ: 100, maxL: 100000, maxD: 10, minF: 0.005, maxF: 0.1, g: 9.81 } as const;

export type PipesMode = 'series' | 'parallel';

export interface PipesInput {
  mode: PipesMode;
  /** Total flow (m³/s). */
  q: number;
  /** Lengths (m). */
  lengths: number[];
  /** Diameters (m). */
  diameters: number[];
  /** Darcy friction factor of each pipe. */
  f: number[];
}

export interface PipeLine {
  length: number;
  diameter: number;
  f: number;
  /** Flow (m³/s). */
  q: number;
  /** Mean velocity (m/s). */
  v: number;
  /** Head loss (m). */
  h: number;
  /** Share of the total head loss (series) or of the flow (parallel), 0 to 1. */
  share: number;
}

export interface PipesResult {
  input: PipesInput;
  pipes: PipeLine[];
  /** Head loss between the two ends (m). */
  headLoss: number;
  /** Pressure drop for water, ρ = 1000 kg/m³ (kPa). */
  pressureDrop: number;
  eqDiameter: number;
  eqLength: number;
  answer: string;
}

/** Head loss of one pipe (m). */
export function pipeHeadLoss(f: number, L: number, d: number, q: number): number {
  return (8 * f * L * q * q) / (Math.PI * Math.PI * PIPES_LIMITS.g * d ** 5);
}

const num = (s: string) => Number(s.replace(/−/g, '-'));

function list(t: string): number[] | null {
  const parts = t
    .trim()
    .split(/[\s,;]+/)
    .filter((p) => p !== '');
  if (!parts.length) return null;
  const xs = parts.map(num);
  return xs.every((x) => Number.isFinite(x)) ? xs : null;
}

export function parsePipes(mode: PipesMode, qT: string, lT: string, dT: string, fT: string): { values?: PipesInput; error?: string } {
  const P = PIPES_LIMITS;
  const q = qT.trim() === '' ? NaN : num(qT.trim());
  if (!Number.isFinite(q)) return { error: 'Enter the flow Q in m³/s as a number, such as 0.1.' };
  if (q <= 0 || q > P.maxQ) return { error: 'The flow Q must be above 0 and at most 100 m³/s.' };
  const lengths = list(lT);
  if (!lengths) return { error: 'Enter the pipe lengths in metres separated by commas, such as 1800, 1200.' };
  if (lengths.length < P.minPipes || lengths.length > P.maxPipes) return { error: 'Use 2 to 4 pipes: give 2 to 4 lengths.' };
  const n = lengths.length;
  const diameters = list(dT);
  if (!diameters) return { error: 'Enter the pipe diameters in metres separated by commas, such as 0.3, 0.2.' };
  if (diameters.length !== n) return { error: `Give one diameter for each of the ${n} pipes.` };
  const fs = list(fT);
  if (!fs) return { error: 'Enter the friction factor f, such as 0.02, or one for each pipe.' };
  if (fs.length !== 1 && fs.length !== n) return { error: `Give one friction factor for all the pipes, or one for each of the ${n} pipes.` };
  if (lengths.some((x) => x <= 0 || x > P.maxL)) return { error: 'Lengths must be above 0 and at most 100,000 m.' };
  if (diameters.some((x) => x <= 0 || x > P.maxD)) return { error: 'Diameters must be above 0 and at most 10 m.' };
  if (fs.some((x) => x < P.minF || x > P.maxF)) return { error: 'Friction factors must be between 0.005 and 0.1.' };
  const f = fs.length === 1 ? lengths.map(() => fs[0]!) : fs;
  return { values: { mode, q, lengths, diameters, f } };
}

export function solvePipes(input: PipesInput): PipesResult {
  const { mode, q, lengths, diameters, f } = input;
  const n = lengths.length;
  const area = (d: number) => (Math.PI * d * d) / 4;
  let pipes: PipeLine[];
  let headLoss: number;
  let eqDiameter: number;
  let eqLength: number;
  if (mode === 'series') {
    const hs = lengths.map((L, i) => pipeHeadLoss(f[i]!, L, diameters[i]!, q));
    headLoss = hs.reduce((a, b) => a + b, 0);
    pipes = lengths.map((L, i) => ({ length: L, diameter: diameters[i]!, f: f[i]!, q, v: q / area(diameters[i]!), h: hs[i]!, share: hs[i]! / headLoss }));
    eqLength = lengths.reduce((a, b) => a + b, 0);
    const sum = lengths.reduce((a, L, i) => a + (f[i]! * L) / diameters[i]! ** 5, 0);
    eqDiameter = ((f[0]! * eqLength) / sum) ** 0.2;
  } else {
    const k = lengths.map((L, i) => Math.sqrt(diameters[i]! ** 5 / (f[i]! * L)));
    const K = k.reduce((a, b) => a + b, 0);
    const qs = k.map((x) => (q * x) / K);
    headLoss = pipeHeadLoss(f[0]!, lengths[0]!, diameters[0]!, qs[0]!);
    pipes = lengths.map((L, i) => ({ length: L, diameter: diameters[i]!, f: f[i]!, q: qs[i]!, v: qs[i]! / area(diameters[i]!), h: pipeHeadLoss(f[i]!, L, diameters[i]!, qs[i]!), share: qs[i]! / q }));
    eqLength = lengths[0]!;
    eqDiameter = (f[0]! * eqLength * K * K) ** 0.2;
  }
  const pressureDrop = (1000 * PIPES_LIMITS.g * headLoss) / 1000;
  let top = 0;
  pipes.forEach((p, i) => {
    if (p.share > pipes[top]!.share) top = i;
  });
  const answer =
    mode === 'series'
      ? `Head loss ${sig4(headLoss)} m for Q = ${sig4(q)} m³/s through ${n === 2 ? 'both' : `all ${n}`} pipes; pipe ${top + 1} loses the most (${sig4(pipes[top]!.share * 100)} %). Equivalent pipe: ${sig4(eqDiameter)} m across, ${sig4(eqLength)} m long.`
      : `Head loss ${sig4(headLoss)} m across every pipe; the flow splits ${pipes.map((p) => sig4(p.q)).join(' + ')} m³/s. Equivalent pipe: ${sig4(eqDiameter)} m across, ${sig4(eqLength)} m long.`;
  return { input, pipes, headLoss, pressureDrop, eqDiameter, eqLength, answer };
}
