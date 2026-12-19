/**
 * Rolling-contact bearing life (the basic rating life of ISO 281).
 *   equivalent dynamic load P = X·Fr + Y·Fa (X and Y from the bearing catalogue for the ratio Fa/Fr)
 *   basic rating life L10 = (C / P)^p million revolutions, p = 3 for ball bearings and 10/3 for roller bearings
 *   life at a higher reliability: La = a1 · L10 (a1 from ISO 281: 90% 1, 95% 0.64, 96% 0.55, 97% 0.47, 98% 0.37, 99% 0.25)
 *   life in hours = La · 10⁶ / (60 · N)
 *   dynamic load rating needed for a required life Lh: C = P · (Lh · 60 · N / (10⁶ · a1))^(1/p)
 *   largest load for that life: P = C / (Lh · 60 · N / (10⁶ · a1))^(1/p).
 * Loads in kN, speed in rpm, life in hours. Deterministic, no AI.
 */

export const BEARING_LIMITS = { maxLoad: 100_000, maxFactor: 10, maxSpeed: 1_000_000, maxHours: 10_000_000 } as const;

/** ISO 281 life adjustment factor a1 for each reliability (%). */
export const BEARING_A1: Readonly<Record<number, number>> = { 90: 1, 95: 0.64, 96: 0.55, 97: 0.47, 98: 0.37, 99: 0.25 };

export type BearingKind = 'ball' | 'roller';

export interface BearingInput {
  kind: BearingKind;
  /** Basic dynamic load rating, kN. */
  C: number;
  /** Radial load, kN. */
  Fr: number;
  /** Axial (thrust) load, kN. */
  Fa: number;
  /** Radial factor. */
  X: number;
  /** Thrust factor. */
  Y: number;
  /** Speed, rpm. */
  N: number;
  /** Reliability, %. */
  R: number;
  /** Required life, hours. */
  Lreq: number;
}

export interface BearingResult {
  input: BearingInput;
  /** Life exponent: 3 or 10/3. */
  p: number;
  /** X·Fr, kN. */
  radialPart: number;
  /** Y·Fa, kN. */
  axialPart: number;
  /** Equivalent dynamic load, kN. */
  P: number;
  /** C / P. */
  ratio: number;
  /** Basic rating life, million revolutions. */
  L10: number;
  /** Basic rating life, hours. */
  L10h: number;
  /** Reliability factor. */
  a1: number;
  /** Adjusted life, million revolutions. */
  La: number;
  /** Adjusted life, hours. */
  Lh: number;
  /** Required life in million revolutions. */
  reqRevs: number;
  /** Dynamic load rating needed for the required life, kN. */
  Creq: number;
  /** Largest equivalent load for the required life with this bearing, kN. */
  Pmax: number;
  /** Lh ≥ required life. */
  ok: boolean;
  /** Factor the life falls by when the load doubles. */
  doubling: number;
  answer: string;
}

export function fmtBearing(v: number): string {
  if (v === 0) return '0';
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

/** Life in million revolutions for a load ratio C/P. */
export function bearingL10(C: number, P: number, kind: BearingKind): number {
  return (C / P) ** (kind === 'ball' ? 3 : 10 / 3);
}

export function parseBearing(
  kind: string,
  CText: string,
  FrText: string,
  FaText: string,
  XText: string,
  YText: string,
  NText: string,
  RText: string,
  LText: string,
): { values?: BearingInput; error?: string } {
  const L = BEARING_LIMITS;
  const num = (t: string): number | null => {
    const v = t.trim();
    return /^(\d+(\.\d*)?|\.\d+)$/.test(v) ? Number(v) : null;
  };
  if (kind !== 'ball' && kind !== 'roller') return { error: 'Choose a ball bearing or a roller bearing.' };
  const C = num(CText);
  if (C === null || C <= 0 || C > L.maxLoad) return { error: `The dynamic load rating C is a number of kN, more than 0 and at most ${L.maxLoad}.` };
  const Fr = num(FrText);
  if (Fr === null || Fr > L.maxLoad) return { error: `The radial load Fr is a number of kN, from 0 to ${L.maxLoad}.` };
  const Fa = num(FaText);
  if (Fa === null || Fa > L.maxLoad) return { error: `The axial load Fa is a number of kN, from 0 to ${L.maxLoad}.` };
  const X = num(XText);
  if (X === null || X > L.maxFactor) return { error: `The radial factor X is a number from 0 to ${L.maxFactor}.` };
  const Y = num(YText);
  if (Y === null || Y > L.maxFactor) return { error: `The thrust factor Y is a number from 0 to ${L.maxFactor}.` };
  if (X * Fr + Y * Fa <= 0) return { error: 'The equivalent load X·Fr + Y·Fa must be more than 0: give a load and a factor that is not 0.' };
  const N = num(NText);
  if (N === null || N <= 0 || N > L.maxSpeed) return { error: `The speed N is a number of rpm, more than 0 and at most ${L.maxSpeed}.` };
  const R = num(RText);
  if (R === null || !(R in BEARING_A1)) return { error: 'The reliability is one of 90, 95, 96, 97, 98 or 99 per cent.' };
  const Lreq = num(LText);
  if (Lreq === null || Lreq <= 0 || Lreq > L.maxHours) return { error: `The required life is a number of hours, more than 0 and at most ${L.maxHours}.` };
  return { values: { kind, C, Fr, Fa, X, Y, N, R, Lreq } };
}

export function solveBearing(input: BearingInput): BearingResult {
  const { kind, C, Fr, Fa, X, Y, N, R, Lreq } = input;
  const f = fmtBearing;
  const p = kind === 'ball' ? 3 : 10 / 3;
  const radialPart = X * Fr;
  const axialPart = Y * Fa;
  const P = radialPart + axialPart;
  const ratio = C / P;
  const L10 = ratio ** p;
  const hoursPerMillion = 1e6 / (60 * N);
  const L10h = L10 * hoursPerMillion;
  const a1 = BEARING_A1[R]!;
  const La = a1 * L10;
  const Lh = La * hoursPerMillion;
  const reqRevs = Lreq / hoursPerMillion;
  const Creq = P * (reqRevs / a1) ** (1 / p);
  const Pmax = C / (reqRevs / a1) ** (1 / p);
  const ok = Lh >= Lreq;
  const doubling = 2 ** p;
  const pText = kind === 'ball' ? '3' : '(10/3)';
  const loadText = Fa > 0 ? `P = X·Fr + Y·Fa = ${f(X)} × ${f(Fr)} + ${f(Y)} × ${f(Fa)} = ${f(P)} kN` : `P = X·Fr = ${f(X)} × ${f(Fr)} = ${f(P)} kN`;
  const relText = R === 90 ? `${f(Lh)} hours at ${f(N)} rpm` : `${f(L10h)} hours at ${f(N)} rpm; at ${R}% reliability a1 = ${f(a1)}, so ${f(La)} million revolutions or ${f(Lh)} hours`;
  const verdict = ok
    ? `This meets the required ${f(Lreq)} hours (it needs C of at least ${f(Creq)} kN).`
    : `This falls short of the required ${f(Lreq)} hours: choose a bearing with C of at least ${f(Creq)} kN, or keep the load below ${f(Pmax)} kN.`;
  const answer = `${loadText}. L10 = (C/P)^${pText} = (${f(C)}/${f(P)})^${pText} = ${f(L10)} million revolutions, or ${relText}. ${verdict}`;
  return { input, p, radialPart, axialPart, P, ratio, L10, L10h, a1, La, Lh, reqRevs, Creq, Pmax, ok, doubling, answer };
}
