/**
 * Strain energy in a bar under an axial load applied three ways: gradually, suddenly and by impact.
 * A weight W drops through a height h onto a collar at the end of a bar of area A, length L and modulus E.
 *   gradual:  σ = W / A
 *   sudden:   σ = 2W / A   (h = 0)
 *   impact:   W(h + δ) = σ²AL / (2E) with δ = σL / E, so σ = (W/A)·(1 + √(1 + 2AEh / (WL)))
 *   when h is much larger than δ: σ ≈ √(2EWh / (AL))
 *   proof resilience σy²AL/(2E); modulus of resilience σy²/(2E);
 *   largest drop height before yielding: h = σy²AL/(2EW) − σyL/E.
 * Loads in N, lengths in mm, areas in mm², stresses in MPa (N/mm²), E in GPa. Deterministic, no AI.
 */

export const IMPACTLOAD_LIMITS = { maxLoad: 10_000_000, maxHeight: 100_000, maxArea: 1_000_000, maxLength: 100_000, maxE: 500, maxStress: 5000 } as const;

export interface ImpactLoadInput {
  /** Falling weight or applied load, N. */
  W: number;
  /** Drop height onto the collar, mm (0 = suddenly applied). */
  h: number;
  /** Cross-section area, mm². */
  A: number;
  /** Bar length, mm. */
  L: number;
  /** Young's modulus, GPa. */
  E: number;
  /** Yield stress (elastic limit), MPa. */
  sy: number;
}

export interface ImpactLoadResult {
  input: ImpactLoadInput;
  /** W / A, MPa. */
  sGradual: number;
  /** 2W / A, MPa. */
  sSudden: number;
  /** Peak stress from the drop, MPa (equals sSudden when h = 0). */
  sImpact: number;
  /** √(2EWh/(AL)), MPa: the estimate that ignores δ next to h. */
  sApprox: number;
  /** Peak stress / gradual stress. */
  impactFactor: number;
  /** Extensions, mm. */
  dGradual: number;
  dImpact: number;
  /** Strain energy at the peak, J. */
  energy: number;
  /** Work done by the weight W(h + δ), J (equal to energy). */
  work: number;
  /** Proof resilience σy²AL/(2E), J. */
  proof: number;
  /** Modulus of resilience σy²/(2E), N·mm/mm³ (= MJ/m³). */
  modulus: number;
  /** Largest drop height before yielding, mm (negative: even a sudden load yields). */
  hMax: number;
  /** σy / peak stress. */
  safety: number;
  safe: boolean;
  answer: string;
}

export function fmtImpactLoad(v: number): string {
  if (v === 0) return '0';
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

export function parseImpactLoad(WText: string, hText: string, AText: string, LText: string, EText: string, syText: string): { values?: ImpactLoadInput; error?: string } {
  const lim = IMPACTLOAD_LIMITS;
  const num = (t: string): number | null => {
    const v = t.trim();
    return /^(\d+(\.\d*)?|\.\d+)$/.test(v) ? Number(v) : null;
  };
  const W = num(WText);
  if (W === null || W <= 0 || W > lim.maxLoad) return { error: `The load W is a number of newtons, more than 0 and at most ${lim.maxLoad}.` };
  const h = num(hText);
  if (h === null || h > lim.maxHeight) return { error: `The drop height h is a number of millimetres from 0 (a sudden load) to ${lim.maxHeight}.` };
  const A = num(AText);
  if (A === null || A <= 0 || A > lim.maxArea) return { error: `The area A is a number of mm², more than 0 and at most ${lim.maxArea}.` };
  const L = num(LText);
  if (L === null || L <= 0 || L > lim.maxLength) return { error: `The length L is a number of millimetres, more than 0 and at most ${lim.maxLength}.` };
  const E = num(EText);
  if (E === null || E <= 0 || E > lim.maxE) return { error: `Young's modulus E is a number of GPa, more than 0 and at most ${lim.maxE}.` };
  const sy = num(syText);
  if (sy === null || sy <= 0 || sy > lim.maxStress) return { error: `The yield stress is a number of MPa, more than 0 and at most ${lim.maxStress}.` };
  return { values: { W, h, A, L, E, sy } };
}

/** Peak stress (MPa) when W drops through h onto a bar: the positive root of the energy balance. */
export function impactStress(W: number, h: number, A: number, L: number, E: number): number {
  const Emp = E * 1000;
  return (W / A) * (1 + Math.sqrt(1 + (2 * A * Emp * h) / (W * L)));
}

export function solveImpactLoad(input: ImpactLoadInput): ImpactLoadResult {
  const { W, h, A, L, E, sy } = input;
  const f = fmtImpactLoad;
  const Emp = E * 1000;
  const sGradual = W / A;
  const sSudden = 2 * sGradual;
  const sImpact = impactStress(W, h, A, L, E);
  const sApprox = Math.sqrt((2 * Emp * W * h) / (A * L));
  const impactFactor = sImpact / sGradual;
  const dGradual = (sGradual * L) / Emp;
  const dImpact = (sImpact * L) / Emp;
  const energy = (sImpact ** 2 * A * L) / (2 * Emp) / 1000;
  const work = (W * (h + dImpact)) / 1000;
  const proof = (sy ** 2 * A * L) / (2 * Emp) / 1000;
  const modulus = sy ** 2 / (2 * Emp);
  const hMax = (sy ** 2 * A * L) / (2 * Emp * W) - (sy * L) / Emp;
  const safety = sy / sImpact;
  const safe = sImpact <= sy;
  const peak =
    h === 0
      ? `Applied suddenly (h = 0): σ = 2W/A = ${f(sSudden)} MPa, twice the gradual stress`
      : `Dropped from ${f(h)} mm: σ = (W/A)(1 + √(1 + 2AEh/(WL))) = ${f(sImpact)} MPa, ${f(impactFactor)} times the gradual stress (sudden load: ${f(sSudden)} MPa)`;
  const check = safe
    ? `Within the yield stress ${f(sy)} MPa (factor of safety ${f(safety)}).`
    : `Above the yield stress ${f(sy)} MPa, so the bar would yield and these elastic formulas no longer hold.`;
  const limit = hMax >= 0 ? ` The highest drop before yielding is ${f(hMax)} mm.` : ` Even applied suddenly this load yields the bar: no drop height is safe.`;
  const answer =
    `Gradually applied: σ = W/A = ${f(sGradual)} MPa. ${peak}; extension δ = σL/E = ${f(dImpact)} mm and strain energy U = σ²AL/(2E) = ${f(energy)} J = W(h + δ). ` +
    check +
    limit;
  return { input, sGradual, sSudden, sImpact, sApprox, impactFactor, dGradual, dImpact, energy, work, proof, modulus, hMax, safety, safe, answer };
}
