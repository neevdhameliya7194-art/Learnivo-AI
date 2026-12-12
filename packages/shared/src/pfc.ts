/**
 * Power factor correction with shunt capacitors. A lagging load takes P kW at power factor pf1;
 * capacitors supply Qc = P(tan φ1 − tan φ2) kVAR so the supply sees pf2. Single-phase:
 * C = Qc / (ωV²). Three-phase at line voltage V: a delta bank needs Qc / (3ωV²) per phase and a
 * star bank Qc / (ωV²) per phase (three times as much, because each sees V/√3). Deterministic, no AI.
 */
import { sig4 } from './thermo';

export const PFC_LIMITS = { maxKw: 100000, maxVolts: 1000000, maxHz: 1000 } as const;

export interface PfcInput {
  phases: 1 | 3;
  /** Real power in kW. */
  p: number;
  pf1: number;
  pf2: number;
  /** Supply voltage (line voltage for three-phase), V. */
  v: number;
  f: number;
}

export interface PfcResult {
  input: PfcInput;
  phi1: number;
  phi2: number;
  /** kVAR */
  q1: number;
  q2: number;
  qc: number;
  /** kVA */
  s1: number;
  s2: number;
  /** Line current before and after, A. */
  i1: number;
  i2: number;
  /** Per cent fall in line current. */
  drop: number;
  /** Farads: single-phase capacitor, or per phase of a delta / star bank. */
  c: number;
  cDelta: number | null;
  cStar: number | null;
  steps: string[];
  answer: string;
}

const toNum = (t: string) => {
  const s = t.trim().replace(/−/g, '-');
  return s ? Number(s) : NaN;
};

const deg = (rad: number) => (rad * 180) / Math.PI;

/** Farads shown as µF (or mF / nF when far from that range). */
export function pfcFarads(c: number): string {
  if (c >= 0.1) return `${sig4(c * 1000)} mF`;
  if (c < 1e-7) return `${sig4(c * 1e9)} nF`;
  return `${sig4(c * 1e6)} µF`;
}

export function parsePfc(phasesText: string, pText: string, pf1Text: string, pf2Text: string, vText: string, fText: string): { values?: PfcInput; error?: string } {
  const phases = Number(phasesText);
  if (phases !== 1 && phases !== 3) return { error: 'Choose a single-phase or three-phase supply.' };
  const p = toNum(pText);
  if (!Number.isFinite(p) || p <= 0 || p > PFC_LIMITS.maxKw) return { error: `The load power must be above 0 and at most ${PFC_LIMITS.maxKw} kW.` };
  const pf1 = toNum(pf1Text);
  if (!Number.isFinite(pf1) || pf1 <= 0 || pf1 >= 1) return { error: 'The present power factor must be between 0 and 1 (lagging), such as 0.7.' };
  const pf2 = toNum(pf2Text);
  if (!Number.isFinite(pf2) || pf2 <= 0 || pf2 > 1) return { error: 'The target power factor must be above 0 and at most 1.' };
  if (pf2 <= pf1) return { error: 'The target power factor must be higher than the present one, or no capacitor is needed.' };
  const v = toNum(vText);
  if (!Number.isFinite(v) || v <= 0 || v > PFC_LIMITS.maxVolts) return { error: `The voltage must be above 0 and at most ${PFC_LIMITS.maxVolts} V.` };
  const f = toNum(fText);
  if (!Number.isFinite(f) || f <= 0 || f > PFC_LIMITS.maxHz) return { error: `The frequency must be above 0 and at most ${PFC_LIMITS.maxHz} Hz.` };
  return { values: { phases, p, pf1, pf2, v, f } };
}

export function solvePfc(input: PfcInput): PfcResult {
  const { phases, p, pf1, pf2, v, f } = input;
  const phi1 = Math.acos(pf1);
  const phi2 = Math.acos(pf2);
  const q1 = p * Math.tan(phi1);
  const q2 = p * Math.tan(phi2);
  const qc = q1 - q2;
  const s1 = p / pf1;
  const s2 = p / pf2;
  const k = phases === 3 ? Math.sqrt(3) * v : v;
  const i1 = (s1 * 1000) / k;
  const i2 = (s2 * 1000) / k;
  const drop = (100 * (i1 - i2)) / i1;
  const w = 2 * Math.PI * f;
  const cStar = phases === 3 ? (qc * 1000) / (w * v * v) : null;
  const cDelta = phases === 3 ? (qc * 1000) / (3 * w * v * v) : null;
  const c = phases === 3 ? cDelta! : (qc * 1000) / (w * v * v);
  const steps = [
    `φ1 = cos⁻¹ ${pf1} = ${sig4(deg(phi1))}°, so Q1 = P tan φ1 = ${sig4(p)} × ${sig4(Math.tan(phi1))} = ${sig4(q1)} kVAR.`,
    `φ2 = cos⁻¹ ${pf2} = ${sig4(deg(phi2))}°, so Q2 = P tan φ2 = ${sig4(p)} × ${sig4(Math.tan(phi2))} = ${sig4(q2)} kVAR.`,
    `Capacitors must supply Qc = Q1 − Q2 = ${sig4(qc)} kVAR. P stays ${sig4(p)} kW.`,
    phases === 1
      ? `C = Qc / (2πf V²) = ${sig4(qc * 1000)} / (2π × ${sig4(f)} × ${sig4(v)}²) = ${pfcFarads(c)}.`
      : `Delta bank: each capacitor sees ${sig4(v)} V and supplies Qc/3, so C = Qc / (3 × 2πf V²) = ${pfcFarads(cDelta!)} per phase. Star bank: each sees ${sig4(v / Math.sqrt(3))} V, so C = Qc / (2πf V²) = ${pfcFarads(cStar!)} per phase.`,
    `Apparent power ${sig4(s1)} → ${sig4(s2)} kVA; line current ${sig4(i1)} → ${sig4(i2)} A (${phases === 3 ? 'I = S / (√3 V)' : 'I = S / V'}).`,
  ];
  const cText = phases === 1 ? `a ${pfcFarads(c)} capacitor` : `${pfcFarads(cDelta!)} per phase in delta (${pfcFarads(cStar!)} in star)`;
  const answer = `Raising the power factor from ${pf1} to ${pf2} at ${sig4(p)} kW needs ${sig4(qc)} kVAR: ${cText}. The line current falls from ${sig4(i1)} A to ${sig4(i2)} A, ${sig4(drop)} % less.`;
  return { input, phi1, phi2, q1, q2, qc, s1, s2, i1, i2, drop, c, cDelta, cStar, steps, answer };
}
