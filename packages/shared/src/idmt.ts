/**
 * Overcurrent relays with inverse time curves (IDMT, IEC 60255) and their time grading.
 *   pickup Is = CT primary current × plug setting;   PSM = If / Is
 *   t = TMS · k / (PSM^α − 1)
 * R1 sits next to the fault, R2 is the backup nearer to the source. R2 gets the smallest TMS (steps of 0.01)
 * for which t2 ≥ t1 + margin at the largest fault current. Deterministic, no AI.
 */

export type IdmtCurveId = 'si' | 'vi' | 'ei';

export const IDMT_CURVES: { id: IdmtCurveId; name: string; k: number; alpha: number }[] = [
  { id: 'si', name: 'Standard inverse', k: 0.14, alpha: 0.02 },
  { id: 'vi', name: 'Very inverse', k: 13.5, alpha: 1 },
  { id: 'ei', name: 'Extremely inverse', k: 80, alpha: 2 },
];

export interface IdmtInput {
  curve: IdmtCurveId;
  /** Largest fault current at R1, A. */
  fault: number;
  ct1: number;
  /** Plug settings in % of the CT current. */
  ps1: number;
  tms1: number;
  ct2: number;
  ps2: number;
  /** Grading margin, s. */
  margin: number;
}

export interface IdmtResult {
  input: IdmtInput;
  pickup1: number;
  pickup2: number;
  psm1: number;
  psm2: number;
  t1: number;
  /** Exact TMS that gives t1 + margin. */
  tmsExact: number;
  tms2: number;
  t2: number;
  /** False when a TMS above 1 would be needed. */
  possible: boolean;
  working: string[];
  answer: string;
}

export function idmtTime(curve: IdmtCurveId, tms: number, psm: number): number {
  const c = IDMT_CURVES.find((x) => x.id === curve)!;
  return psm > 1 ? (tms * c.k) / (psm ** c.alpha - 1) : Infinity;
}

export function showIdmt(v: number): string {
  return String(Number(v.toPrecision(4)));
}

export function parseIdmt(curve: IdmtCurveId, t: { fault: string; ct1: string; ps1: string; tms1: string; ct2: string; ps2: string; margin: string }): { values?: IdmtInput; error?: string } {
  const num = (s: string) => (/^\d*\.?\d+$/.test(s.trim()) ? Number(s) : NaN);
  const [fault, ct1, ps1, tms1, ct2, ps2, margin] = [t.fault, t.ct1, t.ps1, t.tms1, t.ct2, t.ps2, t.margin].map(num) as [number, number, number, number, number, number, number];
  if (!(fault >= 1 && fault <= 100000)) return { error: 'The fault current must be from 1 to 100000 A.' };
  for (const [name, ct, ps] of [['R1', ct1, ps1], ['R2', ct2, ps2]] as const) {
    if (!(ct >= 1 && ct <= 10000)) return { error: `${name}: the CT primary current must be from 1 to 10000 A.` };
    if (!(ps >= 10 && ps <= 250)) return { error: `${name}: the plug setting must be from 10 to 250 %.` };
  }
  if (!(tms1 >= 0.01 && tms1 <= 1)) return { error: 'The TMS of R1 must be from 0.01 to 1.' };
  if (!(margin >= 0.1 && margin <= 1)) return { error: 'The grading margin must be from 0.1 to 1 s.' };
  const [p1, p2] = [(ct1 * ps1) / 100, (ct2 * ps2) / 100];
  if (p2 < p1) return { error: `R2 would start at ${showIdmt(p2)} A, before R1 at ${showIdmt(p1)} A. The backup must not start first.` };
  if (fault <= p2 * 1.05) return { error: `The fault current must be more than 1.05 times the pickup of R2 (${showIdmt(p2)} A), or R2 never sees it.` };
  return { values: { curve, fault, ct1, ps1, tms1, ct2, ps2, margin } };
}

export function solveIdmt(input: IdmtInput): IdmtResult {
  const { curve, fault, tms1, margin } = input;
  const c = IDMT_CURVES.find((x) => x.id === curve)!;
  const pickup1 = (input.ct1 * input.ps1) / 100;
  const pickup2 = (input.ct2 * input.ps2) / 100;
  const psm1 = fault / pickup1;
  const psm2 = fault / pickup2;
  const t1 = idmtTime(curve, tms1, psm1);
  const base2 = idmtTime(curve, 1, psm2);
  const tmsExact = (t1 + margin) / base2;
  const tms2 = Math.max(0.01, Math.ceil(tmsExact * 100 - 1e-9) / 100);
  const t2 = idmtTime(curve, tms2, psm2);
  const possible = tms2 <= 1;
  const f = (tms: string, psm: number) => `${tms} × ${c.k} ÷ (${showIdmt(psm)}^${c.alpha} − 1)`;
  const working = [
    `R1 starts at ${input.ct1} × ${input.ps1}% = ${showIdmt(pickup1)} A. PSM = ${showIdmt(fault)} ÷ ${showIdmt(pickup1)} = ${showIdmt(psm1)}.`,
    `t1 = ${f(String(tms1), psm1)} = ${showIdmt(t1)} s.`,
    `R2 may trip at the earliest after ${showIdmt(t1)} + ${margin} = ${showIdmt(t1 + margin)} s.`,
    `R2 starts at ${input.ct2} × ${input.ps2}% = ${showIdmt(pickup2)} A. PSM = ${showIdmt(psm2)}. With TMS = 1 it needs ${f('1', psm2)} = ${showIdmt(base2)} s.`,
    `TMS2 = ${showIdmt(t1 + margin)} ÷ ${showIdmt(base2)} = ${showIdmt(tmsExact)}, rounded up to ${tms2}.`,
  ];
  const answer = possible
    ? `R1 trips after ${showIdmt(t1)} s. Set R2 to TMS ${tms2}: it waits ${showIdmt(t2)} s, which is ${showIdmt(t2 - t1)} s longer.`
    : `R1 trips after ${showIdmt(t1)} s. R2 would need TMS ${tms2}, but the dial ends at 1: a higher plug setting for R2, a gentler curve or a smaller TMS for R1 can help.`;
  return { input, pickup1, pickup2, psm1, psm2, t1, tmsExact, tms2, t2, possible, working, answer };
}
