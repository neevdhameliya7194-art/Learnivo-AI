/**
 * An ideal autotransformer: one winding with a tap. With high side VH, low side VL and load S,
 *   IH = S/VH, IL = S/VL, current in the shared part = IL − IH,
 *   power passed on by the magnetic field = S(1 − VL/VH), the rest goes straight through the wire,
 *   copper ÷ copper of a two-winding transformer = 1 − VL/VH.
 * Deterministic, no AI.
 */

export interface AutoXfmrInput {
  /** Supply and load voltage, V. */
  v1: number;
  v2: number;
  /** Load, kVA. */
  kva: number;
  /** Turns of the whole winding. */
  turns: number;
}

export interface AutoXfmrResult {
  input: AutoXfmrInput;
  stepUp: boolean;
  vh: number;
  vl: number;
  /** Currents in A: high-voltage side, low-voltage side, shared part of the winding. */
  ih: number;
  il: number;
  shared: number;
  /** Turns in the shared part and in the rest. */
  sharedTurns: number;
  seriesTurns: number;
  /** kVA through the magnetic field and straight through the wire. */
  induced: number;
  conducted: number;
  /** Copper as a share of a two-winding transformer, and the share saved. */
  copper: number;
  saved: number;
  answer: string;
}

export const AUTOXFMR_EXAMPLES: { label: string; v1: string; v2: string; kva: string; turns: string }[] = [
  { label: 'Close voltages', v1: '250', v2: '200', kva: '10', turns: '500' },
  { label: 'Step up', v1: '220', v2: '275', kva: '5.5', turns: '400' },
  { label: 'Far apart', v1: '11000', v2: '440', kva: '100', turns: '2500' },
];

/** Four significant figures, with a real minus sign. */
export function fmtAutoXfmr(v: number): string {
  if (Math.abs(v) < 1e-12) return '0';
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

export function parseAutoXfmr(t: { v1: string; v2: string; kva: string; turns: string }): { values?: AutoXfmrInput; error?: string } {
  const num = (s: string) => (/^(\d+\.?\d*|\.\d+)$/.test(s.trim()) ? Number(s) : NaN);
  const v: AutoXfmrInput = { v1: num(t.v1), v2: num(t.v2), kva: num(t.kva), turns: num(t.turns) };
  if (!(v.v1 >= 1 && v.v1 <= 1e6)) return { error: 'The supply voltage is a number from 1 to 1000000 V.' };
  if (!(v.v2 >= 1 && v.v2 <= 1e6)) return { error: 'The load voltage is a number from 1 to 1000000 V.' };
  if (v.v1 === v.v2) return { error: 'The two voltages are equal, so no transformer is needed.' };
  if (Math.max(v.v1, v.v2) / Math.min(v.v1, v.v2) > 100) return { error: 'Keep one voltage within 100 times the other.' };
  if (!(v.kva >= 0.01 && v.kva <= 1e6)) return { error: 'The load is a number from 0.01 to 1000000 kVA.' };
  if (!Number.isInteger(v.turns) || v.turns < 10 || v.turns > 100000) return { error: 'The winding has 10 to 100000 turns (a whole number).' };
  return { values: v };
}

export function solveAutoXfmr(input: AutoXfmrInput): AutoXfmrResult {
  const { v1, v2, kva, turns } = input;
  const f = fmtAutoXfmr;
  const vh = Math.max(v1, v2);
  const vl = Math.min(v1, v2);
  const ih = (kva * 1000) / vh;
  const il = (kva * 1000) / vl;
  const saved = vl / vh;
  const copper = 1 - saved;
  const sharedTurns = turns * saved;
  return {
    input,
    stepUp: v2 > v1,
    vh,
    vl,
    ih,
    il,
    shared: il - ih,
    sharedTurns,
    seriesTurns: turns - sharedTurns,
    induced: kva * copper,
    conducted: kva * saved,
    copper,
    saved,
    answer: `The autotransformer needs ${f(copper * 100)}% of the copper of a two-winding transformer: ${f(saved * 100)}% is saved. The shared part of the winding carries ${f(il - ih)} A, and the ${f(vl)} V side ${f(il)} A.`,
  };
}
