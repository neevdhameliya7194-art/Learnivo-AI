/**
 * Wind turbine by actuator-disc (momentum) theory. The rotor slows the wind by the fraction a:
 *   speed at the rotor v(1 − a), far behind it v(1 − 2a)
 *   Cp = 4a(1 − a)², largest at a = 1/3 where Cp = 16/27 (the Betz limit); CT = 4a(1 − a)
 * Deterministic, no AI.
 */

export interface WindInput {
  /** Rotor diameter, m. */
  d: number;
  /** Wind speed, m/s. */
  v: number;
  /** Air density, kg/m³. */
  rho: number;
  /** Axial induction factor, 0 to 0.5. */
  a: number;
  /** Rotor speed, turns per minute. */
  rpm: number;
}

export interface WindResult {
  input: WindInput;
  area: number;
  /** W */
  windPower: number;
  cp: number;
  ct: number;
  power: number;
  /** N */
  thrust: number;
  vRotor: number;
  vWake: number;
  /** Share of the Betz limit reached, 0 to 1. */
  ofBetz: number;
  tipSpeed: number;
  tipRatio: number;
  /** Radius of the stream far ahead and far behind, as a share of the rotor radius. */
  rAhead: number;
  rBehind: number;
  answer: string;
}

export const BETZ = 16 / 27;

export const WIND_EXAMPLES: { label: string; d: string; v: string; rho: string; a: string; rpm: string }[] = [
  { label: 'Betz limit', d: '100', v: '10', rho: '1.225', a: '1/3', rpm: '15' },
  { label: 'Barely slowed', d: '100', v: '10', rho: '1.225', a: '0.1', rpm: '15' },
  { label: 'Slowed too much', d: '100', v: '10', rho: '1.225', a: '0.48', rpm: '15' },
  { label: 'Rooftop turbine', d: '2.5', v: '6', rho: '1.2', a: '0.2', rpm: '300' },
];

/** Four significant figures, with a real minus sign. */
export function fmtWind(v: number): string {
  if (Math.abs(v) < 1e-12) return '0';
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

/** Watts as W, kW or MW. */
export function fmtWindPower(w: number): string {
  if (w >= 999950) return `${fmtWind(w / 1e6)} MW`;
  return w >= 999.95 ? `${fmtWind(w / 1e3)} kW` : `${fmtWind(w)} W`;
}

export function parseWind(dText: string, vText: string, rhoText: string, aText: string, rpmText: string): { values?: WindInput; error?: string } {
  const num = (s: string) => (/^(\d+\.?\d*|\.\d+)$/.test(s.trim()) ? Number(s) : NaN);
  const frac = /^(\d+)\s*\/\s*(\d+)$/.exec(aText.trim());
  const [d, v, rho, rpm] = [num(dText), num(vText), num(rhoText), num(rpmText)];
  const a = frac ? Number(frac[1]) / Number(frac[2]) : num(aText);
  if (!(d >= 0.5 && d <= 300)) return { error: 'The rotor diameter is a number from 0.5 to 300 m.' };
  if (!(v >= 1 && v <= 30)) return { error: 'The wind speed is a number from 1 to 30 m/s.' };
  if (!(rho >= 0.8 && rho <= 1.5)) return { error: 'The air density is a number from 0.8 to 1.5 kg/m³. At sea level it is about 1.225.' };
  if (!(a >= 0 && a <= 0.5)) return { error: 'The slowing factor a is from 0 to 0.5, and may be a fraction such as 1/3.' };
  if (!(rpm >= 0 && rpm <= 2000)) return { error: 'The rotor speed is a number from 0 to 2000 turns per minute.' };
  return { values: { d, v, rho, a, rpm } };
}

export const windCp = (a: number): number => 4 * a * (1 - a) ** 2;

export function solveWind(input: WindInput): WindResult {
  const { d, v, rho, a, rpm } = input;
  const area = (Math.PI / 4) * d * d;
  const windPower = 0.5 * rho * area * v ** 3;
  const cp = windCp(a);
  const ct = 4 * a * (1 - a);
  const power = cp * windPower;
  const tipSpeed = (Math.PI * d * rpm) / 60;
  const answer = `The rotor takes ${fmtWindPower(power)} out of the ${fmtWindPower(windPower)} in the wind: Cp = ${fmtWind(cp)}, which is ${fmtWind((cp / BETZ) * 100)}% of the Betz limit.`;
  return {
    input,
    area,
    windPower,
    cp,
    ct,
    power,
    thrust: 0.5 * rho * area * v * v * ct,
    vRotor: v * (1 - a),
    vWake: v * (1 - 2 * a),
    ofBetz: cp / BETZ,
    tipSpeed,
    tipRatio: tipSpeed / v,
    rAhead: Math.sqrt(1 - a),
    rBehind: a < 0.5 ? Math.sqrt((1 - a) / (1 - 2 * a)) : Infinity,
    answer,
  };
}
