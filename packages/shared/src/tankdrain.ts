/**
 * Draining a tank through a small orifice in its bottom (Torricelli's theorem with a coefficient of discharge).
 * The outflow Q = C_d a √(2 g h) lowers the water: A(h) dh/dt = −C_d a √(2 g h).
 *   Vertical cylinder (constant area A):  T = 2 A (√H1 − √H2) / (C_d a √(2g))
 *   Hemispherical bowl of radius R (water area π(2Rh − h²)):
 *     T = π / (C_d a √(2g)) · [ (4/3) R (H1^1.5 − H2^1.5) − (2/5) (H1^2.5 − H2^2.5) ]
 * The orifice is small next to the tank, so the velocity of approach is ignored. Deterministic, no AI.
 */

export type TankShape = 'cylinder' | 'hemisphere';

export interface TankDrainInput {
  shape: TankShape;
  /** Tank diameter D (cylinder) or bowl radius R (hemisphere), m. */
  size: number;
  /** Orifice diameter d, cm. */
  d: number;
  cd: number;
  /** Starting and finishing heads of water above the orifice, m. */
  h1: number;
  h2: number;
}

export interface TankDrainResult {
  input: TankDrainInput;
  /** Orifice area, m². */
  a: number;
  /** C_d a √(2g), m^2.5/s. */
  k: number;
  /** Time for the level to fall from H1 to H2, s. */
  time: number;
  /** Time to empty completely from H1, s. */
  emptyTime: number;
  /** Discharge and jet velocity (theoretical √(2gH)) at the start, m³/s and m/s. */
  q1: number;
  v1: number;
  /** Volume drained, m³. */
  volume: number;
  /** Time for the level to fall to half of H1, s. */
  halfTime: number;
  lines: string[];
  answer: string;
}

export const G_TANK = 9.81;
const ROOT2G = Math.sqrt(2 * G_TANK);
const s4 = (x: number) => (Math.abs(x) < 5e-10 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
export const showTankDrain = s4;

function num(text: string, what: string, lo: number, hi: number): { value?: number; error?: string } {
  const t = text.trim();
  const v = Number(t);
  if (!t || !Number.isFinite(v)) return { error: `Enter ${what} as a number.` };
  if (v < lo || v > hi) return { error: `Keep ${what} between ${lo} and ${hi}.` };
  return { value: v };
}

export function parseTankDrain(shape: TankShape, size: string, d: string, cd: string, h1: string, h2: string): { values?: TankDrainInput; error?: string } {
  const s = num(size, shape === 'cylinder' ? 'the tank diameter D (m)' : 'the bowl radius R (m)', 0.1, 50);
  if (s.error) return { error: s.error };
  const o = num(d, 'the orifice diameter d (cm)', 0.1, 100);
  if (o.error) return { error: o.error };
  const c = num(cd, 'the coefficient of discharge', 0.3, 1);
  if (c.error) return { error: c.error };
  const a = num(h1, 'the starting head H1 (m)', 0.01, 100);
  if (a.error) return { error: a.error };
  const b = num(h2, 'the final head H2 (m)', 0, 100);
  if (b.error) return { error: b.error };
  if (b.value! >= a.value!) return { error: 'The final head H2 must be below the starting head H1.' };
  if (shape === 'hemisphere' && a.value! > s.value!) return { error: 'A hemispherical bowl holds water only up to its radius: keep H1 at most R.' };
  // The orifice must be small next to the tank (here: its diameter at most a tenth of the tank's).
  const tankD = shape === 'cylinder' ? s.value! : 2 * s.value!;
  if (o.value! / 100 > tankD / 10) return { error: 'The orifice is too big for this tank: keep d at most a tenth of the tank diameter, so the water surface barely moves.' };
  return { values: { shape, size: s.value!, d: o.value!, cd: c.value!, h1: a.value!, h2: b.value! } };
}

/** Time to fall from head x to head y (x > y ≥ 0). */
function fallTime(input: TankDrainInput, k: number, x: number, y: number): number {
  if (input.shape === 'cylinder') {
    const A = (Math.PI / 4) * input.size ** 2;
    return (2 * A * (Math.sqrt(x) - Math.sqrt(y))) / k;
  }
  const R = input.size;
  return (Math.PI / k) * ((4 / 3) * R * (x ** 1.5 - y ** 1.5) - (2 / 5) * (x ** 2.5 - y ** 2.5));
}

/** Water volume below head h (m³). */
function volumeBelow(input: TankDrainInput, h: number): number {
  if (input.shape === 'cylinder') return (Math.PI / 4) * input.size ** 2 * h;
  return Math.PI * h * h * (input.size - h / 3);
}

export function solveTankDrain(input: TankDrainInput): TankDrainResult {
  const { shape, size, d, cd, h1, h2 } = input;
  const a = (Math.PI / 4) * (d / 100) ** 2;
  const k = cd * a * ROOT2G;
  const time = fallTime(input, k, h1, h2);
  const emptyTime = fallTime(input, k, h1, 0);
  const halfTime = fallTime(input, k, h1, h1 / 2);
  const v1 = ROOT2G * Math.sqrt(h1);
  const q1 = cd * a * v1;
  const volume = volumeBelow(input, h1) - volumeBelow(input, h2);
  const lines: string[] = [`Orifice area a = π/4 × ${s4(d / 100)}² = ${s4(a)} m²; C_d a √(2g) = ${s4(cd)} × ${s4(a)} × ${s4(ROOT2G)} = ${s4(k)}`];
  if (shape === 'cylinder') {
    const A = (Math.PI / 4) * size ** 2;
    lines.push(`Tank area A = π/4 × ${s4(size)}² = ${s4(A)} m², the same at every depth`);
    lines.push(`T = 2A (√H1 − √H2) / (C_d a √(2g)) = 2 × ${s4(A)} × (√${s4(h1)} − √${s4(h2)}) / ${s4(k)} = ${s4(time)} s`);
  } else {
    lines.push(`Water surface area at depth h is π(2Rh − h²), so it shrinks as the bowl drains`);
    lines.push(
      `T = π/(C_d a √(2g)) × [(4/3) R (H1^1.5 − H2^1.5) − (2/5)(H1^2.5 − H2^2.5)] = ${s4(Math.PI / k)} × [${s4((4 / 3) * size * (h1 ** 1.5 - h2 ** 1.5))} − ${s4((2 / 5) * (h1 ** 2.5 - h2 ** 2.5))}] = ${s4(time)} s`,
    );
  }
  lines.push(`At the start: jet velocity √(2g H1) = ${s4(v1)} m/s, discharge ${s4(q1)} m³/s = ${s4(q1 * 1000)} L/s`);
  lines.push(`Volume drained ${s4(volume)} m³; average discharge ${s4((volume / time) * 1000)} L/s, less than at the start because the head keeps falling`);
  lines.push(`Half the head (to ${s4(h1 / 2)} m) goes in ${s4(halfTime)} s; emptying completely would take ${s4(emptyTime)} s`);
  const answer = `The level falls from ${s4(h1)} m to ${s4(h2)} m in ${s4(time)} s (${s4(time / 60)} min) through the ${s4(d)} cm orifice.`;
  return { input, a, k, time, emptyTime, q1, v1, volume, halfTime, lines, answer };
}

/** Time (s) for the level to fall from H1 to head h, for the h–t curve. */
export function tankDrainTimeTo(r: TankDrainResult, h: number): number {
  return fallTime(r.input, r.k, r.input.h1, h);
}
