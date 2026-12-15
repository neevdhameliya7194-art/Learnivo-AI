/**
 * Hydraulic jump in a horizontal rectangular channel (frictionless bed, uniform velocity).
 *   q = Q / b; V = q / y; Froude number Fr = V / √(g·y); critical depth yc = (q² / g)^(1/3)
 *   sequent (conjugate) depth y2 = (y1 / 2)·(√(1 + 8·Fr1²) − 1), from conservation of momentum
 *   specific energy E = y + V² / 2g; head lost hL = E1 − E2 = (y2 − y1)³ / (4·y1·y2); power lost ρ·g·Q·hL
 *   jump type by Fr1 (undular, weak, oscillating, steady, strong); length about 6 × (y2 − y1).
 * A jump needs supercritical flow upstream (Fr1 > 1). Deterministic, no AI. g = 9.81 m/s², ρ = 1000 kg/m³.
 */

export const HYDJUMP_G = 9.81;
export const HYDJUMP_RHO = 1000;
export const HYDJUMP_LIMITS = { maxWidth: 100, maxFlow: 10000, maxDepth: 50 } as const;

export interface HydJumpInput {
  /** Channel width, m. */
  b: number;
  /** Discharge, m³/s. */
  Q: number;
  /** Depth before the jump, m. */
  y1: number;
}

export type JumpType = 'none' | 'undular' | 'weak' | 'oscillating' | 'steady' | 'strong';

export interface HydJumpResult {
  input: HydJumpInput;
  /** Discharge per metre width, m²/s. */
  q: number;
  v1: number;
  fr1: number;
  yc: number;
  /** Minimum specific energy (at critical depth), m. */
  emin: number;
  e1: number;
  /** False when the incoming flow is not supercritical. */
  jump: boolean;
  type: JumpType;
  y2: number;
  v2: number;
  fr2: number;
  e2: number;
  /** Head lost, m. */
  hl: number;
  /** Power lost, kW. */
  power: number;
  /** Jump height y2 − y1, m. */
  height: number;
  /** Rough length 6 × (y2 − y1), m. */
  length: number;
  /** E2 / E1. */
  efficiency: number;
  answer: string;
}

export function fmtHydJump(v: number): string {
  if (v === 0) return '0';
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

export const JUMP_TYPE_INFO: Record<JumpType, string> = {
  none: 'no jump',
  undular: 'an undular jump (Fr1 1 to 1.7: a wavy surface)',
  weak: 'a weak jump (Fr1 1.7 to 2.5: small rollers, little loss)',
  oscillating: 'an oscillating jump (Fr1 2.5 to 4.5: an unsteady jet that sends waves downstream)',
  steady: 'a steady jump (Fr1 4.5 to 9: well formed and stable, the best for energy dissipation)',
  strong: 'a strong jump (Fr1 above 9: rough and choppy, very high loss)',
};

export function jumpType(fr1: number): JumpType {
  if (fr1 <= 1) return 'none';
  if (fr1 < 1.7) return 'undular';
  if (fr1 < 2.5) return 'weak';
  if (fr1 < 4.5) return 'oscillating';
  if (fr1 <= 9) return 'steady';
  return 'strong';
}

/** Specific energy at depth y for a discharge q per metre. */
export function specificEnergy(q: number, y: number): number {
  return y + (q * q) / (2 * HYDJUMP_G * y * y);
}

export function parseHydJump(bText: string, qText: string, y1Text: string): { values?: HydJumpInput; error?: string } {
  const L = HYDJUMP_LIMITS;
  const num = (t: string): number | null => {
    const v = t.trim();
    return /^(\d+(\.\d*)?|\.\d+)$/.test(v) ? Number(v) : null;
  };
  const b = num(bText);
  if (b === null || b <= 0 || b > L.maxWidth) return { error: `The channel width is a number of metres, more than 0 and at most ${L.maxWidth}.` };
  const Q = num(qText);
  if (Q === null || Q <= 0 || Q > L.maxFlow) return { error: `The discharge Q is a number of m³/s, more than 0 and at most ${L.maxFlow}.` };
  const y1 = num(y1Text);
  if (y1 === null || y1 <= 0 || y1 > L.maxDepth) return { error: `The depth before the jump is a number of metres, more than 0 and at most ${L.maxDepth}.` };
  return { values: { b, Q, y1 } };
}

export function solveHydJump(input: HydJumpInput): HydJumpResult {
  const g = HYDJUMP_G;
  const { b, Q, y1 } = input;
  const f = fmtHydJump;
  const q = Q / b;
  const v1 = q / y1;
  const fr1 = v1 / Math.sqrt(g * y1);
  const yc = Math.cbrt((q * q) / g);
  const emin = 1.5 * yc;
  const e1 = specificEnergy(q, y1);
  const type = jumpType(fr1);
  const head = `q = ${f(Q)} / ${f(b)} = ${f(q)} m²/s, V1 = ${f(v1)} m/s, Fr1 = ${f(fr1)}`;
  if (type === 'none') {
    return {
      input, q, v1, fr1, yc, emin, e1, jump: false, type, y2: y1, v2: v1, fr2: fr1, e2: e1, hl: 0, power: 0, height: 0, length: 0, efficiency: 1,
      answer: `${head}. The flow is not supercritical (Fr1 ≤ 1; y1 = ${f(y1)} m is not below the critical depth ${f(yc)} m), so no hydraulic jump forms. A jump needs fast, shallow flow upstream.`,
    };
  }
  const y2 = (y1 / 2) * (Math.sqrt(1 + 8 * fr1 * fr1) - 1);
  const v2 = q / y2;
  const fr2 = v2 / Math.sqrt(g * y2);
  const e2 = specificEnergy(q, y2);
  const hl = (y2 - y1) ** 3 / (4 * y1 * y2);
  const power = (HYDJUMP_RHO * g * Q * hl) / 1000;
  const height = y2 - y1;
  const length = 6 * height;
  const efficiency = e2 / e1;
  const answer =
    `${head} (supercritical), so a jump forms: y2 = ${f(y1)}/2 × (√(1 + 8 × ${f(fr1)}²) − 1) = ${f(y2)} m, where Fr2 = ${f(fr2)}. ` +
    `It loses hL = ${f(hl)} m of head (${f((1 - efficiency) * 100)}% of E1 = ${f(e1)} m), that is ${f(power)} kW. ` +
    `It is ${JUMP_TYPE_INFO[type].split(' (')[0]}, ${f(height)} m high and roughly ${f(length)} m long.`;
  return { input, q, v1, fr1, yc, emin, e1, jump: true, type, y2, v2, fr2, e2, hl, power, height, length, efficiency, answer };
}
