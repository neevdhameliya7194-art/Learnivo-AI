/**
 * Hydrostatic force on a plane surface submerged in a liquid at rest.
 * The plate (rectangle, triangle or circle) lies at an angle θ to the free surface, its top
 * edge at a vertical depth h_top. Total force F = ρ g A h̄ acts normal to the plate at the
 * centre of pressure, at a depth h_cp = h̄ + I_G sin²θ ÷ (A h̄), always below the centroid
 * unless the plate is horizontal. Deterministic, no AI.
 */

export type HydroShape = 'rect' | 'tridown' | 'triup' | 'circle';

export const HYDRO_SHAPES: { id: HydroShape; label: string }[] = [
  { id: 'rect', label: 'Rectangle' },
  { id: 'tridown', label: 'Triangle, base at top' },
  { id: 'triup', label: 'Triangle, apex at top' },
  { id: 'circle', label: 'Circle' },
];

export interface HydroInput {
  shape: HydroShape;
  /** Width b (m); ignored for a circle. */
  b: number;
  /** Length d down the slope of the plate (m); the diameter of a circle. */
  d: number;
  /** Vertical depth of the top edge below the free surface (m). */
  top: number;
  /** Angle between the plate and the free surface, degrees (90 = vertical, 0 = horizontal). */
  theta: number;
  /** Specific gravity of the liquid. */
  s: number;
}

export interface HydroResult {
  input: HydroInput;
  area: number;
  /** Distance of the centroid from the top edge, measured along the plate (m). */
  gLocal: number;
  /** Second moment of area about the centroidal axis parallel to the surface (m⁴). */
  ig: number;
  /** Vertical depth of the centroid (m). */
  hbar: number;
  /** Vertical depth of the bottom edge (m). */
  bottom: number;
  /** Total force (kN). */
  force: number;
  /** Vertical depth of the centre of pressure (m). */
  hcp: number;
  /** How far the centre of pressure lies below the centroid, measured along the plate (m). */
  below: number;
  /** Pressure at the top and bottom edges (kPa). */
  pTop: number;
  pBottom: number;
  lines: string[];
  answer: string;
}

export const G_HYDRO = 9.81;
const s4 = (x: number) => (Math.abs(x) < 5e-10 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
export const showHydro = s4;

function num(text: string, what: string, lo: number, hi: number): { value?: number; error?: string } {
  const t = text.trim();
  const v = Number(t);
  if (!t || !Number.isFinite(v)) return { error: `Enter ${what} as a number.` };
  if (v < lo || v > hi) return { error: `Keep ${what} between ${lo} and ${hi}.` };
  return { value: v };
}

export function parseHydrostatic(shape: HydroShape, b: string, d: string, top: string, theta: string, s: string): { values?: HydroInput; error?: string } {
  let width = 0;
  if (shape !== 'circle') {
    const w = num(b, 'the width b (m)', 0.01, 100);
    if (w.error) return { error: w.error };
    width = w.value!;
  }
  const l = num(d, shape === 'circle' ? 'the diameter (m)' : 'the length d down the plate (m)', 0.01, 100);
  if (l.error) return { error: l.error };
  const t = num(top, 'the depth of the top edge (m)', 0, 1000);
  if (t.error) return { error: t.error };
  const a = num(theta, 'the angle θ (degrees)', 0, 90);
  if (a.error) return { error: a.error };
  const g = num(s, 'the specific gravity of the liquid', 0.1, 20);
  if (g.error) return { error: g.error };
  if (a.value === 0 && t.value === 0) return { error: 'A horizontal plate lying on the surface feels no force: give it some depth.' };
  return { values: { shape, b: shape === 'circle' ? l.value! : width, d: l.value!, top: t.value!, theta: a.value!, s: g.value! } };
}

export function solveHydrostatic(input: HydroInput): HydroResult {
  const { shape, b, d, top, theta, s } = input;
  const sin = theta === 90 ? 1 : Math.sin((theta * Math.PI) / 180);
  let area: number;
  let gLocal: number;
  let ig: number;
  let shapeLine: string;
  if (shape === 'rect') {
    area = b * d;
    gLocal = d / 2;
    ig = (b * d ** 3) / 12;
    shapeLine = `Rectangle: A = b d = ${s4(b)} × ${s4(d)} = ${s4(area)} m²; centroid d/2 = ${s4(gLocal)} m down the plate; I_G = b d³/12 = ${s4(ig)} m⁴`;
  } else if (shape === 'circle') {
    area = (Math.PI * d * d) / 4;
    gLocal = d / 2;
    ig = (Math.PI * d ** 4) / 64;
    shapeLine = `Circle: A = π d²/4 = ${s4(area)} m²; centroid d/2 = ${s4(gLocal)} m down the plate; I_G = π d⁴/64 = ${s4(ig)} m⁴`;
  } else {
    area = (b * d) / 2;
    gLocal = shape === 'tridown' ? d / 3 : (2 * d) / 3;
    ig = (b * d ** 3) / 36;
    shapeLine = `Triangle with its ${shape === 'tridown' ? 'base at the top' : 'apex at the top'}: A = b d/2 = ${s4(area)} m²; centroid ${shape === 'tridown' ? 'd/3' : '2d/3'} = ${s4(gLocal)} m down the plate; I_G = b d³/36 = ${s4(ig)} m⁴`;
  }
  const rho = 1000 * s;
  const hbar = top + gLocal * sin;
  const bottom = top + d * sin;
  const force = (rho * G_HYDRO * area * hbar) / 1000;
  const extra = (ig * sin * sin) / (area * hbar);
  const hcp = hbar + extra;
  const below = sin === 0 ? 0 : extra / sin;
  const pTop = (rho * G_HYDRO * top) / 1000;
  const pBottom = (rho * G_HYDRO * bottom) / 1000;
  const lines = [
    shapeLine,
    theta === 90
      ? `Vertical plate: h̄ = h_top + ${s4(gLocal)} = ${s4(top)} + ${s4(gLocal)} = ${s4(hbar)} m`
      : `h̄ = h_top + ${s4(gLocal)} sin ${s4(theta)}° = ${s4(top)} + ${s4(gLocal * sin)} = ${s4(hbar)} m`,
    `F = ρ g A h̄ = ${s4(rho)} × 9.81 × ${s4(area)} × ${s4(hbar)} = ${s4(force)} kN, normal to the plate`,
    theta === 0
      ? 'Horizontal plate: the pressure is the same everywhere, so the centre of pressure is at the centroid.'
      : `h_cp = h̄ + I_G sin²θ ÷ (A h̄) = ${s4(hbar)} + ${s4(ig * sin * sin)} ÷ (${s4(area)} × ${s4(hbar)}) = ${s4(hcp)} m`,
    `Pressure ${s4(pTop)} kPa at the top edge and ${s4(pBottom)} kPa at the bottom edge (depth ${s4(bottom)} m)`,
  ];
  const answer =
    theta === 0
      ? `Total force ${s4(force)} kN acting at the centroid, ${s4(hbar)} m deep.`
      : `Total force ${s4(force)} kN acting at a depth of ${s4(hcp)} m, ${s4(below)} m below the centroid along the plate.`;
  return { input, area, gLocal, ig, hbar, bottom, force, hcp, below, pTop, pBottom, lines, answer };
}
