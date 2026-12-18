/**
 * Stationary normal shock in a perfect gas (constant γ), steady one-dimensional flow:
 *   M2² = (1 + ½(γ − 1)M1²)/(γM1² − ½(γ − 1))
 *   p2/p1 = 1 + 2γ(M1² − 1)/(γ + 1),  ρ2/ρ1 = V1/V2 = (γ + 1)M1²/((γ − 1)M1² + 2),  T2/T1 = (p2/p1)/(ρ2/ρ1)
 *   p02/p01 = [(γ + 1)M1²/((γ − 1)M1² + 2)]^(γ/(γ−1)) · [(γ + 1)/(2γM1² − (γ − 1))]^(1/(γ−1))
 *   Δs = −R ln(p02/p01); the stagnation temperature T0 does not change.
 * With p1 and T1 it also gives the absolute values and velocities. Deterministic, no AI.
 */

export const SHOCK_LIMITS = { maxMach: 10, maxGamma: 1.67, maxP: 1e5, maxT: 5000, maxR: 10_000 } as const;

export interface ShockInput {
  gamma: number;
  m1: number;
  /** Upstream static pressure (kPa) and temperature (K). */
  p1: number;
  t1: number;
  /** Gas constant (J/kg·K). */
  r: number;
}

export interface ShockResult {
  input: ShockInput;
  m2: number;
  pRatio: number;
  rhoRatio: number;
  tRatio: number;
  /** Stagnation pressure ratio p02/p01 (below 1: the loss). */
  p0Ratio: number;
  /** Entropy rise Δs (J/kg·K). */
  ds: number;
  p2: number;
  t2: number;
  v1: number;
  v2: number;
  p01: number;
  p02: number;
  t0: number;
  answer: string;
}

export const shockSig = (v: number) => {
  if (Math.abs(v) < 1e-9) return '0';
  return Number(v.toPrecision(4)).toString().replace('-', '−');
};

const num = (t: string) => Number(t.trim().replace(/[−–]/g, '-'));

export function parseShock(gammaText: string, m1Text: string, p1Text: string, t1Text: string, rText: string): { values?: ShockInput; error?: string } {
  const gamma = num(gammaText);
  const m1 = num(m1Text);
  const p1 = num(p1Text);
  const t1 = num(t1Text);
  const r = num(rText);
  if (!gammaText.trim() || !Number.isFinite(gamma) || gamma <= 1 || gamma > SHOCK_LIMITS.maxGamma) return { error: `γ, the ratio of specific heats, is above 1 and at most ${SHOCK_LIMITS.maxGamma} (1.4 for air).` };
  if (!m1Text.trim() || !Number.isFinite(m1)) return { error: 'The upstream Mach number M1 is a number, such as 2.' };
  if (m1 <= 1) return { error: 'A normal shock needs supersonic flow ahead of it: M1 must be above 1.' };
  if (m1 > SHOCK_LIMITS.maxMach) return { error: `Keep M1 at most ${SHOCK_LIMITS.maxMach}; beyond that air no longer behaves as a perfect gas with constant γ.` };
  if (!p1Text.trim() || !Number.isFinite(p1) || p1 <= 0 || p1 > SHOCK_LIMITS.maxP) return { error: `The upstream pressure p1 is a number of kPa above 0 and up to ${SHOCK_LIMITS.maxP}.` };
  if (!t1Text.trim() || !Number.isFinite(t1) || t1 <= 0 || t1 > SHOCK_LIMITS.maxT) return { error: `The upstream temperature T1 is a number of kelvin above 0 and up to ${SHOCK_LIMITS.maxT}.` };
  if (!rText.trim() || !Number.isFinite(r) || r <= 0 || r > SHOCK_LIMITS.maxR) return { error: `The gas constant R is a number of J/kg·K above 0 and up to ${SHOCK_LIMITS.maxR} (287 for air).` };
  return { values: { gamma, m1, p1, t1, r } };
}

/** The ratios across a normal shock for γ and M1 (no absolute values). */
export function shockRatios(gamma: number, m1: number) {
  const g = gamma;
  const m = m1 * m1;
  const m2 = Math.sqrt((1 + ((g - 1) / 2) * m) / (g * m - (g - 1) / 2));
  const pRatio = 1 + ((2 * g) / (g + 1)) * (m - 1);
  const rhoRatio = ((g + 1) * m) / ((g - 1) * m + 2);
  const tRatio = pRatio / rhoRatio;
  const p0Ratio = Math.pow(rhoRatio, g / (g - 1)) * Math.pow((g + 1) / (2 * g * m - (g - 1)), 1 / (g - 1));
  return { m2, pRatio, rhoRatio, tRatio, p0Ratio };
}

export function solveShock(input: ShockInput): ShockResult {
  const { gamma: g, m1, p1, t1, r } = input;
  const { m2, pRatio, rhoRatio, tRatio, p0Ratio } = shockRatios(g, m1);
  const p2 = p1 * pRatio;
  const t2 = t1 * tRatio;
  const v1 = m1 * Math.sqrt(g * r * t1);
  const v2 = m2 * Math.sqrt(g * r * t2);
  const p01 = p1 * Math.pow(1 + ((g - 1) / 2) * m1 * m1, g / (g - 1));
  const p02 = p01 * p0Ratio;
  const t0 = t1 * (1 + ((g - 1) / 2) * m1 * m1);
  const ds = -r * Math.log(p0Ratio);
  const answer = `M1 = ${shockSig(m1)} drops to M2 = ${shockSig(m2)}: pressure ×${shockSig(pRatio)}, density ×${shockSig(rhoRatio)}, temperature ×${shockSig(tRatio)}, and ${shockSig((1 - p0Ratio) * 100)}% of the stagnation pressure is lost (p02/p01 = ${shockSig(p0Ratio)}).`;
  return { input, m2, pRatio, rhoRatio, tRatio, p0Ratio, ds, p2, t2, v1, v2, p01, p02, t0, answer };
}
