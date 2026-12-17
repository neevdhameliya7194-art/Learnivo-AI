/**
 * Boundary layer on a smooth flat plate at zero incidence, one side wetted.
 *   Re_x = U·x/ν; transition taken at Re = 5 × 10⁵.
 *   Laminar (Blasius): δ = 5x/√Re_x, δ* = 1.721x/√Re_x, θ = 0.664x/√Re_x, c_f = 0.664/√Re_x, C_D = 1.328/√Re_L.
 *   Turbulent (1/7-power law, from the leading edge): δ = 0.37x/Re_x^0.2, δ* = δ/8, θ = 7δ/72, c_f = 0.0592/Re_x^0.2.
 *   Whole plate: laminar C_D = 1.328/√Re_L; laminar then turbulent C_D = 0.074/Re_L^0.2 − 1742/Re_L (5 × 10⁵ < Re_L ≤ 10⁷).
 *   Drag on one side F = C_D·½ρU²·bL. Deterministic, no AI.
 */

export const BLAYER_LIMITS = { reCrit: 5e5, maxRe: 1e7 } as const;

export interface BlayerFields {
  /** Free-stream speed, m/s. */
  u: string;
  /** Plate length along the flow, m. */
  length: string;
  /** Plate width, m. */
  width: string;
  /** Kinematic viscosity in units of 10⁻⁶ m²/s (air ≈ 15, water ≈ 1). */
  nu: string;
  /** Density, kg/m³. */
  rho: string;
}

export interface BlayerInput {
  u: number;
  length: number;
  width: number;
  nu: number;
  rho: number;
}

export interface BlayerPoint {
  x: number;
  re: number;
  laminar: boolean;
  /** Thickness, displacement and momentum thickness in mm. */
  delta: number;
  dstar: number;
  theta: number;
  cf: number;
  /** Wall shear stress, Pa. */
  tau: number;
}

export interface BlayerResult {
  input: BlayerInput;
  reL: number;
  regime: 'laminar' | 'mixed';
  /** Where transition starts (m), or null if the plate is laminar all along. */
  xCrit: number | null;
  cd: number;
  /** ½ρU², Pa. */
  q: number;
  drag: number;
  /** Drag if the whole plate were laminar or turbulent from the leading edge, for comparison. */
  dragAllTurbulent: number;
  end: BlayerPoint;
  table: BlayerPoint[];
  steps: string[];
  answer: string;
}

/** Four significant figures, "−" for negatives. */
export function showBlayer(x: number): string {
  if (Math.abs(x) < 5e-12) return '0';
  const v = Number(x.toPrecision(4));
  if (Math.abs(v) >= 1e6 || Math.abs(v) < 1e-4) {
    const [m, e] = v.toExponential(3).split('e');
    const mant = String(Number(m));
    const exp = Number(e);
    const sup = String(Math.abs(exp))
      .split('')
      .map((d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(d)])
      .join('');
    return `${mant.replace('-', '−')} × 10${exp < 0 ? '⁻' : ''}${sup}`;
  }
  return v < 0 ? `−${Math.abs(v)}` : String(v);
}

export function parseBlayer(f: BlayerFields): { values?: BlayerInput; error?: string } {
  const num = (t: string) => {
    const s = t.trim();
    return s === '' ? NaN : Number(s);
  };
  const u = num(f.u);
  const length = num(f.length);
  const width = num(f.width);
  const nu = num(f.nu);
  const rho = num(f.rho);
  if (!(u > 0) || u > 300) return { error: 'The speed U must be more than 0 and at most 300 m/s.' };
  if (!(length > 0) || length > 100) return { error: 'The plate length must be more than 0 and at most 100 m.' };
  if (!(width > 0) || width > 100) return { error: 'The plate width must be more than 0 and at most 100 m.' };
  if (!(nu > 0) || nu > 10000) return { error: 'The kinematic viscosity must be more than 0 and at most 10000 × 10⁻⁶ m²/s.' };
  if (!(rho > 0) || rho > 20000) return { error: 'The density must be more than 0 and at most 20000 kg/m³.' };
  const reL = (u * length) / (nu * 1e-6);
  if (reL > BLAYER_LIMITS.maxRe) return { error: `Re_L = ${showBlayer(reL)} is above 10⁷, beyond these flat-plate formulas. Use a lower speed or a shorter plate.` };
  return { values: { u, length, width, nu, rho } };
}

function pointAt(input: BlayerInput, x: number, q: number): BlayerPoint {
  const re = (input.u * x) / (input.nu * 1e-6);
  const laminar = re <= BLAYER_LIMITS.reCrit;
  if (laminar) {
    const s = Math.sqrt(re);
    const cf = 0.664 / s;
    return { x, re, laminar, delta: ((5 * x) / s) * 1000, dstar: ((1.721 * x) / s) * 1000, theta: ((0.664 * x) / s) * 1000, cf, tau: cf * q };
  }
  const p = re ** 0.2;
  const delta = ((0.37 * x) / p) * 1000;
  const cf = 0.0592 / p;
  return { x, re, laminar, delta, dstar: delta / 8, theta: (7 * delta) / 72, cf, tau: cf * q };
}

export function solveBlayer(input: BlayerInput): BlayerResult {
  const { u, length, width, nu, rho } = input;
  const nuSI = nu * 1e-6;
  const reL = (u * length) / nuSI;
  const q = 0.5 * rho * u * u;
  const area = width * length;
  const laminar = reL <= BLAYER_LIMITS.reCrit;
  const cd = laminar ? 1.328 / Math.sqrt(reL) : 0.074 / reL ** 0.2 - 1742 / reL;
  const drag = cd * q * area;
  const dragAllTurbulent = (0.074 / reL ** 0.2) * q * area;
  const xCrit = laminar ? null : (BLAYER_LIMITS.reCrit * nuSI) / u;
  const end = pointAt(input, length, q);
  const table = [1, 2, 3, 4, 5, 6].map((k) => pointAt(input, (length * k) / 6, q));
  const steps = [
    `Re_L = U·L/ν = ${showBlayer(u)} × ${showBlayer(length)} / ${showBlayer(nuSI)} = ${showBlayer(reL)}.`,
    laminar
      ? `Re_L ≤ 5 × 10⁵, so the boundary layer stays laminar along the whole plate (Blasius).`
      : `Re_L > 5 × 10⁵, so it turns turbulent at x_cr = 5 × 10⁵ × ν/U = ${showBlayer(xCrit!)} m from the leading edge.`,
    laminar
      ? `δ = 5L/√Re_L = 5 × ${showBlayer(length)} / ${showBlayer(Math.sqrt(reL))} = ${showBlayer(end.delta)} mm at the trailing edge.`
      : `δ = 0.37L/Re_L^0.2 = 0.37 × ${showBlayer(length)} / ${showBlayer(reL ** 0.2)} = ${showBlayer(end.delta)} mm at the trailing edge (1/7-power law).`,
    laminar ? `C_D = 1.328/√Re_L = ${showBlayer(cd)}.` : `C_D = 0.074/Re_L^0.2 − 1742/Re_L = ${showBlayer(0.074 / reL ** 0.2)} − ${showBlayer(1742 / reL)} = ${showBlayer(cd)}.`,
    `F = C_D × ½ρU² × bL = ${showBlayer(cd)} × ${showBlayer(q)} × ${showBlayer(area)} = ${showBlayer(drag)} N on one side.`,
  ];
  const answer = laminar
    ? `Laminar all along (Re_L = ${showBlayer(reL)}): δ = ${showBlayer(end.delta)} mm at the trailing edge and drag ${showBlayer(drag)} N on one side.`
    : `Turbulent from ${showBlayer(xCrit!)} m (Re_L = ${showBlayer(reL)}): δ = ${showBlayer(end.delta)} mm at the trailing edge and drag ${showBlayer(drag)} N on one side.`;
  return { input, reL, regime: laminar ? 'laminar' : 'mixed', xCrit, cd, q, drag, dragAllTurbulent, end, table, steps, answer };
}
