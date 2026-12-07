/**
 * Fluid mechanics: Reynolds number and flow regime, Darcy–Weisbach head loss in a pipe, and
 * Bernoulli's equation with continuity between two sections. Deterministic, no AI.
 * SI units inside: m, s, kg, Pa.
 */

export const GRAVITY = 9.81;

export const FLUIDS = {
  water: { name: 'Water', rho: 1000, mu: 0.001 },
  oil: { name: 'Oil', rho: 900, mu: 0.1 },
  kerosene: { name: 'Kerosene', rho: 800, mu: 0.002 },
  air: { name: 'Air', rho: 1.2, mu: 0.000018 },
} as const;
export type FluidId = keyof typeof FLUIDS;

export const f4 = (v: number) => (Math.abs(v) < 5e-13 ? '0' : String(Number(v.toPrecision(4))).replace('-', '−'));

export type Regime = 'laminar' | 'transitional' | 'turbulent';

export interface PipeInput {
  rho: number;
  mu: number;
  /** Diameter, m. */
  d: number;
  /** Length, m. */
  length: number;
  /** Mean velocity, m/s. */
  v: number;
}

export interface PipeResult {
  area: number;
  /** Discharge, m³/s. */
  q: number;
  re: number;
  regime: Regime;
  f: number;
  /** Head loss, m of the fluid. */
  hf: number;
  /** Pressure drop, Pa. */
  dp: number;
  /** Power to overcome friction, W. */
  power: number;
  steps: string[];
  notes: string[];
}

export function checkPipe(x: PipeInput): string | null {
  if (!(x.rho > 0) || x.rho > 30000) return 'The density must be more than 0 kg/m³.';
  if (!(x.mu > 0) || x.mu > 1000) return 'The viscosity must be more than 0 Pa·s.';
  if (!(x.d > 0) || x.d > 20) return 'The diameter must be more than 0 (and at most 20 m).';
  if (!(x.length > 0) || x.length > 1e6) return 'The length must be more than 0 m.';
  if (!(x.v > 0) || x.v > 1000) return 'The flow must be more than 0.';
  return null;
}

export const velocityFromDischarge = (q: number, d: number) => q / ((Math.PI * d * d) / 4);

export function pipeFlow(x: PipeInput): PipeResult {
  const area = (Math.PI * x.d * x.d) / 4;
  const q = area * x.v;
  const re = (x.rho * x.v * x.d) / x.mu;
  const regime: Regime = re < 2000 ? 'laminar' : re <= 4000 ? 'transitional' : 'turbulent';
  const f = regime === 'laminar' ? 64 / re : 0.316 / re ** 0.25;
  const hf = (f * x.length * x.v * x.v) / (2 * GRAVITY * x.d);
  const dp = x.rho * GRAVITY * hf;
  const power = dp * q;
  const notes: string[] = [];
  if (regime === 'transitional') notes.push('Between Re = 2000 and 4000 the flow switches between laminar and turbulent, and no formula for f is reliable. The Blasius value is shown only as a guide.');
  if (regime === 'turbulent') notes.push(`f is from the Blasius formula for a smooth pipe${re > 1e5 ? ', which is only accurate up to about Re = 100 000; use a Moody chart here' : ''}. For a rough pipe, read f from a Moody chart with the roughness given.`);
  return {
    area,
    q,
    re,
    regime,
    f,
    hf,
    dp,
    power,
    steps: [
      `Area A = πD²/4 = π × ${f4(x.d)}² ÷ 4 = ${f4(area)} m². Discharge Q = A × V = ${f4(q)} m³/s (${f4(q * 1000)} L/s).`,
      `Reynolds number Re = ρVD ÷ μ = ${f4(x.rho)} × ${f4(x.v)} × ${f4(x.d)} ÷ ${f4(x.mu)} = ${f4(re)}: ${regime}.`,
      regime === 'laminar' ? `Friction factor f = 64 ÷ Re = ${f4(f)}.` : `Friction factor f = 0.316 ÷ Re^0.25 = ${f4(f)} (Blasius, smooth pipe).`,
      `Head loss h_f = f L V² ÷ (2 g D) = ${f4(f)} × ${f4(x.length)} × ${f4(x.v)}² ÷ (2 × 9.81 × ${f4(x.d)}) = ${f4(hf)} m.`,
      `Pressure drop Δp = ρ g h_f = ${f4(x.rho)} × 9.81 × ${f4(hf)} = ${f4(dp / 1000)} kPa. Power = Δp × Q = ${f4(power)} W.`,
    ],
    notes,
  };
}

export interface BernoulliInput {
  rho: number;
  /** Diameters, m. */
  d1: number;
  d2: number;
  /** Discharge, m³/s. */
  q: number;
  /** Pressure at section 1, Pa. */
  p1: number;
  /** Heights, m. */
  z1: number;
  z2: number;
}

export interface BernoulliResult {
  v1: number;
  v2: number;
  /** Pressure at section 2, Pa. */
  p2: number;
  /** Total head, m. */
  head: number;
  steps: string[];
  notes: string[];
}

export function checkBernoulli(x: BernoulliInput): string | null {
  if (!(x.rho > 0) || x.rho > 30000) return 'The density must be more than 0 kg/m³.';
  if (!(x.d1 > 0) || !(x.d2 > 0) || x.d1 > 20 || x.d2 > 20) return 'Both diameters must be more than 0 (and at most 20 m).';
  if (!(x.q > 0) || x.q > 1e4) return 'The discharge must be more than 0.';
  if (!Number.isFinite(x.p1) || Math.abs(x.p1) > 1e9) return 'Type the pressure at section 1 as a number.';
  if (!Number.isFinite(x.z1) || !Number.isFinite(x.z2) || Math.abs(x.z1) > 1e4 || Math.abs(x.z2) > 1e4) return 'Type both heights as numbers.';
  return null;
}

export function bernoulli(x: BernoulliInput): BernoulliResult {
  const a1 = (Math.PI * x.d1 * x.d1) / 4;
  const a2 = (Math.PI * x.d2 * x.d2) / 4;
  const v1 = x.q / a1;
  const v2 = x.q / a2;
  const p2 = x.p1 + (x.rho * (v1 * v1 - v2 * v2)) / 2 + x.rho * GRAVITY * (x.z1 - x.z2);
  const head = x.p1 / (x.rho * GRAVITY) + (v1 * v1) / (2 * GRAVITY) + x.z1;
  const notes: string[] = [];
  if (p2 < -101325) notes.push('This is below a perfect vacuum (−101.3 kPa gauge), which cannot happen: the flow would separate or cavitate first. Check the numbers.');
  else if (p2 < 0) notes.push('A negative answer means the pressure at section 2 is below the reference (below atmospheric, if section 1 was a gauge pressure).');
  return {
    v1,
    v2,
    p2,
    head,
    steps: [
      `Continuity: V₁ = Q ÷ A₁ = ${f4(x.q)} ÷ ${f4(a1)} = ${f4(v1)} m/s, and V₂ = Q ÷ A₂ = ${f4(x.q)} ÷ ${f4(a2)} = ${f4(v2)} m/s.`,
      `Bernoulli: P₁ + ½ρV₁² + ρgz₁ = P₂ + ½ρV₂² + ρgz₂.`,
      `P₂ = P₁ + ½ρ(V₁² − V₂²) + ρg(z₁ − z₂) = ${f4(x.p1 / 1000)} + (${f4((x.rho * (v1 * v1 - v2 * v2)) / 2000)}) + (${f4((x.rho * GRAVITY * (x.z1 - x.z2)) / 1000)}) = ${f4(p2 / 1000)} kPa.`,
      `Total head at section 1 = P₁/ρg + V₁²/2g + z₁ = ${f4(x.p1 / (x.rho * GRAVITY))} + ${f4((v1 * v1) / (2 * GRAVITY))} + ${f4(x.z1)} = ${f4(head)} m.`,
    ],
    notes,
  };
}
