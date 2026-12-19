/**
 * Transient heating or cooling of a small body in a fluid with the lumped heat capacity model:
 * the whole body is at one temperature, which is fair when the Biot number Bi = h·Lc/k < 0.1.
 *   Lc = V/A: sphere D/6, long cylinder D/4, plate of thickness L cooled on both faces L/2
 *   τ = ρ·c·Lc/h (time constant), (T − T∞)/(Ti − T∞) = e^(−t/τ)
 *   time to reach T: t = τ·ln((Ti − T∞)/(T − T∞)); heat given up per kg = c·(Ti − T).
 * Deterministic, no AI.
 */

export type LumpedShape = 'sphere' | 'cylinder' | 'plate';

export interface LumpedInput {
  shape: LumpedShape;
  /** Diameter (sphere, cylinder) or thickness (plate), mm. */
  size: number;
  /** Density kg/m³, specific heat J/(kg·K), conductivity W/(m·K). */
  rho: number;
  c: number;
  k: number;
  /** Heat transfer coefficient, W/(m²·K). */
  h: number;
  /** Initial and fluid temperatures, °C. */
  ti: number;
  tinf: number;
  /** Time of interest, s. */
  t: number;
  /** Target temperature, °C. */
  target: number;
}

export interface LumpedResult {
  input: LumpedInput;
  /** Characteristic length V/A, m. */
  lc: number;
  bi: number;
  valid: boolean;
  /** Time constant, s. */
  tau: number;
  /** Temperature at time t, °C. */
  tempAt: number;
  /** (T − T∞)/(Ti − T∞) at time t. */
  ratio: number;
  /** Time to reach the target, s. */
  tTarget: number;
  /** Heat given up per kg by time t, kJ/kg (negative when the body is heated). */
  qPerKg: number;
  /** Fraction of the most heat that can ever be exchanged, by time t. */
  fraction: number;
  /** Temperature against time from 0 to the end of the plot. */
  curve: { t: number; temp: number }[];
  lines: string[];
  answer: string;
}

export const LUMPED_SHAPES: Record<LumpedShape, { name: string; size: string; lc: string; divide: number }> = {
  sphere: { name: 'sphere', size: 'diameter D', lc: 'D/6', divide: 6 },
  cylinder: { name: 'long cylinder', size: 'diameter D', lc: 'D/4', divide: 4 },
  plate: { name: 'plate', size: 'thickness L', lc: 'L/2', divide: 2 },
};

export const LUMPED_EXAMPLES = [
  { label: 'Copper ball cooling', shape: 'sphere' as LumpedShape, size: '10', rho: '8933', c: '385', k: '401', h: '50', ti: '200', tinf: '25', t: '60', target: '100' },
  { label: 'Aluminium rod heating', shape: 'cylinder' as LumpedShape, size: '20', rho: '2700', c: '900', k: '237', h: '80', ti: '25', tinf: '300', t: '300', target: '250' },
  { label: 'Thick steel plate (Bi too big)', shape: 'plate' as LumpedShape, size: '50', rho: '7850', c: '460', k: '15', h: '500', ti: '600', tinf: '30', t: '120', target: '300' },
];

const s4 = (x: number) => (Math.abs(x) < 5e-10 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
export const showLumped = s4;

function num(text: string, what: string, lo: number, hi: number): { value?: number; error?: string } {
  const t = text.trim().replace('−', '-');
  const v = Number(t);
  if (!t || !Number.isFinite(v)) return { error: `Enter ${what} as a number.` };
  if (v < lo || v > hi) return { error: `Keep ${what} between ${s4(lo)} and ${s4(hi)}.` };
  return { value: v };
}

export function parseLumped(shape: LumpedShape, size: string, rho: string, c: string, k: string, h: string, ti: string, tinf: string, t: string, target: string): { values?: LumpedInput; error?: string } {
  const checks: [string, string, number, number][] = [
    [size, `the ${LUMPED_SHAPES[shape].size} (mm)`, 0.01, 1000],
    [rho, 'the density (kg/m³)', 1, 25000],
    [c, 'the specific heat (J/(kg·K))', 100, 5000],
    [k, 'the conductivity (W/(m·K))', 0.01, 1000],
    [h, 'the heat transfer coefficient h (W/(m²·K))', 1, 100000],
    [ti, 'the initial temperature (°C)', -100, 2000],
    [tinf, 'the fluid temperature (°C)', -100, 2000],
    [t, 'the time (s)', 0, 1000000],
    [target, 'the target temperature (°C)', -100, 2000],
  ];
  const v: number[] = [];
  for (const [text, what, lo, hi] of checks) {
    const r = num(text, what, lo, hi);
    if (r.error) return { error: r.error };
    v.push(r.value!);
  }
  const [sz, dens, cp, kk, hh, a, b, time, goal] = v as [number, number, number, number, number, number, number, number, number];
  if (a === b) return { error: 'The body already has the fluid temperature, so nothing changes. Make Ti and T∞ different.' };
  if (!(Math.min(a, b) < goal && goal < Math.max(a, b))) return { error: 'The target must lie strictly between T∞ and Ti: the body only moves toward the fluid temperature and never quite reaches it.' };
  return { values: { shape, size: sz, rho: dens, c: cp, k: kk, h: hh, ti: a, tinf: b, t: time, target: goal } };
}

export function solveLumped(input: LumpedInput): LumpedResult {
  const { shape, size, rho, c, k, h, ti, tinf, t, target } = input;
  const sh = LUMPED_SHAPES[shape];
  const lc = size / 1000 / sh.divide;
  const bi = (h * lc) / k;
  const valid = bi < 0.1;
  const tau = (rho * c * lc) / h;
  const ratio = Math.exp(-t / tau);
  const tempAt = tinf + (ti - tinf) * ratio;
  const tTarget = tau * Math.log((ti - tinf) / (target - tinf));
  const qPerKg = (c * (ti - tempAt)) / 1000;
  const fraction = 1 - ratio;
  const end = Math.max(t, tTarget, 3 * tau) * 1.1;
  const curve = Array.from({ length: 61 }, (_, i) => {
    const x = (end * i) / 60;
    return { t: x, temp: tinf + (ti - tinf) * Math.exp(-x / tau) };
  });
  const cooling = ti > tinf;
  const lines = [
    `Characteristic length Lc = V/A = ${sh.lc} = ${s4(lc * 1000)} mm`,
    `Biot number Bi = h·Lc/k = ${s4(h)} × ${s4(lc)} ÷ ${s4(k)} = ${s4(bi)} ${valid ? '< 0.1, so the lumped model holds' : '≥ 0.1, so the inside is not at one temperature'}`,
    `Time constant τ = ρ·c·Lc/h = ${s4(rho)} × ${s4(c)} × ${s4(lc)} ÷ ${s4(h)} = ${s4(tau)} s`,
    `After ${s4(t)} s: (T − T∞)/(Ti − T∞) = e^(−${s4(t)}/${s4(tau)}) = ${s4(ratio)}, so T = ${s4(tinf)} + (${s4(ti - tinf)}) × ${s4(ratio)} = ${s4(tempAt)} °C`,
    `Time to reach ${s4(target)} °C: t = τ·ln((Ti − T∞)/(T − T∞)) = ${s4(tau)} × ln(${s4(ti - tinf)} ÷ ${s4(target - tinf)}) = ${s4(tTarget)} s`,
    `Heat ${cooling ? 'given up' : 'taken in'} by ${s4(t)} s: c·|Ti − T| = ${s4(Math.abs(qPerKg))} kJ/kg, ${s4(fraction * 100)}% of the most possible`,
  ];
  const core = `the ${sh.name} is at ${s4(tempAt)} °C after ${s4(t)} s and reaches ${s4(target)} °C after ${s4(tTarget)} s`;
  const answer = valid ? `${core.charAt(0).toUpperCase()}${core.slice(1)} (τ = ${s4(tau)} s, Bi = ${s4(bi)}).` : `Bi = ${s4(bi)} is not below 0.1, so the lumped model is unreliable here. Its rough estimate: ${core} (τ = ${s4(tau)} s).`;
  return { input, lc, bi, valid, tau, tempAt, ratio, tTarget, qPerKg, fraction, curve, lines, answer };
}
