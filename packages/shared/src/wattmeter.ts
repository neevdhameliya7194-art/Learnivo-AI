/**
 * The two-wattmeter method for a balanced three-phase, three-wire load.
 * Wattmeter W1 has its current coil in line R and its voltage coil across R and B; W2 has its
 * current coil in line Y and its voltage coil across Y and B (B is the common line, phase sequence
 * RYB). With φ the load angle (positive when the current lags):
 *   W1 = VL × IL × cos(30° − φ),  W2 = VL × IL × cos(30° + φ)
 *   P = W1 + W2 = √3 VL IL cos φ,  Q = √3 (W1 − W2),  tan φ = √3 (W1 − W2) / (W1 + W2).
 * Works both ways: from the load to the two readings, or from the readings back to the power
 * factor. Deterministic, no AI.
 */
import { sig4 } from './thermo';

export type WattmeterMode = 'load' | 'readings';
export type WattmeterNature = 'lagging' | 'leading';

export interface WattmeterInput {
  mode: WattmeterMode;
  /** Line voltage in volts (RMS). */
  vl: number;
  /** Load mode: line current in amperes, power factor 0…1 and whether the current lags or leads. */
  il?: number;
  pf?: number;
  nature?: WattmeterNature;
  /** Readings mode: the two wattmeter readings in watts (one may be negative). */
  w1?: number;
  w2?: number;
}

export interface WattmeterResult {
  input: WattmeterInput;
  /** Load angle in degrees: positive lagging, negative leading. */
  phi: number;
  pf: number;
  nature: 'lagging' | 'leading' | 'unity';
  vl: number;
  il: number;
  w1: number;
  w2: number;
  /** Watts, VAR (signed: positive when the load absorbs reactive power) and VA. */
  p: number;
  q: number;
  s: number;
  /** Which meter reads below zero (its connections must be reversed), if either. */
  negative: 'W1' | 'W2' | null;
  /** Which meter reads exactly zero, if either (power factor 0.5). */
  zero: 'W1' | 'W2' | null;
  steps: string[];
  note: string;
  answer: string;
}

export const WATTMETER_LIMITS = { maxVolts: 1e6, maxAmps: 1e6, maxWatts: 1e9 } as const;

const NUM = /^[-−]?(\d+(\.\d+)?|\.\d+)$/;
const num = (s: string) => Number(s.trim().replace('−', '-'));
const deg = (rad: number) => (rad * 180) / Math.PI;
const rad = (d: number) => (d * Math.PI) / 180;

/** Watts, VAR or VA, scaled to kilo when large, to 4 significant figures. */
export const wattmeterPower = (x: number, unit: 'W' | 'VAR' | 'VA'): string => (Math.abs(x) >= 1000 ? `${sig4(x / 1000)} k${unit}` : `${sig4(x)} ${unit}`);

export function parseWattmeter(
  mode: WattmeterMode,
  vlText: string,
  ilText: string,
  pfText: string,
  nature: WattmeterNature,
  w1Text: string,
  w2Text: string,
): { values?: WattmeterInput; error?: string } {
  const vl = vlText.trim();
  if (!NUM.test(vl) || num(vl) <= 0) return { error: 'Type the line voltage in volts as a positive number, like 400.' };
  if (num(vl) > WATTMETER_LIMITS.maxVolts) return { error: 'Use a line voltage of at most 1,000,000 V.' };
  if (mode === 'load') {
    const il = ilText.trim();
    if (!NUM.test(il) || num(il) <= 0) return { error: 'Type the line current in amperes as a positive number, like 10.' };
    if (num(il) > WATTMETER_LIMITS.maxAmps) return { error: 'Use a line current of at most 1,000,000 A.' };
    const pf = pfText.trim();
    if (!NUM.test(pf) || num(pf) < 0 || num(pf) > 1) return { error: 'The power factor is a number from 0 to 1, like 0.8.' };
    return { values: { mode, vl: num(vl), il: num(il), pf: num(pf), nature } };
  }
  const a = w1Text.trim();
  const b = w2Text.trim();
  if (!NUM.test(a)) return { error: 'Type the reading of W1 in watts, like 2000. Use a minus sign if it reads backwards.' };
  if (!NUM.test(b)) return { error: 'Type the reading of W2 in watts, like 1000. Use a minus sign if it reads backwards.' };
  const w1 = num(a);
  const w2 = num(b);
  if (Math.abs(w1) > WATTMETER_LIMITS.maxWatts || Math.abs(w2) > WATTMETER_LIMITS.maxWatts) return { error: 'Use readings of at most 1,000,000,000 W.' };
  if (w1 + w2 <= 0) return { error: 'W1 + W2 is the total power taken by the load, so it must be more than zero. One reading may be negative, but not by more than the other is positive.' };
  return { values: { mode, vl: num(vl), w1, w2 } };
}

function regime(phi: number, pf: number, negative: 'W1' | 'W2' | null, zero: 'W1' | 'W2' | null): string {
  if (Math.abs(phi) < 1e-9) return 'At unity power factor the two wattmeters read the same: each carries half the total power.';
  if (zero) return `At power factor 0.5 (φ = 60°) ${zero} reads zero and the other wattmeter carries all the power.`;
  if (negative) return `The power factor ${sig4(pf)} is below 0.5 (|φ| > 60°), so ${negative} reads negative: its pointer kicks backwards, its current-coil connections are reversed to get a reading, and that reading is counted as negative.`;
  return `The power factor ${sig4(pf)} is above 0.5 (|φ| < 60°), so both wattmeters read positive and the ${phi > 0 ? 'higher reading is W1 (lagging load)' : 'higher reading is W2 (leading load)'}.`;
}

export function solveWattmeter(input: WattmeterInput): WattmeterResult {
  const vl = input.vl;
  const r3 = Math.sqrt(3);
  let phi: number;
  let il: number;
  let w1: number;
  let w2: number;
  const steps: string[] = [];
  if (input.mode === 'load') {
    il = input.il!;
    const pf = input.pf!;
    phi = deg(Math.acos(pf)) * (input.nature === 'leading' ? -1 : 1);
    const vi = vl * il;
    w1 = vi * Math.cos(rad(30 - phi));
    w2 = vi * Math.cos(rad(30 + phi));
    // cos 90° is not exactly zero in floating point.
    if (Math.abs(w1) < vi * 1e-12) w1 = 0;
    if (Math.abs(w2) < vi * 1e-12) w2 = 0;
    steps.push(
      phi === 0 ? 'Load angle: φ = cos⁻¹(1) = 0° (unity power factor).' : `Load angle: φ = cos⁻¹(${sig4(pf)}) = ${sig4(Math.abs(phi))}° ${phi > 0 ? 'lagging, so φ = +' + sig4(phi) + '°' : 'leading, so φ = −' + sig4(-phi) + '°'}.`,
      `W1 = VL × IL × cos(30° − φ) = ${sig4(vl)} × ${sig4(il)} × cos(${sig4(30 - phi)}°) = ${wattmeterPower(w1, 'W')}.`,
      `W2 = VL × IL × cos(30° + φ) = ${sig4(vl)} × ${sig4(il)} × cos(${sig4(30 + phi)}°) = ${wattmeterPower(w2, 'W')}.`,
      `Total power: P = W1 + W2 = ${wattmeterPower(w1 + w2, 'W')}, the same as √3 × VL × IL × cos φ = √3 × ${sig4(vl)} × ${sig4(il)} × ${sig4(pf)}.`,
      `Reactive power: Q = √3 × (W1 − W2) = √3 × ${wattmeterPower(w1 - w2, 'W')} = ${wattmeterPower(r3 * (w1 - w2), 'VAR')}.`,
    );
  } else {
    w1 = input.w1!;
    w2 = input.w2!;
    const t = (r3 * (w1 - w2)) / (w1 + w2);
    phi = deg(Math.atan(t));
    il = (w1 + w2) / (r3 * vl * Math.cos(rad(phi)));
    steps.push(
      `Total power: P = W1 + W2 = ${wattmeterPower(w1, 'W')} + ${w2 < 0 ? '(' + wattmeterPower(w2, 'W') + ')' : wattmeterPower(w2, 'W')} = ${wattmeterPower(w1 + w2, 'W')}.`,
      `tan φ = √3 × (W1 − W2) / (W1 + W2) = √3 × ${sig4(w1 - w2)} / ${sig4(w1 + w2)} = ${sig4(t)}.`,
      phi === 0 ? 'φ = 0°: the readings are equal, so the power factor is 1.' : `φ = tan⁻¹(${sig4(t)}) = ${sig4(phi)}°, so the current ${phi > 0 ? 'lags' : 'leads'} and cos φ = ${sig4(Math.cos(rad(phi)))}.`,
      `Reactive power: Q = √3 × (W1 − W2) = ${wattmeterPower(r3 * (w1 - w2), 'VAR')}.`,
      `Line current: IL = P / (√3 × VL × cos φ) = ${sig4(w1 + w2)} / (√3 × ${sig4(vl)} × ${sig4(Math.cos(rad(phi)))}) = ${sig4(il)} A.`,
    );
  }
  const pf = Math.cos(rad(phi));
  const nature = Math.abs(phi) < 1e-9 ? 'unity' : phi > 0 ? 'lagging' : 'leading';
  const p = w1 + w2;
  const q = r3 * (w1 - w2);
  const s = r3 * vl * il;
  const negative = w1 < 0 ? 'W1' : w2 < 0 ? 'W2' : null;
  const zero = input.mode === 'load' && w1 === 0 ? 'W1' : input.mode === 'load' && w2 === 0 ? 'W2' : input.mode === 'readings' && (w1 === 0 || w2 === 0) ? (w1 === 0 ? 'W1' : 'W2') : null;
  const pfText = nature === 'unity' ? '1 (unity)' : `${sig4(pf)} ${nature}`;
  const answer =
    input.mode === 'load'
      ? `At power factor ${pfText} the wattmeters read W1 = ${wattmeterPower(w1, 'W')} and W2 = ${wattmeterPower(w2, 'W')}: P = W1 + W2 = ${wattmeterPower(p, 'W')} and Q = √3(W1 − W2) = ${wattmeterPower(q, 'VAR')}.`
      : `Readings of ${wattmeterPower(w1, 'W')} and ${wattmeterPower(w2, 'W')} give P = ${wattmeterPower(p, 'W')} and φ = ${sig4(phi)}°: power factor ${pfText}, line current ${sig4(il)} A.`;
  return { input, phi, pf, nature, vl, il, w1, w2, p, q, s, negative, zero, steps, note: regime(phi, pf, negative, zero), answer };
}
