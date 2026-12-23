/**
 * Cavitation at the inlet of a pump that takes water from an open tank.
 *   V = 4Q/(πD²), hf = (f·L/D + K)·V²/2g
 *   NPSH available = (p_atm − p_v)/(ρg) − z − hf, z = height of the pump above the water (negative below it).
 * No cavitation while NPSH available ≥ NPSH required (from the maker of the pump).
 * Vapour pressure and density of water come from steam-table values every 10 °C: ln p is taken as a
 * straight line in 1/T between them, the density as a straight line in T. g = 9.81. Deterministic, no AI.
 */

export const NPSH_G = 9.81;
/** Saturation pressure in kPa and density in kg/m³ at 0, 10, … 100 °C. */
const PV = [0.6113, 1.2281, 2.3392, 4.2469, 7.3851, 12.352, 19.947, 31.202, 47.416, 70.183, 101.42];
const RHO = [999.8, 999.7, 998.2, 995.6, 992.2, 988.0, 983.2, 977.7, 971.8, 965.3, 958.4];

export interface NpshInput {
  /** kPa, absolute. */
  patm: number;
  /** °C. */
  temp: number;
  /** m; negative when the pump is below the water. */
  lift: number;
  /** L/s. */
  flow: number;
  /** mm. */
  diameter: number;
  /** m. */
  length: number;
  f: number;
  k: number;
  /** m. */
  required: number;
}

export interface NpshResult {
  input: NpshInput;
  pv: number;
  rho: number;
  velocity: number;
  /** Heads in m. */
  air: number;
  vapour: number;
  loss: number;
  available: number;
  margin: number;
  maxLift: number;
  /** Absolute pressure at the pump inlet if the velocity head is taken off, kPa. */
  inlet: number;
  cavitates: boolean;
  working: string[];
  answer: string;
}

export const showNpsh = (v: number): string => String(Number(v.toPrecision(4)) + 0).replace('-', '−');

export function waterAt(temp: number): { pv: number; rho: number } {
  const i = Math.min(9, Math.floor(temp / 10));
  const t = temp / 10 - i;
  const inv = (c: number) => 1 / (c + 273.15);
  const u = (inv(temp) - inv(10 * i)) / (inv(10 * i + 10) - inv(10 * i));
  return { pv: PV[i]! * (PV[i + 1]! / PV[i]!) ** u, rho: RHO[i]! + (RHO[i + 1]! - RHO[i]!) * t };
}

export function solveNpsh(input: NpshInput): NpshResult {
  const { patm, temp, lift, flow, diameter, length, f, k, required } = input;
  const s = showNpsh;
  const { pv, rho } = waterAt(temp);
  const d = diameter / 1000;
  const velocity = (4 * (flow / 1000)) / (Math.PI * d * d);
  const kinetic = (velocity * velocity) / (2 * NPSH_G);
  const loss = ((f * length) / d + k) * kinetic;
  const head = (kpa: number) => (kpa * 1000) / (rho * NPSH_G);
  const air = head(patm);
  const vapour = head(pv);
  const available = air - vapour - lift - loss;
  const margin = available - required;
  const maxLift = lift + margin;
  const inlet = ((air - lift - loss - kinetic) * rho * NPSH_G) / 1000;
  const cavitates = margin < -1e-9;
  const z = lift < 0 ? `(${s(lift)})` : s(lift);
  const working = [
    `Water at ${s(temp)} °C: vapour pressure ${s(pv)} kPa, density ${s(rho)} kg/m³`,
    `Air pressure as a head: ${s(patm)} kPa / ρg = ${s(air)} m`,
    `Vapour pressure as a head: ${s(pv)} kPa / ρg = ${s(vapour)} m`,
    `V = 4Q/(πD²) = ${s(velocity)} m/s, V²/2g = ${s(kinetic)} m`,
    `Losses: (${s(f)} × ${s(length)} / ${s(d)} + ${s(k)}) × ${s(kinetic)} = ${s(loss)} m`,
    `NPSH available = ${s(air)} − ${s(vapour)} − ${z} − ${s(loss)} = ${s(available)} m`,
    `Highest place for the pump: ${s(lift)} + (${s(available)} − ${s(required)}) = ${s(maxLift)} m above the water`,
  ];
  const place = maxLift >= 0 ? `at most ${s(maxLift)} m above the water` : `at least ${s(-maxLift)} m below the water level`;
  const answer = cavitates
    ? `Cavitation: ${s(available)} m of NPSH is available, but the pump needs ${s(required)} m. It must sit ${place}.`
    : `No cavitation: ${s(available)} m of NPSH is available and the pump needs ${s(required)} m. It ${maxLift >= 0 ? 'may' : 'must'} sit ${place}.`;
  return { input, pv, rho, velocity, air, vapour, loss, available, margin, maxLift, inlet, cavitates, working, answer };
}

export function parseNpsh(t: Record<keyof NpshInput, string>): { values?: NpshInput; error?: string } {
  const num = (s: string) => {
    const v = s.trim().replace('−', '-');
    return /^-?(\d+\.?\d*|\.\d+)$/.test(v) ? Number(v) : NaN;
  };
  const rows: [keyof NpshInput, number, number, string][] = [
    ['patm', 20, 200, 'The air pressure must be 20 to 200 kPa.'],
    ['temp', 0, 100, 'The water temperature must be 0 to 100 °C.'],
    ['lift', -50, 50, 'The height of the pump must be −50 to 50 m; use a minus sign below the water.'],
    ['flow', 0.01, 5000, 'The flow must be 0.01 to 5000 L/s.'],
    ['diameter', 10, 3000, 'The pipe diameter must be 10 to 3000 mm.'],
    ['length', 0, 1000, 'The pipe length must be 0 to 1000 m.'],
    ['f', 0, 0.1, 'The friction factor must be 0 to 0.1.'],
    ['k', 0, 100, 'The sum of the loss factors K must be 0 to 100.'],
    ['required', 0.1, 50, 'The required NPSH must be 0.1 to 50 m.'],
  ];
  const values = {} as NpshInput;
  for (const [key, lo, hi, error] of rows) {
    const v = num(t[key]);
    if (!(v >= lo && v <= hi)) return { error };
    values[key] = v;
  }
  const v = (4 * (values.flow / 1000)) / (Math.PI * (values.diameter / 1000) ** 2);
  if (v > 15) return { error: `The water would move at ${showNpsh(v)} m/s. Use a wider pipe or less flow (up to 15 m/s).` };
  return { values };
}
