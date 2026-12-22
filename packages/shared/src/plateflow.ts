/**
 * Laminar flow between two parallel plates: the upper plate moving (Couette), a pressure drop along
 * the gap (plane Poiseuille), or both. Velocity profile, discharge, wall shear and back flow.
 * Deterministic, no AI.
 */

/** Mean speed × gap ÷ kinematic viscosity above which the laminar formulas stop being safe. */
export const PLATE_RE_LIMIT = 1400;

export interface PlateInput {
  /** Gap, m. */
  h: number;
  /** Speed of the upper plate, m/s. */
  U: number;
  /** Pressure drop per metre along the flow, −dp/dx, Pa/m. Negative when pressure rises. */
  G: number;
  /** Viscosity, Pa·s. */
  mu: number;
  /** Density, kg/m³. */
  rho: number;
}

export interface PlateResult {
  input: PlateInput;
  /** Discharge for 1 m of width, m²/s. */
  q: number;
  mean: number;
  /** Fastest forward speed in the gap and its height above the fixed plate. */
  max: { u: number; y: number };
  min: { u: number; y: number };
  /** Shear stress μ·du/dy at the fixed and at the moving plate, Pa. */
  shearLow: number;
  shearHigh: number;
  /** Height below which the fluid runs backwards, m, or null. With U = 0 there is none. */
  backTo: number | null;
  /** Pressure drop per metre at which the discharge is zero, Pa/m. */
  stopG: number;
  re: number;
  laminar: boolean;
  /** 41 points of the profile. */
  profile: { y: number; u: number }[];
  lines: string[];
  answer: string;
}

export const showPlate = (x: number): string => {
  if (Math.abs(x) < 1e-12) return '0';
  const t = Number(x.toPrecision(4));
  const a = Math.abs(t);
  if (a >= 1e-4 && a < 1e6) return String(t).replace('-', '−');
  const [m, e] = t.toExponential().split('e') as [string, string];
  const sup = [...String(Number(e))].map((ch) => (ch === '-' ? '⁻' : '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(ch)])).join('');
  return `${m.replace('-', '−')} × 10${sup}`;
};
const s4 = showPlate;

/** Speed at height y above the fixed plate, m/s. */
export function plateSpeed({ h, U, G, mu }: PlateInput, y: number): number {
  return (U * y) / h + (G / (2 * mu)) * y * (h - y);
}

export function parsePlate(f: { h: string; U: string; G: string; mu: string; rho: string }): { values?: PlateInput; error?: string } {
  const num = (t: string) => Number(t.trim().replace('−', '-') || NaN);
  const [h, U, G, mu, rho] = [num(f.h), num(f.U), num(f.G), num(f.mu), num(f.rho)];
  if (!(h >= 0.01 && h <= 100)) return { error: 'The gap must be 0.01 to 100 mm.' };
  if (!(U >= 0 && U <= 50)) return { error: 'The plate speed must be 0 to 50 m/s.' };
  if (!(Math.abs(G) <= 1e7)) return { error: 'The pressure drop must be from −10000000 to 10000000 Pa for each metre.' };
  if (!(mu >= 1e-5 && mu <= 100)) return { error: 'The viscosity must be 0.00001 to 100 Pa·s.' };
  if (!(rho >= 0.1 && rho <= 20000)) return { error: 'The density must be 0.1 to 20000 kg/m³.' };
  if (U === 0 && G === 0) return { error: 'Nothing moves the fluid. Give the plate a speed or the fluid a pressure drop.' };
  return { values: { h: h / 1000, U, G, mu, rho } };
}

export function solvePlate(input: PlateInput): PlateResult {
  const { h, U, G, mu, rho } = input;
  const q = (U * h) / 2 + (G * h ** 3) / (12 * mu);
  const mean = q / h;
  const speed = (y: number) => plateSpeed(input, y);
  // The parabola turns where du/dy = 0; that counts only inside the gap.
  const turn = G ? h / 2 + (mu * U) / (G * h) : NaN;
  const ends = [
    { u: 0, y: 0 },
    { u: U, y: h },
    ...(turn > 0 && turn < h ? [{ u: speed(turn), y: turn }] : []),
  ];
  const max = ends.reduce((a, b) => (b.u > a.u ? b : a));
  const min = ends.reduce((a, b) => (b.u < a.u ? b : a));
  const shearLow = (mu * U) / h + (G * h) / 2;
  const shearHigh = (mu * U) / h - (G * h) / 2;
  const zero = G ? h + (2 * mu * U) / (G * h) : NaN;
  const backTo = U > 0 && G < 0 && zero > 1e-9 * h ? zero : null;
  const stopG = (-6 * mu * U) / h ** 2;
  const re = (rho * Math.abs(mean) * h) / mu;
  const laminar = re < PLATE_RE_LIMIT;
  const mm = (y: number) => s4(y * 1000);
  const lines = [
    `u(y) = U·y/h + (−dp/dx)·y(h − y)/(2μ). The first part is a straight line from the plate, the second a parabola from the pressure.`,
    `Discharge for 1 m of width: U·h/2 + (−dp/dx)·h³/(12μ) = ${s4((U * h) / 2)} ${G < 0 ? '−' : '+'} ${s4(Math.abs((G * h ** 3) / (12 * mu)))} = ${s4(q)} m³/s.`,
    turn > 0 && turn < h ? `du/dy = 0 at y = h/2 + μU/((−dp/dx)·h) = ${mm(turn)} mm, where the speed is ${s4(speed(turn))} m/s.` : 'du/dy is never 0 between the plates, so the fastest fluid is at the moving plate.',
    `Shear stress μ·du/dy: ${s4(shearLow)} Pa at the fixed plate and ${s4(shearHigh)} Pa at the ${U ? 'moving' : 'upper'} plate.`,
    ...(U && G < 0 ? [backTo === null ? `Pressure rises along the flow, but the fluid runs back only if the rise is more than 2μU/h² = ${s4((2 * mu * U) / h ** 2)} Pa/m.` : `Pressure rises faster than 2μU/h² = ${s4((2 * mu * U) / h ** 2)} Pa/m, so the fluid below y = ${mm(backTo)} mm runs backwards.`] : []),
    ...(U ? [`The plate drags the fluid along even against a rising pressure. The discharge is zero when it rises by 6μU/h² = ${s4(-stopG)} Pa/m.`] : []),
    `Re = ρ·V·h/μ = ${s4(re)}, with V the mean speed${laminar ? '. That is laminar, so the formulas hold.' : `. Above about ${PLATE_RE_LIMIT} the flow is likely to be turbulent, and these formulas no longer hold.`}`,
  ];
  return {
    input,
    q,
    mean,
    max,
    min,
    shearLow,
    shearHigh,
    backTo,
    stopG,
    re,
    laminar,
    profile: Array.from({ length: 41 }, (_, i) => ({ y: (i * h) / 40, u: speed((i * h) / 40) })),
    lines,
    answer: `Each metre of width carries ${s4(q * 1000)} ${s4(q * 1000) === '1' ? 'litre' : 'litres'} a second at a mean speed of ${s4(mean)} m/s${backTo === null ? '' : ', with back flow near the fixed plate'}.${laminar ? '' : ' Too fast for laminar flow: do not trust these numbers.'}`,
  };
}
