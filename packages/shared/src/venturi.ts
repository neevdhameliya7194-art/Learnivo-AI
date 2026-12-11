/**
 * Flow measurement with a venturi meter or an orifice meter and a differential U-tube manometer.
 * The manometer reading x of a liquid of specific gravity S_m under (or over) the flowing liquid
 * S gives the pressure head difference h = x |S_m ÷ S − 1|; then
 * Q_th = a1 a2 √(2gh) ÷ √(a1² − a2²) and Q = C_d Q_th. Deterministic, no AI.
 */

export type MeterKind = 'venturi' | 'orifice';

export interface VenturiInput {
  kind: MeterKind;
  /** Pipe (inlet) diameter, mm. */
  d1: number;
  /** Throat or orifice diameter, mm. */
  d2: number;
  cd: number;
  /** Manometer reading, cm. */
  x: number;
  /** Specific gravity of the manometer liquid. */
  sm: number;
  /** Specific gravity of the flowing liquid. */
  s: number;
}

export interface VenturiResult {
  input: VenturiInput;
  a1: number;
  a2: number;
  beta: number;
  /** Pressure head difference, metres of the flowing liquid. */
  h: number;
  /** Pressure difference, kPa. */
  dp: number;
  qTh: number;
  q: number;
  /** Actual mean velocities at the pipe and throat, m/s. */
  v1: number;
  v2: number;
  /** Mass flow, kg/s. */
  mass: number;
  lines: string[];
  answer: string;
}

export const G_VENTURI = 9.81;
const s4 = (x: number) => (Math.abs(x) < 5e-10 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
export const showVenturi = s4;

function num(text: string, what: string, lo: number, hi: number): { value?: number; error?: string } {
  const t = text.trim();
  const v = Number(t);
  if (!t || !Number.isFinite(v)) return { error: `Enter ${what} as a number.` };
  if (v < lo || v > hi) return { error: `Keep ${what} between ${lo} and ${hi}.` };
  return { value: v };
}

export function parseVenturi(kind: MeterKind, d1: string, d2: string, cd: string, x: string, sm: string, s: string): { values?: VenturiInput; error?: string } {
  const a = num(d1, 'the pipe diameter (mm)', 5, 3000);
  if (a.error) return { error: a.error };
  const b = num(d2, `the ${kind === 'venturi' ? 'throat' : 'orifice'} diameter (mm)`, 1, 3000);
  if (b.error) return { error: b.error };
  if (b.value! >= a.value!) return { error: `The ${kind === 'venturi' ? 'throat' : 'orifice'} must be smaller than the pipe.` };
  const c = num(cd, 'the coefficient of discharge', 0.3, 1);
  if (c.error) return { error: c.error };
  const r = num(x, 'the manometer reading (cm)', 0, 1000);
  if (r.error) return { error: r.error };
  const m = num(sm, 'the specific gravity of the manometer liquid', 0.01, 30);
  if (m.error) return { error: m.error };
  const f = num(s, 'the specific gravity of the flowing liquid', 0.01, 30);
  if (f.error) return { error: f.error };
  if (m.value === f.value) return { error: 'The manometer liquid must differ from the flowing liquid, or the reading means nothing.' };
  return { values: { kind, d1: a.value!, d2: b.value!, cd: c.value!, x: r.value!, sm: m.value!, s: f.value! } };
}

export function solveVenturi(input: VenturiInput): VenturiResult {
  const { kind, d1, d2, cd, x, sm, s } = input;
  const D = d1 / 1000;
  const d = d2 / 1000;
  const a1 = (Math.PI / 4) * D * D;
  const a2 = (Math.PI / 4) * d * d;
  const beta = d / D;
  const ratio = sm / s;
  const h = (x / 100) * Math.abs(ratio - 1);
  const rho = 1000 * s;
  const dp = (rho * G_VENTURI * h) / 1000;
  const qTh = (a1 * a2 * Math.sqrt(2 * G_VENTURI * h)) / Math.sqrt(a1 * a1 - a2 * a2);
  const q = cd * qTh;
  const v1 = q / a1;
  const v2 = q / a2;
  const mass = rho * q;
  const name = kind === 'venturi' ? 'throat' : 'orifice';
  const lines = [
    `a1 = π/4 × ${s4(D)}² = ${s4(a1)} m²; a2 = π/4 × ${s4(d)}² = ${s4(a2)} m² (${name}); β = d/D = ${s4(beta)}`,
    ratio > 1
      ? `h = x (S_m/S − 1) = ${s4(x / 100)} × (${s4(sm)}/${s4(s)} − 1) = ${s4(h)} m of the flowing liquid`
      : `Lighter manometer liquid (inverted U-tube): h = x (1 − S_m/S) = ${s4(x / 100)} × (1 − ${s4(sm)}/${s4(s)}) = ${s4(h)} m of the flowing liquid`,
    `Δp = ρgh = ${s4(rho)} × 9.81 × ${s4(h)} = ${s4(dp)} kPa`,
    `Q_th = a1 a2 √(2gh) ÷ √(a1² − a2²) = ${s4(qTh)} m³/s`,
    `Q = C_d × Q_th = ${s4(cd)} × ${s4(qTh)} = ${s4(q)} m³/s = ${s4(q * 1000)} L/s, a mass flow of ${s4(mass)} kg/s`,
    `Mean velocity ${s4(v1)} m/s in the pipe and ${s4(v2)} m/s through the ${name}`,
  ];
  const answer = `Discharge ${s4(q)} m³/s (${s4(q * 1000)} L/s) from a head difference of ${s4(h)} m.`;
  return { input, a1, a2, beta, h, dp, qTh, q, v1, v2, mass, lines, answer };
}
