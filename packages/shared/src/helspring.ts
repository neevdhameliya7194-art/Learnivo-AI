/**
 * Close-coiled helical compression spring under an axial load W (round wire).
 *   spring index C = D / d; direct-shear factor Ks = 1 + 0.5 / C; Wahl factor K = (4C − 1)/(4C − 4) + 0.615 / C
 *   shear stress τ = K · 8·W·D / (π·d³); deflection δ = 8·W·D³·n / (G·d⁴); stiffness k = W / δ; energy U = ½·W·δ
 *   squared and ground ends: total coils n + 2, solid length (n + 2)·d,
 *   free length = solid length + δ + 0.15·δ (a 15% clearance between coils), pitch = free length / (total coils − 1)
 *   largest load at the allowable stress: W = τallow·π·d³ / (8·K·D).
 * Lengths in mm, loads in N, stresses in MPa (N/mm²), G in GPa. Deterministic, no AI.
 */

export const HELSPRING_LIMITS = { maxWire: 100, maxCoil: 1000, maxCoils: 100, maxLoad: 1_000_000, maxG: 200, maxStress: 5000 } as const;

export interface HelSpringInput {
  /** Wire diameter, mm. */
  d: number;
  /** Mean coil diameter, mm. */
  D: number;
  /** Active coils. */
  n: number;
  /** Axial load, N. */
  W: number;
  /** Modulus of rigidity, GPa. */
  G: number;
  /** Allowable shear stress, MPa. */
  tauAllow: number;
}

export interface HelSpringResult {
  input: HelSpringInput;
  /** Spring index D / d. */
  C: number;
  /** Direct-shear (Ks) factor. */
  ks: number;
  /** Wahl factor. */
  K: number;
  /** 8WD/(πd³), MPa, with no correction. */
  tauNominal: number;
  /** Ks × nominal, MPa. */
  tauDirect: number;
  /** K × nominal: the largest shear stress, MPa. */
  tau: number;
  /** Deflection, mm. */
  delta: number;
  /** Stiffness, N/mm. */
  k: number;
  /** Energy stored, J. */
  energy: number;
  totalCoils: number;
  solidLength: number;
  freeLength: number;
  pitch: number;
  /** Free length / mean coil diameter (above 4, a compression spring may buckle unless guided). */
  slenderness: number;
  /** Allowable stress / τ. */
  safety: number;
  safe: boolean;
  /** Largest load at the allowable stress, N. */
  maxLoad: number;
  /** Advice about the spring index, or ''. */
  indexNote: string;
  answer: string;
}

export function fmtHelSpring(v: number): string {
  if (v === 0) return '0';
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

export function wahlFactor(C: number): number {
  return (4 * C - 1) / (4 * C - 4) + 0.615 / C;
}

export function parseHelSpring(
  dText: string,
  DText: string,
  nText: string,
  WText: string,
  GText: string,
  tauText: string,
): { values?: HelSpringInput; error?: string } {
  const L = HELSPRING_LIMITS;
  const num = (t: string): number | null => {
    const v = t.trim();
    return /^(\d+(\.\d*)?|\.\d+)$/.test(v) ? Number(v) : null;
  };
  const d = num(dText);
  if (d === null || d <= 0 || d > L.maxWire) return { error: `The wire diameter d is a number of millimetres, more than 0 and at most ${L.maxWire}.` };
  const D = num(DText);
  if (D === null || D <= 0 || D > L.maxCoil) return { error: `The mean coil diameter D is a number of millimetres, more than 0 and at most ${L.maxCoil}.` };
  if (D < 2 * d) return { error: 'The mean coil diameter must be at least twice the wire diameter (spring index D/d of 2 or more).' };
  const n = num(nText);
  if (n === null || n < 1 || n > L.maxCoils) return { error: `The number of active coils is a number from 1 to ${L.maxCoils}.` };
  const W = num(WText);
  if (W === null || W <= 0 || W > L.maxLoad) return { error: `The load W is a number of newtons, more than 0 and at most ${L.maxLoad}.` };
  const G = num(GText);
  if (G === null || G <= 0 || G > L.maxG) return { error: `The modulus of rigidity G is a number of GPa, more than 0 and at most ${L.maxG}.` };
  const tauAllow = num(tauText);
  if (tauAllow === null || tauAllow <= 0 || tauAllow > L.maxStress) return { error: `The allowable shear stress is a number of MPa, more than 0 and at most ${L.maxStress}.` };
  return { values: { d, D, n, W, G, tauAllow } };
}

export function solveHelSpring(input: HelSpringInput): HelSpringResult {
  const { d, D, n, W, G, tauAllow } = input;
  const f = fmtHelSpring;
  const C = D / d;
  const ks = 1 + 0.5 / C;
  const K = wahlFactor(C);
  const tauNominal = (8 * W * D) / (Math.PI * d ** 3);
  const tauDirect = ks * tauNominal;
  const tau = K * tauNominal;
  const delta = (8 * W * D ** 3 * n) / (G * 1000 * d ** 4);
  const k = W / delta;
  const energy = (0.5 * W * delta) / 1000;
  const totalCoils = n + 2;
  const solidLength = totalCoils * d;
  const freeLength = solidLength + 1.15 * delta;
  const pitch = freeLength / (totalCoils - 1);
  const slenderness = freeLength / D;
  const safety = tauAllow / tau;
  const safe = tau <= tauAllow;
  const maxLoad = (tauAllow * Math.PI * d ** 3) / (8 * K * D);
  const indexNote = C < 4 ? 'An index below 4 is hard to coil and has high curvature stress.' : C > 12 ? 'An index above 12 makes a floppy spring that tangles and buckles easily.' : '';
  const check = safe
    ? `within the allowable ${f(tauAllow)} MPa (factor of safety ${f(safety)})`
    : `above the allowable ${f(tauAllow)} MPa, so the spring would fail: it can carry at most ${f(maxLoad)} N`;
  const answer =
    `C = ${f(D)}/${f(d)} = ${f(C)}, Wahl factor K = ${f(K)}. τ = K × 8WD/(πd³) = ${f(K)} × ${f(tauNominal)} = ${f(tau)} MPa, ${check}. ` +
    `Deflection δ = 8WD³n/(Gd⁴) = ${f(delta)} mm, stiffness k = ${f(k)} N/mm, energy stored ${f(energy)} J. ` +
    `With squared and ground ends: ${f(totalCoils)} coils in all, solid length ${f(solidLength)} mm, free length ${f(freeLength)} mm, pitch ${f(pitch)} mm.` +
    (indexNote ? ` ${indexNote}` : '');
  return { input, C, ks, K, tauNominal, tauDirect, tau, delta, k, energy, totalCoils, solidLength, freeLength, pitch, slenderness, safety, safe, maxLoad, indexNote, answer };
}
