/**
 * Lead and lag compensators of the form Gc(s) = (1 + T·s) / (1 + a·T·s).
 *   a < 1: lead network (zero at −1/T nearer the origin than the pole at −1/(aT)), adds phase.
 *   a > 1: lag network (pole nearer the origin), takes phase away but cuts high-frequency gain.
 * The extreme phase is φm = asin((1 − a)/(1 + a)), at ωm = 1/(T·√a), the geometric mean of the
 * two corner frequencies, where |Gc| = 1/√a. The high-frequency gain is 1/a.
 * Lead design from a wanted phase lead φm at a wanted frequency ωm:
 *   a = (1 − sin φm)/(1 + sin φm),  T = 1/(ωm·√a).
 * Deterministic, no AI.
 */
import { sig4 } from './thermo';

export const LEADLAG_LIMITS = { minT: 1e-6, maxT: 1e6, minA: 0.001, maxA: 1000, minPhi: 1, maxPhi: 75, maxW: 1e6 } as const;

export type LeadLagMode = 'analyse' | 'design';

export interface LeadLagInput {
  mode: LeadLagMode;
  /** Analyse: T (s) and a. Design: the wanted phase lead (degrees) and frequency (rad/s). */
  first: number;
  second: number;
}

export interface LeadLagPoint {
  w: number;
  db: number;
  phase: number;
}

export interface LeadLagResult {
  input: LeadLagInput;
  T: number;
  a: number;
  kind: 'lead' | 'lag';
  zero: number;
  pole: number;
  /** Extreme phase in degrees: positive for lead, negative for lag. */
  phiM: number;
  wM: number;
  /** Gain at ωm (dB). */
  dbM: number;
  /** Gain at high frequency (dB): −20·log10(a). */
  dbHigh: number;
  /** Rows at a tenth of the lower corner, both corners, ωm and ten times the upper corner. */
  table: { label: string; point: LeadLagPoint }[];
  answer: string;
}

const deg = (r: number) => (r * 180) / Math.PI;
const rad = (d: number) => (d * Math.PI) / 180;

/** Magnitude (dB) and phase (degrees) of (1 + jωT)/(1 + jωaT). */
export function leadLagAt(T: number, a: number, w: number): LeadLagPoint {
  const num = 1 + (w * T) ** 2;
  const den = 1 + (w * a * T) ** 2;
  return { w, db: 10 * Math.log10(num / den), phase: deg(Math.atan(w * T) - Math.atan(w * a * T)) };
}

/** Straight-line magnitude (dB): flat at 0, a ±20 dB/decade slope between the corners, flat at −20·log10(a). */
export function leadLagAsymDb(T: number, a: number, w: number): number {
  const lo = Math.min(1 / T, 1 / (a * T));
  const hi = Math.max(1 / T, 1 / (a * T));
  const end = -20 * Math.log10(a);
  if (w <= lo) return 0;
  if (w >= hi) return end;
  return (end * Math.log10(w / lo)) / Math.log10(hi / lo);
}

export function parseLeadLag(mode: LeadLagMode, firstT: string, secondT: string): { values?: LeadLagInput; error?: string } {
  const L = LEADLAG_LIMITS;
  const n = (s: string) => (s.trim() === '' ? NaN : Number(s.trim().replace(/−/g, '-')));
  const first = n(firstT);
  const second = n(secondT);
  if (mode === 'analyse') {
    if (!Number.isFinite(first)) return { error: 'Enter the time constant T in seconds, such as 1.' };
    if (first < L.minT || first > L.maxT) return { error: 'T must be between 0.000001 s and 1,000,000 s.' };
    if (!Number.isFinite(second)) return { error: 'Enter a as a number: below 1 for a lead network, above 1 for a lag network.' };
    if (second === 1) return { error: 'a = 1 makes the network a plain wire: choose a below 1 (lead) or above 1 (lag).' };
    if (second < L.minA || second > L.maxA) return { error: 'a must be between 0.001 and 1000.' };
  } else {
    if (!Number.isFinite(first)) return { error: 'Enter the phase lead wanted, in degrees, such as 40.' };
    if (first < L.minPhi || first > L.maxPhi) return { error: 'The phase lead must be between 1° and 75°; for more, use two lead stages.' };
    if (!Number.isFinite(second)) return { error: 'Enter the frequency ωm in rad/s where the lead is wanted, such as 5.' };
    if (second <= 0 || second > L.maxW) return { error: 'ωm must be above 0 and at most 1,000,000 rad/s.' };
  }
  return { values: { mode, first, second } };
}

export function solveLeadLag(input: LeadLagInput): LeadLagResult {
  let T: number;
  let a: number;
  if (input.mode === 'analyse') {
    T = input.first;
    a = input.second;
  } else {
    const s = Math.sin(rad(input.first));
    a = (1 - s) / (1 + s);
    T = 1 / (input.second * Math.sqrt(a));
  }
  const kind = a < 1 ? 'lead' : 'lag';
  const zero = -1 / T;
  const pole = -1 / (a * T);
  const phiM = deg(Math.asin((1 - a) / (1 + a)));
  const wM = 1 / (T * Math.sqrt(a));
  const dbM = -10 * Math.log10(a);
  const dbHigh = -20 * Math.log10(a);
  const lo = Math.min(1 / T, 1 / (a * T));
  const hi = Math.max(1 / T, 1 / (a * T));
  const table = [
    { label: 'Lower corner ÷ 10', w: lo / 10 },
    { label: 'Lower corner', w: lo },
    { label: 'ωm', w: wM },
    { label: 'Upper corner', w: hi },
    { label: 'Upper corner × 10', w: hi * 10 },
  ].map((x) => ({ label: x.label, point: leadLagAt(T, a, x.w) }));
  const answer =
    kind === 'lead'
      ? `Lead network: up to ${sig4(phiM)}° of phase lead at ωm = ${sig4(wM)} rad/s, where the gain is +${sig4(dbM)} dB. Zero at ${sig4(zero)}, pole at ${sig4(pole)}.`
      : `Lag network: up to ${sig4(-phiM)}° of phase lag at ωm = ${sig4(wM)} rad/s; high frequencies are cut by ${sig4(-dbHigh)} dB. Pole at ${sig4(pole)}, zero at ${sig4(zero)}.`;
  return { input, T, a, kind, zero, pole, phiM, wM, dbM, dbHigh, table, answer };
}
