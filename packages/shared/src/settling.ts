/**
 * A sphere falling (or rising) through a still fluid at its terminal velocity.
 *   net weight W′ = (ρs − ρf)·g·πd³/6, drag F = Cd·½ρf v²·πd²/4, Re = ρf v d / μ
 *   Stokes' law (creeping flow, Re below about 1): F = 3πμ d v, so v = (ρs − ρf) g d² / (18μ)
 *   general drag curve (Schiller–Naumann): Cd = 24/Re·(1 + 0.15·Re^0.687) for Re < 1000,
 *   Newton's range: Cd ≈ 0.44 for 1000 ≤ Re < 2×10⁵ (the drag crisis beyond is not covered)
 *   time constant in the Stokes range τ = ρs d² / (18μ); 99% of v after about 4.6τ.
 * The sphere is rigid and alone (no walls, no other particles); added mass is ignored.
 * d in mm, densities in kg/m³, μ in Pa·s, g = 9.81 m/s². Deterministic, no AI.
 */

export const SETTLING_G = 9.81;
export const SETTLING_LIMITS = { maxD: 1000, maxRho: 25000, maxMu: 1000, maxRe: 2e5 } as const;

export interface SettlingInput {
  /** Diameter, mm. */
  d: number;
  /** Sphere density, kg/m³. */
  rhoS: number;
  /** Fluid density, kg/m³. */
  rhoF: number;
  /** Dynamic viscosity, Pa·s. */
  mu: number;
}

export interface SettlingResult {
  input: SettlingInput;
  rises: boolean;
  /** Net weight (or buoyant lift), N. */
  weight: number;
  vStokes: number;
  reStokes: number;
  stokesValid: boolean;
  /** Terminal speed with the drag curve, m/s. */
  v: number;
  re: number;
  cd: number;
  regime: 'Stokes' | 'intermediate' | 'Newton';
  /** Stokes time constant, s (only meaningful in the Stokes range). */
  tau: number;
  answer: string;
}

export function fmtSettling(v: number): string {
  if (v === 0) return '0';
  const s = Number(v.toPrecision(4));
  const a = Math.abs(s);
  const text = a !== 0 && (a < 1e-4 || a >= 1e7) ? s.toExponential(3).replace(/\.?0+e/, 'e').replace('e+', 'e') : String(s);
  return text.replace(/-/g, '−');
}

/** Drag coefficient on a sphere at Reynolds number re (Schiller–Naumann below 1000, 0.44 above). */
export function settlingCd(re: number): number {
  return re < 1000 ? (24 / re) * (1 + 0.15 * re ** 0.687) : 0.44;
}

/** Drag force in N at speed v (m/s). */
export function settlingDrag(input: SettlingInput, v: number): number {
  const d = input.d / 1000;
  if (v <= 0) return 0;
  const re = (input.rhoF * v * d) / input.mu;
  return settlingCd(re) * 0.5 * input.rhoF * v * v * ((Math.PI * d * d) / 4);
}

const netWeight = (i: SettlingInput) => Math.abs(i.rhoS - i.rhoF) * SETTLING_G * ((Math.PI * (i.d / 1000) ** 3) / 6);

function terminal(input: SettlingInput): number {
  const d = input.d / 1000;
  const dRho = Math.abs(input.rhoS - input.rhoF);
  const W = netWeight(input);
  const vS = (dRho * SETTLING_G * d * d) / (18 * input.mu);
  const vN = Math.sqrt((4 * SETTLING_G * d * dRho) / (3 * 0.43 * input.rhoF));
  let lo = 0;
  let hi = Math.min(vS, vN) * 1.01;
  for (let k = 0; k < 200; k++) {
    const mid = (lo + hi) / 2;
    if (settlingDrag(input, mid) < W) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

export function parseSettling(dText: string, rhoSText: string, rhoFText: string, muText: string): { values?: SettlingInput; error?: string } {
  const L = SETTLING_LIMITS;
  const num = (t: string): number | null => {
    const v = t.trim().toLowerCase();
    return /^(\d+(\.\d*)?|\.\d+)(e[+-]?\d+)?$/.test(v) ? Number(v) : null;
  };
  const d = num(dText);
  if (d === null || d <= 0 || d > L.maxD) return { error: `The diameter is a number of millimetres, more than 0 and at most ${L.maxD}.` };
  const rhoS = num(rhoSText);
  if (rhoS === null || rhoS <= 0 || rhoS > L.maxRho) return { error: `The sphere's density is a number of kg/m³, more than 0 and at most ${L.maxRho}.` };
  const rhoF = num(rhoFText);
  if (rhoF === null || rhoF <= 0 || rhoF > L.maxRho) return { error: `The fluid's density is a number of kg/m³, more than 0 and at most ${L.maxRho}.` };
  if (rhoS === rhoF) return { error: 'The sphere and the fluid have the same density, so the sphere neither sinks nor rises: there is no terminal velocity.' };
  const mu = num(muText);
  if (mu === null || mu <= 0 || mu > L.maxMu) return { error: `The viscosity is a number of Pa·s, more than 0 and at most ${L.maxMu} (water is about 0.001, air 0.000018 or 1.8e-5).` };
  const values = { d, rhoS, rhoF, mu };
  const v = terminal(values);
  const re = (rhoF * v * (d / 1000)) / mu;
  if (re >= L.maxRe) return { error: `This sphere would reach Re = ${fmtSettling(re)}, past about 200 000 where the drag crisis sets in. Try a smaller or lighter sphere or a more viscous fluid.` };
  return { values };
}

export function solveSettling(input: SettlingInput): SettlingResult {
  const f = fmtSettling;
  const d = input.d / 1000;
  const rises = input.rhoS < input.rhoF;
  const dRho = Math.abs(input.rhoS - input.rhoF);
  const weight = netWeight(input);
  const vStokes = (dRho * SETTLING_G * d * d) / (18 * input.mu);
  const reStokes = (input.rhoF * vStokes * d) / input.mu;
  const stokesValid = reStokes < 1;
  const v = terminal(input);
  const re = (input.rhoF * v * d) / input.mu;
  const cd = settlingCd(re);
  const regime = re < 1 ? 'Stokes' : re < 1000 ? 'intermediate' : 'Newton';
  const tau = (input.rhoS * d * d) / (18 * input.mu);
  const dir = rises ? 'rises' : 'falls';
  const stokes = stokesValid
    ? `Stokes' law gives v = (ρs − ρf)·g·d²/(18μ) = ${f(vStokes)} m/s at Re = ${f(reStokes)}, inside its range (Re below about 1).`
    : `Stokes' law would give ${f(vStokes)} m/s, but at that speed Re = ${f(reStokes)}, ${reStokes > 100 ? 'far ' : ''}outside its range (Re below about 1), so it overestimates.`;
  const curve =
    regime === 'Newton'
      ? `In Newton's range Cd ≈ 0.44, so the sphere ${dir} at ${f(v)} m/s (Re = ${f(re)}).`
      : `With the drag curve Cd = 24/Re·(1 + 0.15·Re^0.687) it ${dir} at ${f(v)} m/s (Re = ${f(re)}, Cd = ${f(cd)}, ${regime} range).`;
  const answer = `${stokes} ${curve}`;
  return { input, rises, weight, vStokes, reStokes, stokesValid, v, re, cd, regime, tau, answer };
}
