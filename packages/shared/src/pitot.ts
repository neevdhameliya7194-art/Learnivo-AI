/**
 * Pitot-static tube: point velocity of a stream from the difference between stagnation and static
 * pressure, read on a U-tube differential manometer.
 *   Δp = (ρm − ρ)·g·h          (h = manometer deflection, ρm = manometer liquid, ρ = flowing fluid)
 *   velocity head x = Δp / (ρ·g) = h·(ρm/ρ − 1)   (metres of the flowing fluid)
 *   v = C·√(2·Δp/ρ) = C·√(2·g·x)                 (C = coefficient of the tube, about 0.98 to 1)
 * Incompressible flow is assumed; for a gas that holds below about Mach 0.3. Deterministic, no AI.
 */

export const PITOT_G = 9.81;
/** Speed of sound in air at 20 °C, used only for the Mach-number check on gases. */
export const PITOT_SOUND = 343;

export const PITOT_LIMITS = { minRho: 0.05, maxRho: 20000, maxH: 2000, minC: 0.5, maxC: 1, gasBelow: 10 } as const;

export interface PitotInput {
  /** Density of the flowing fluid, kg/m³. */
  rho: number;
  /** Density of the manometer liquid, kg/m³. */
  rhoM: number;
  /** Manometer deflection, mm. */
  h: number;
  /** Coefficient of the tube. */
  c: number;
}

export interface PitotResult {
  input: PitotInput;
  /** Dynamic pressure, Pa. */
  dp: number;
  /** Velocity head, m of the flowing fluid. */
  head: number;
  ideal: number;
  v: number;
  /** Mach number against air at 20 °C; null for liquids. */
  mach: number | null;
  /** Points (h in mm, v in m/s) of the v–h curve up to twice the reading. */
  curve: { h: number; v: number }[];
  steps: string[];
  answer: string;
}

export function pitotShow(v: number): string {
  if (Math.abs(v) < 1e-12) return '0';
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

/** Velocity (m/s) for a deflection of h mm. */
export function pitotVelocity(rho: number, rhoM: number, h: number, c: number): number {
  return c * Math.sqrt((2 * (rhoM - rho) * PITOT_G * (h / 1000)) / rho);
}

export function parsePitot(rhoText: string, rhoMText: string, hText: string, cText: string): { values?: PitotInput; error?: string } {
  const L = PITOT_LIMITS;
  const num = (t: string) => (t.trim() === '' ? NaN : Number(t.trim()));
  const rho = num(rhoText);
  const rhoM = num(rhoMText);
  const h = num(hText);
  const c = num(cText);
  if (!Number.isFinite(rho) || rho < L.minRho || rho > L.maxRho) return { error: `The density of the flowing fluid is a number from ${L.minRho} to ${L.maxRho} kg/m³ (air is about 1.2, water 1000).` };
  if (!Number.isFinite(rhoM) || rhoM > L.maxRho) return { error: `The density of the manometer liquid is a number up to ${L.maxRho} kg/m³ (water 1000, mercury 13600).` };
  if (rhoM <= rho) return { error: 'The manometer liquid must be denser than the flowing fluid, or it would not stay at the bottom of the U-tube.' };
  if (!Number.isFinite(h) || h <= 0 || h > L.maxH) return { error: `The manometer reading is more than 0 and at most ${L.maxH} mm.` };
  if (!Number.isFinite(c) || c < L.minC || c > L.maxC) return { error: `The coefficient of the tube is a number from ${L.minC} to ${L.maxC} (a good tube is 0.98 to 1).` };
  return { values: { rho, rhoM, h, c } };
}

export function solvePitot(input: PitotInput): PitotResult {
  const { rho, rhoM, h, c } = input;
  const s = pitotShow;
  const dp = (rhoM - rho) * PITOT_G * (h / 1000);
  const head = dp / (rho * PITOT_G);
  const ideal = Math.sqrt((2 * dp) / rho);
  const v = c * ideal;
  const mach = rho < PITOT_LIMITS.gasBelow ? v / PITOT_SOUND : null;
  const curve = Array.from({ length: 41 }, (_, i) => {
    const hh = (2 * h * i) / 40;
    return { h: hh, v: pitotVelocity(rho, rhoM, hh, c) };
  });
  const steps = [
    `Dynamic pressure: Δp = (ρm − ρ)·g·h = (${s(rhoM)} − ${s(rho)}) × 9.81 × ${s(h / 1000)} = ${s(dp)} Pa.`,
    `Velocity head: x = Δp ÷ (ρ·g) = ${s(dp)} ÷ (${s(rho)} × 9.81) = ${s(head)} m of the flowing fluid.`,
    `Ideal velocity: √(2·Δp ÷ ρ) = √(2 × ${s(dp)} ÷ ${s(rho)}) = ${s(ideal)} m/s.`,
    `Actual velocity: v = C × ideal = ${s(c)} × ${s(ideal)} = ${s(v)} m/s.`,
  ];
  if (mach !== null) steps.push(mach <= 0.3 ? `Mach number ≈ ${s(v)} ÷ 343 = ${s(mach)}, below 0.3, so treating the gas as incompressible is fine.` : `Mach number ≈ ${s(v)} ÷ 343 = ${s(mach)}, above 0.3: the gas compresses at the tip, so this incompressible formula reads too high.`);
  const answer = `Velocity at the tip = ${s(v)} m/s. The manometer shows a dynamic pressure of ${s(dp)} Pa, a velocity head of ${s(head)} m of the flowing fluid.`;
  return { input, dp, head, ideal, v, mach, curve, steps, answer };
}
