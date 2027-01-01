/**
 * The superheterodyne receiver: local oscillator and image frequency for a tuned station, how well
 * the tuned circuits ahead of the mixer reject the image, and the oscillator's tuning range over
 * the band. All frequencies share one unit. Deterministic, no AI.
 */

export const SUPERHET_LIMITS = { maxFreq: 1e6, maxQ: 1000, maxStages: 3 } as const;

export interface SuperhetInput {
  /** Ends of the band, the tuned station and the intermediate frequency, in the same unit. */
  low: number;
  high: number;
  station: number;
  inter: number;
  q: number;
  /** Tuned circuits ahead of the mixer. */
  stages: number;
  side: 'high' | 'low';
  unit: 'kHz' | 'MHz';
}

export interface SuperhetResult {
  input: SuperhetInput;
  oscillator: number;
  image: number;
  rho: number;
  /** Image rejection ratio of all the tuned circuits together, and in dB. */
  alpha: number;
  db: number;
  /** Oscillator frequencies at the two ends of the band. */
  loRange: [number, number];
  /** Highest over lowest oscillator frequency, and the capacitor ratio that needs. */
  tuning: number;
  capRatio: number;
  imageInBand: boolean;
  /** True when no station of the band can have its image inside the band. */
  bandSafe: boolean;
  lines: string[];
  answer: string;
}

export const showSuperhet = (x: number): string => String(Number(x.toPrecision(4))).replace('-', '−');
/** Frequencies keep more digits, because 25.91 MHz and 25 MHz are close. */
export const showSuperhetFreq = (x: number): string => String(Number(x.toPrecision(7)));

export function parseSuperhet(f: { low: string; high: string; station: string; inter: string; q: string; stages: number; side: 'high' | 'low'; unit: 'kHz' | 'MHz' }): { values?: SuperhetInput; error?: string } {
  const L = SUPERHET_LIMITS;
  const num = (s: string) => (/^(\d+\.?\d*|\.\d+)$/.test(s.trim()) ? Number(s.trim()) : NaN);
  const [low, high, station, inter, q] = [num(f.low), num(f.high), num(f.station), num(f.inter), num(f.q)];
  if (!(low > 0 && high > low && high <= L.maxFreq)) return { error: 'The band must run from a frequency above 0 to a higher one, at most 1000000.' };
  if (!(station >= low && station <= high)) return { error: `The station must lie inside the band, from ${showSuperhetFreq(low)} to ${showSuperhetFreq(high)} ${f.unit}.` };
  if (!(inter > 0 && inter <= L.maxFreq)) return { error: 'The intermediate frequency must be above 0.' };
  if (!(q >= 1 && q <= L.maxQ)) return { error: `Q must be from 1 to ${L.maxQ}.` };
  if (f.side === 'low' && low <= 2 * inter) return { error: `With the oscillator below the station, the band must start above 2 × IF = ${showSuperhetFreq(2 * inter)} ${f.unit}.` };
  return { values: { low, high, station, inter, q, stages: f.stages, side: f.side, unit: f.unit } };
}

/** How much weaker a tuned circuit passes f than its centre frequency f0 (1 at the centre). */
export function superhetRejection(q: number, f0: number, f: number): number {
  return Math.hypot(1, q * (f / f0 - f0 / f));
}

export function solveSuperhet(input: SuperhetInput): SuperhetResult {
  const { low, high, station, inter, q, stages, side, unit } = input;
  const sign = side === 'high' ? 1 : -1;
  const oscillator = station + sign * inter;
  const image = station + 2 * sign * inter;
  const rho = Math.abs(image / station - station / image);
  const one = superhetRejection(q, station, image);
  const alpha = one ** stages;
  const db = 20 * Math.log10(alpha);
  const loRange: [number, number] = [low + sign * inter, high + sign * inter];
  const tuning = loRange[1] / loRange[0];
  const imageInBand = image >= low && image <= high;
  const bandSafe = high - low < 2 * inter;
  const [s, F] = [showSuperhet, showSuperhetFreq];
  const op = side === 'high' ? '+' : '−';
  return {
    input,
    oscillator,
    image,
    rho,
    alpha,
    db,
    loRange,
    tuning,
    capRatio: tuning ** 2,
    imageInBand,
    bandSafe,
    lines: [
      `Oscillator: f_LO = f_s ${op} IF = ${F(station)} ${op} ${F(inter)} = ${F(oscillator)} ${unit}.`,
      `Image: f_i = f_s ${op} 2·IF = ${F(station)} ${op} ${F(2 * inter)} = ${F(image)} ${unit}. It is also ${F(inter)} ${unit} away from the oscillator, on the other side.`,
      `ρ = |f_i/f_s − f_s/f_i| = ${s(rho)}, so one tuned circuit rejects the image √(1 + Q²ρ²) = ${s(one)} times.`,
      stages > 1 ? `${stages} tuned circuits multiply: ${s(one)}^${stages} = ${s(alpha)} times, which is ${s(db)} dB.` : `In decibels: 20 log₁₀ ${s(alpha)} = ${s(db)} dB.`,
      `Over the band the oscillator runs from ${F(loRange[0])} to ${F(loRange[1])} ${unit}, a ratio of ${s(tuning)}. Its capacitor must change by that ratio squared, ${s(tuning ** 2)} to 1.`,
      bandSafe
        ? `The band is ${F(high - low)} ${unit} wide, less than 2·IF, so no station in it is the image of another.`
        : `The band is ${F(high - low)} ${unit} wide, not less than 2·IF = ${F(2 * inter)} ${unit}, so some stations are images of others.${imageInBand ? ' This image is one of them.' : ''}`,
    ],
    answer: `Tuned to ${F(station)} ${unit}, the oscillator runs at ${F(oscillator)} ${unit} and the image is at ${F(image)} ${unit}, rejected by ${s(db)} dB.`,
  };
}
