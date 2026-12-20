/**
 * Available energy (exergy of heat) and the loss of it in irreversible heat transfer, with the
 * surroundings (dead state) at T0.
 *   Heat Q from a reservoir at T: available AE = Q·(1 − T0/T), unavailable UE = T0·Q/T.
 *   Q passed from T1 down to T2: loss of AE = T0·Q·(1/T2 − 1/T1) = T0·S_gen (Gouy–Stodola).
 *   A finite body (m, c) cooled from T to T0: Q = m·c·(T − T0), UE = T0·m·c·ln(T/T0), AE = Q − UE.
 * Temperatures are typed in °C and converted with T(K) = t + 273.15. Deterministic, no AI.
 */

export type ExergyMode = 'transfer' | 'body';

export interface ExergyInput {
  mode: ExergyMode;
  /** transfer: heat Q in kJ. */
  q: number;
  /** transfer: source temperature; body: initial temperature (°C). */
  t1: number;
  /** transfer: receiving temperature (°C). */
  t2: number;
  /** Surroundings (°C). */
  t0: number;
  /** body: mass (kg) and specific heat (kJ/kg·K). */
  m: number;
  c: number;
}

export interface ExergyResult {
  input: ExergyInput;
  /** Kelvin temperatures. */
  T1: number;
  T2: number;
  T0: number;
  /** Heat in kJ. */
  q: number;
  /** Available and unavailable energy of the heat at the source (or of the body). */
  ae1: number;
  ue1: number;
  /** transfer only: the same heat at T2. */
  ae2: number;
  ue2: number;
  /** transfer only: entropy changes in kJ/K. */
  ds1: number;
  ds2: number;
  sgen: number;
  loss: number;
  /** body only: entropy given out by the body, m·c·ln(T/T0), kJ/K. */
  dsBody: number;
  /** Fraction of the heat that is available. */
  fraction: number;
  working: string[];
  answer: string;
}

export const EXERGY_LIMITS = { maxT: 3000, minT: -200 } as const;

export function fmtExergy(v: number): string {
  if (Math.abs(v) < 1e-12) return '0';
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

const K = (t: number) => t + 273.15;
/** Kelvin to two decimals, so 363.15 does not show as 363.1. */
const fk = (v: number) => String(Math.round(v * 100) / 100);

function num(text: string): number | undefined {
  const t = text.trim().replace('−', '-');
  if (!/^-?\d*\.?\d+(e-?\d+)?$/i.test(t)) return undefined;
  return Number(t);
}

export function parseExergy(mode: ExergyMode, f: { q: string; t1: string; t2: string; t0: string; m: string; c: string }): { values?: ExergyInput; error?: string } {
  const t0 = num(f.t0);
  if (t0 === undefined || t0 < EXERGY_LIMITS.minT || t0 > EXERGY_LIMITS.maxT) return { error: 'Type the surroundings temperature t0 in °C, from −200 to 3000.' };
  const t1 = num(f.t1);
  if (t1 === undefined || t1 > EXERGY_LIMITS.maxT) return { error: `Type the ${mode === 'transfer' ? 'source' : 'body'} temperature in °C, up to 3000.` };
  if (t1 <= t0) return { error: `The ${mode === 'transfer' ? 'source' : 'body'} must be hotter than the surroundings (t0 = ${t0} °C).` };
  if (mode === 'transfer') {
    const q = num(f.q);
    if (q === undefined || q <= 0 || q > 1e9) return { error: 'The heat Q is a positive number of kJ.' };
    const t2 = num(f.t2);
    if (t2 === undefined) return { error: 'Type the temperature the heat flows into, in °C.' };
    if (t2 > t1) return { error: 'Heat flows on its own only from hot to cold, so t2 cannot be above t1.' };
    if (t2 < t0) return { error: `The receiving temperature t2 cannot be below the surroundings (t0 = ${t0} °C).` };
    return { values: { mode, q, t1, t2, t0, m: 0, c: 0 } };
  }
  const m = num(f.m);
  if (m === undefined || m <= 0 || m > 1e6) return { error: 'The mass m is a positive number of kg.' };
  const c = num(f.c);
  if (c === undefined || c <= 0 || c > 100) return { error: 'The specific heat c is a positive number of kJ/kg·K, such as 4.187 for water.' };
  return { values: { mode, q: 0, t1, t2: t0, t0, m, c } };
}

export function solveExergy(input: ExergyInput): ExergyResult {
  const T1 = K(input.t1);
  const T0 = K(input.t0);
  const T2 = input.mode === 'transfer' ? K(input.t2) : T0;
  const f = fmtExergy;
  if (input.mode === 'body') {
    const mc = input.m * input.c;
    const q = mc * (T1 - T0);
    const dsBody = mc * Math.log(T1 / T0);
    const ue1 = T0 * dsBody;
    const ae1 = q - ue1;
    const fraction = ae1 / q;
    const working = [
      `T = ${f(input.t1)} + 273.15 = ${fk(T1)} K, T0 = ${fk(T0)} K.`,
      `Q = m·c·(T − T0) = ${f(input.m)} × ${f(input.c)} × ${f(T1 - T0)} = ${f(q)} kJ.`,
      `Entropy given out = m·c·ln(T/T0) = ${f(mc)} × ln(${fk(T1)}/${fk(T0)}) = ${f(dsBody)} kJ/K.`,
      `Unavailable = T0 × that = ${f(ue1)} kJ; available = Q − unavailable = ${f(ae1)} kJ.`,
    ];
    const answer = `Cooling the body from ${f(input.t1)} °C to the surroundings at ${f(input.t0)} °C gives out ${f(q)} kJ of heat, of which ${f(ae1)} kJ (${f(fraction * 100)}%) is available energy that an ideal engine could turn into work and ${f(ue1)} kJ is unavailable.`;
    return { input, T1, T2, T0, q, ae1, ue1, ae2: ae1, ue2: ue1, ds1: dsBody, ds2: dsBody, sgen: 0, loss: 0, dsBody, fraction, working, answer };
  }
  const q = input.q;
  const ds1 = q / T1;
  const ds2 = q / T2;
  const ue1 = T0 * ds1;
  const ae1 = q - ue1;
  const ue2 = T0 * ds2;
  const ae2 = q - ue2;
  const sgen = ds2 - ds1;
  const loss = T0 * sgen;
  const fraction = ae1 / q;
  const working = [
    `T1 = ${fk(T1)} K, T2 = ${fk(T2)} K, T0 = ${fk(T0)} K.`,
    `At T1: available = Q·(1 − T0/T1) = ${f(q)} × (1 − ${fk(T0)}/${fk(T1)}) = ${f(ae1)} kJ; unavailable = ${f(ue1)} kJ.`,
    `At T2: available = Q·(1 − T0/T2) = ${f(ae2)} kJ; unavailable = ${f(ue2)} kJ.`,
    `Entropy generated = Q/T2 − Q/T1 = ${f(ds2)} − ${f(ds1)} = ${f(sgen)} kJ/K; loss = T0 × S_gen = ${f(loss)} kJ.`,
  ];
  const answer =
    sgen === 0
      ? `Heat of ${f(q)} kJ at ${f(input.t1)} °C has ${f(ae1)} kJ available (${f(fraction * 100)}%) with surroundings at ${f(input.t0)} °C; passing it to the same temperature loses nothing.`
      : `Of ${f(q)} kJ of heat at ${f(input.t1)} °C, ${f(ae1)} kJ is available with surroundings at ${f(input.t0)} °C; after flowing down to ${f(input.t2)} °C only ${f(ae2)} kJ is, so ${f(loss)} kJ of available energy is lost (T0 × entropy generated ${f(sgen)} kJ/K).`;
  return { input, T1, T2, T0, q, ae1, ue1, ae2, ue2, ds1, ds2, sgen, loss, dsBody: 0, fraction, working, answer };
}
