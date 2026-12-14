/**
 * Screw jack (power screw): effort, torque, efficiency and self-locking.
 * Lead L = starts × pitch; helix angle α = atan(L / (π·d)) at the mean diameter d.
 * Friction angle φ = atan(μ'), with μ' = μ / cos β for a thread of half-angle β (square: β = 0,
 * Acme: 14.5°, V: 30°), the usual approximation for inclined thread flanks.
 * Raising:  P = W·tan(α + φ) at the mean radius, thread torque T = P·d/2, plus collar torque μc·W·rc.
 * Lowering: torque W·tan(φ − α)·d/2 plus the collar torque; positive means it must be driven down
 *           (self-locking), negative that the load runs down by itself (overhauling).
 * Efficiency η = W·L / (2π·T_total); without a collar η = tan α / tan(α + φ), largest at α = 45° − φ/2.
 * Deterministic, no AI.
 */
import { sig4 } from './thermo';

export const SCREWJACK_LIMITS = { maxW: 1e7, minD: 1, maxD: 1000, minP: 0.1, maxP: 100, maxStarts: 4, maxMu: 1, maxRc: 1000, maxHandle: 5000 } as const;

export type ThreadForm = 'square' | 'acme' | 'v';

export const THREAD_HALF_ANGLE: Record<ThreadForm, number> = { square: 0, acme: 14.5, v: 30 };

export interface ScrewJackInput {
  form: ThreadForm;
  /** Load (N). */
  w: number;
  /** Mean thread diameter (mm). */
  d: number;
  /** Pitch (mm). */
  p: number;
  starts: number;
  mu: number;
  /** Mean collar radius (mm); 0 for no collar. */
  rc: number;
  muC: number;
  /** Handle length from the screw axis (mm). */
  handle: number;
}

export interface ScrewJackResult {
  input: ScrewJackInput;
  lead: number;
  /** Degrees. */
  alpha: number;
  muVirtual: number;
  /** Degrees. */
  phi: number;
  /** Effort at the mean radius to raise (N). */
  pRaise: number;
  threadTorque: number;
  collarTorque: number;
  /** Total torque to raise (N·m). */
  torqueRaise: number;
  handleForce: number;
  /** Torque to lower (N·m); positive means it must be driven down. */
  torqueLower: number;
  selfLocking: boolean;
  efficiency: number;
  /** Efficiency of the same screw without the collar. */
  threadEfficiency: number;
  /** Best possible efficiency without a collar, and the helix angle (degrees) where it occurs. */
  maxEfficiency: number;
  bestAlpha: number;
  answer: string;
}

const rad = (x: number) => (x * Math.PI) / 180;
const deg = (x: number) => (x * 180) / Math.PI;

/** Efficiency tan α / tan(α + φ) of a screw without collar friction (angles in degrees). */
export function screwEfficiency(alphaDeg: number, phiDeg: number): number {
  if (alphaDeg <= 0 || alphaDeg + phiDeg >= 90) return 0;
  return Math.tan(rad(alphaDeg)) / Math.tan(rad(alphaDeg + phiDeg));
}

export function parseScrewJack(form: ThreadForm, wT: string, dT: string, pT: string, startsT: string, muT: string, rcT: string, muCT: string, handleT: string): { values?: ScrewJackInput; error?: string } {
  const L = SCREWJACK_LIMITS;
  const n = (s: string) => (s.trim() === '' ? NaN : Number(s.trim().replace(/−/g, '-')));
  const w = n(wT);
  if (!Number.isFinite(w) || w <= 0 || w > L.maxW) return { error: 'The load W must be above 0 and at most 10,000,000 N.' };
  const d = n(dT);
  if (!Number.isFinite(d) || d < L.minD || d > L.maxD) return { error: 'The mean diameter must be between 1 mm and 1000 mm.' };
  const p = n(pT);
  if (!Number.isFinite(p) || p < L.minP || p > L.maxP) return { error: 'The pitch must be between 0.1 mm and 100 mm.' };
  const starts = n(startsT);
  if (!Number.isInteger(starts) || starts < 1 || starts > L.maxStarts) return { error: 'The number of starts must be a whole number from 1 to 4.' };
  const mu = n(muT);
  if (!Number.isFinite(mu) || mu < 0 || mu > L.maxMu) return { error: 'The thread friction coefficient μ must be between 0 and 1.' };
  const rc = rcT.trim() === '' ? 0 : n(rcT);
  if (!Number.isFinite(rc) || rc < 0 || rc > L.maxRc) return { error: 'The collar radius must be between 0 (no collar) and 1000 mm.' };
  const muC = muCT.trim() === '' ? 0 : n(muCT);
  if (!Number.isFinite(muC) || muC < 0 || muC > L.maxMu) return { error: 'The collar friction coefficient must be between 0 and 1.' };
  const handle = n(handleT);
  if (!Number.isFinite(handle) || handle <= 0 || handle > L.maxHandle) return { error: 'The handle length must be above 0 and at most 5000 mm.' };
  const alpha = deg(Math.atan((starts * p) / (Math.PI * d)));
  const phi = deg(Math.atan(mu / Math.cos(rad(THREAD_HALF_ANGLE[form]))));
  if (alpha + phi >= 89.9) return { error: 'The helix and friction angles add up to 90° or more, so no effort at the thread can raise the load. Use a smaller pitch or more diameter.' };
  return { values: { form, w, d, p, starts, mu, rc, muC, handle } };
}

export function solveScrewJack(input: ScrewJackInput): ScrewJackResult {
  const { form, w, d, p, starts, mu, rc, muC, handle } = input;
  const lead = starts * p;
  const alphaR = Math.atan(lead / (Math.PI * d));
  const muVirtual = mu / Math.cos(rad(THREAD_HALF_ANGLE[form]));
  const phiR = Math.atan(muVirtual);
  const pRaise = w * Math.tan(alphaR + phiR);
  const threadTorque = (pRaise * d) / 2 / 1000;
  const collarTorque = (muC * w * rc) / 1000;
  const torqueRaise = threadTorque + collarTorque;
  const handleForce = (torqueRaise * 1000) / handle;
  const torqueLower = (w * Math.tan(phiR - alphaR) * d) / 2 / 1000 + collarTorque;
  const selfLocking = torqueLower >= 0;
  const efficiency = (w * lead) / (2 * Math.PI * torqueRaise * 1000);
  const alpha = deg(alphaR);
  const phi = deg(phiR);
  const threadEfficiency = screwEfficiency(alpha, phi);
  const sinPhi = Math.sin(phiR);
  const maxEfficiency = (1 - sinPhi) / (1 + sinPhi);
  const bestAlpha = 45 - phi / 2;
  const lowerText = selfLocking
    ? `Self-locking: lowering needs ${sig4(torqueLower)} N·m.`
    : `Overhauling: the load runs down by itself unless ${sig4(-torqueLower)} N·m holds it.`;
  const answer = `Raising ${sig4(w)} N needs ${sig4(torqueRaise)} N·m (${sig4(handleForce)} N at the handle); efficiency ${sig4(efficiency * 100)} %. ${lowerText}`;
  return { input, lead, alpha, muVirtual, phi, pRaise, threadTorque, collarTorque, torqueRaise, handleForce, torqueLower, selfLocking, efficiency, threadEfficiency, maxEfficiency, bestAlpha, answer };
}
