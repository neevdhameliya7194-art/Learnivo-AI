/**
 * Putnam's resource allocation model (SLIM): staffing follows a Rayleigh–Norden curve.
 *   Staff at time t:      m(t) = (K / td²) · t · e^(−t² / (2 td²))
 *   Effort used by t:     E(t) = K (1 − e^(−t² / (2 td²)))
 *   Peak staff (at td):   m0 = K / (td √e)
 *   Software equation:    L = C · K^(1/3) · td^(4/3)   ⇒   K = L³ / (C³ td⁴)
 *   Difficulty D = K / td²,  manpower build-up D0 = K / td³.
 *   Same size, other schedule: K2 = K1 (td1 / td2)⁴ (the fourth-power law).
 * K is the total life-cycle effort in person-years, td the delivery time in years (where staffing
 * peaks) and C the productivity (technology) parameter. Deterministic, no AI.
 */
import { sig4 } from './thermo';

export const PUTNAM_LIMITS = { maxSize: 1e7, minC: 100, maxC: 100000, maxYears: 10 } as const;

export interface PutnamInput {
  /** Size L in lines of code. */
  size: number;
  /** Productivity (technology) parameter C. */
  c: number;
  /** Planned delivery time td in years. */
  td: number;
  /** Another delivery time to compare, in years. */
  td2: number;
}

export interface PutnamPlan {
  td: number;
  /** Total life-cycle effort K (person-years). */
  effort: number;
  /** Effort used up to delivery, K(1 − e^(−1/2)) (person-years). */
  devEffort: number;
  /** Peak staff K/(td√e) (people). */
  peak: number;
  difficulty: number;
  buildup: number;
}

export interface PutnamResult {
  input: PutnamInput;
  plan: PutnamPlan;
  other: PutnamPlan;
  /** K2 / K1. */
  ratio: number;
  /** td2 is less than 75% of td: usually counted as an impossible schedule. */
  impossible: boolean;
  steps: string[];
  answer: string;
}

/** Staff (people) at time t on the Rayleigh curve of total effort K peaking at td. */
export function putnamStaff(k: number, td: number, t: number): number {
  return (k / (td * td)) * t * Math.exp(-(t * t) / (2 * td * td));
}

/** Cumulative effort (person-years) used by time t. */
export function putnamEffortBy(k: number, td: number, t: number): number {
  return k * (1 - Math.exp(-(t * t) / (2 * td * td)));
}

/** Total life-cycle effort K = L³ / (C³ td⁴), person-years. */
export function putnamEffort(size: number, c: number, td: number): number {
  return (size / c) ** 3 / td ** 4;
}

function plan(size: number, c: number, td: number): PutnamPlan {
  const effort = putnamEffort(size, c, td);
  return {
    td,
    effort,
    devEffort: putnamEffortBy(effort, td, td),
    peak: effort / (td * Math.sqrt(Math.E)),
    difficulty: effort / td ** 2,
    buildup: effort / td ** 3,
  };
}

export function parsePutnam(sizeText: string, cText: string, tdText: string, td2Text: string): { values?: PutnamInput; error?: string } {
  const n = (s: string) => (s.trim() === '' ? NaN : Number(s.trim().replace(/,/g, '')));
  const size = n(sizeText);
  const c = n(cText);
  const td = n(tdText);
  const td2 = n(td2Text);
  const L = PUTNAM_LIMITS;
  if (!Number.isFinite(size) || size < 100 || size > L.maxSize) return { error: 'The size must be between 100 and 10,000,000 lines of code.' };
  if (!Number.isFinite(c) || c < L.minC || c > L.maxC) return { error: 'The productivity parameter C must be between 100 and 100,000.' };
  if (!Number.isFinite(td) || td <= 0 || td > L.maxYears) return { error: 'The delivery time td must be more than 0 and at most 10 years.' };
  if (!Number.isFinite(td2) || td2 <= 0 || td2 > L.maxYears) return { error: 'The delivery time to compare must be more than 0 and at most 10 years.' };
  return { values: { size, c, td, td2 } };
}

export function solvePutnam(input: PutnamInput): PutnamResult {
  const { size, c, td, td2 } = input;
  const p = plan(size, c, td);
  const o = plan(size, c, td2);
  const ratio = o.effort / p.effort;
  const impossible = td2 < 0.75 * td - 1e-12;
  const s = sig4;
  const change = ratio > 1 + 1e-12 ? `${s(ratio)} times the effort` : ratio < 1 - 1e-12 ? `only ${s(ratio)} of the effort` : 'the same effort';
  const steps = [
    `Software equation: L = C · K^(1/3) · td^(4/3), so K = (L/C)³ / td⁴ = (${s(size)}/${s(c)})³ / ${s(td)}⁴ = ${s(p.effort)} person-years over the whole life cycle.`,
    `Effort up to delivery: E(td) = K(1 − e^(−1/2)) = 0.3935 × ${s(p.effort)} = ${s(p.devEffort)} person-years (about 39% of K).`,
    `Peak staff at t = td: m0 = K/(td√e) = ${s(p.effort)}/(${s(td)} × 1.649) = ${s(p.peak)} people.`,
    `Difficulty D = K/td² = ${s(p.difficulty)} and manpower build-up D0 = K/td³ = ${s(p.buildup)}.`,
    `Delivering in ${s(td2)} years instead: K2 = K (td/td2)⁴ = ${s(p.effort)} × (${s(td)}/${s(td2)})⁴ = ${s(o.effort)} person-years, ${change}, with a peak of ${s(o.peak)} people.`,
    ...(impossible ? [`${s(td2)} years is less than 75% of ${s(td)} years: Putnam's studies treat a squeeze this hard as impossible in practice.`] : []),
  ];
  const answer = `K = ${s(p.effort)} person-years, ${s(p.devEffort)} of them before delivery at ${s(td)} years, with a peak of ${s(p.peak)} people. In ${s(td2)} years: ${s(o.effort)} person-years (×${s(ratio)}).`;
  return { input, plan: p, other: o, ratio, impossible, steps, answer };
}
