/**
 * Superposition theorem on a fixed two-mesh DC network:
 *   V1 in series with R1 feeds node A from the left, V2 in series with R2 feeds it from the right,
 *   R3 joins A to the ground (the negative terminals), and a current source Is pushes current into A.
 * Nodal equation:  V_A (1/R1 + 1/R2 + 1/R3) = V1/R1 + V2/R2 + Is.
 * Each source alone: voltage sources switched off become short circuits, current sources open circuits.
 *   I1 = (V1 − V_A)/R1 into A,  I2 = (V2 − V_A)/R2 into A,  I3 = V_A/R3 down through R3.
 * Currents and voltages add; power does not. Deterministic, no AI.
 */
import { sig4 } from './thermo';

export const SUPERPOSITION_LIMITS = { maxV: 10000, maxI: 1000, maxR: 1e6 } as const;

export type SuperSource = 'v1' | 'v2' | 'is';

export interface SuperInput {
  v1: number;
  r1: number;
  v2: number;
  r2: number;
  r3: number;
  is: number;
}

export interface SuperState {
  /** Which source acts alone, or 'all'. */
  key: SuperSource | 'all';
  label: string;
  va: number;
  i1: number;
  i2: number;
  i3: number;
  /** Power in R3 (W). */
  p3: number;
}

export interface SuperResult {
  input: SuperInput;
  /** One state per non-zero source, acting alone. */
  cases: SuperState[];
  total: SuperState;
  /** Sum of the power in R3 from each source alone (not the real power). */
  powerSum: number;
  steps: string[];
  answer: string;
}

const LABELS: Record<SuperSource, string> = { v1: 'V1 alone', v2: 'V2 alone', is: 'Is alone' };

function state(key: SuperSource | 'all', label: string, inp: SuperInput, v1: number, v2: number, is: number): SuperState {
  const g = 1 / inp.r1 + 1 / inp.r2 + 1 / inp.r3;
  const va = (v1 / inp.r1 + v2 / inp.r2 + is) / g;
  const i3 = va / inp.r3;
  return { key, label, va, i1: (v1 - va) / inp.r1, i2: (v2 - va) / inp.r2, i3, p3: i3 * i3 * inp.r3 };
}

export function parseSuperposition(v1T: string, r1T: string, v2T: string, r2T: string, r3T: string, isT: string): { values?: SuperInput; error?: string } {
  const n = (s: string) => (s.trim() === '' ? NaN : Number(s.trim().replace(/−/g, '-')));
  const L = SUPERPOSITION_LIMITS;
  const v1 = n(v1T);
  const v2 = n(v2T);
  const is = n(isT);
  const rs = [n(r1T), n(r2T), n(r3T)];
  if (!Number.isFinite(v1) || Math.abs(v1) > L.maxV) return { error: 'V1 must be a number of volts between −10,000 and 10,000.' };
  if (!Number.isFinite(v2) || Math.abs(v2) > L.maxV) return { error: 'V2 must be a number of volts between −10,000 and 10,000.' };
  if (!Number.isFinite(is) || Math.abs(is) > L.maxI) return { error: 'Is must be a number of amperes between −1,000 and 1,000 (0 for no current source).' };
  for (let i = 0; i < 3; i++) {
    const r = rs[i]!;
    if (!Number.isFinite(r) || r <= 0 || r > L.maxR) return { error: `R${i + 1} must be more than 0 and at most 1,000,000 Ω.` };
  }
  if (v1 === 0 && v2 === 0 && is === 0) return { error: 'Switch on at least one source: every source is 0, so nothing flows.' };
  return { values: { v1, r1: rs[0]!, v2, r2: rs[1]!, r3: rs[2]!, is } };
}

export function solveSuperposition(input: SuperInput): SuperResult {
  const s = sig4;
  const { v1, r1, v2, r2, r3, is } = input;
  const cases: SuperState[] = [];
  if (v1 !== 0) cases.push(state('v1', LABELS.v1, input, v1, 0, 0));
  if (v2 !== 0) cases.push(state('v2', LABELS.v2, input, 0, v2, 0));
  if (is !== 0) cases.push(state('is', LABELS.is, input, 0, 0, is));
  const total = state('all', 'All sources', input, v1, v2, is);
  const powerSum = cases.reduce((a, c) => a + c.p3, 0);
  const off: Record<SuperSource, string> = {
    v1: [v2 !== 0 ? 'V2 shorted' : '', is !== 0 ? 'Is opened' : ''].filter(Boolean).join(', '),
    v2: [v1 !== 0 ? 'V1 shorted' : '', is !== 0 ? 'Is opened' : ''].filter(Boolean).join(', '),
    is: [v1 !== 0 ? 'V1 shorted' : '', v2 !== 0 ? 'V2 shorted' : ''].filter(Boolean).join(', '),
  };
  const amps = (x: number) => `${s(x)} A`;
  /** Joins signed terms as "a + b − c". */
  const signed = (terms: { v: number; text: (abs: number) => string }[]) =>
    terms.map((t, i) => (i === 0 ? t.text(t.v) : t.v < 0 ? ` − ${t.text(-t.v)}` : ` + ${t.text(t.v)}`)).join('');
  const steps = [
    `Nodal equation at A: V_A (1/R1 + 1/R2 + 1/R3) = V1/R1 + V2/R2 + Is, with 1/${s(r1)} + 1/${s(r2)} + 1/${s(r3)} = ${s(1 / r1 + 1 / r2 + 1 / r3)} S.`,
    ...cases.map((c) => {
      const k = c.key as SuperSource;
      return `${c.label}${off[k] ? ` (${off[k]})` : ''}: V_A = ${s(c.va)} V, I1 = ${amps(c.i1)}, I2 = ${amps(c.i2)}, I3 = ${amps(c.i3)}.`;
    }),
    `Add the parts: I3 = ${signed(cases.map((c) => ({ v: c.i3, text: amps })))} = ${amps(total.i3)}, and V_A = ${s(total.va)} V.`,
    `Power in R3 = I3² R3 = ${s(total.i3)}² × ${s(r3)} = ${s(total.p3)} W.${cases.length > 1 ? ` Adding the powers of each source alone would give ${s(powerSum)} W, which is wrong: power is not linear.` : ''}`,
  ];
  const parts = signed(cases.map((c) => ({ v: c.i3, text: (x: number) => `${amps(x)} from ${c.key === 'is' ? 'Is' : c.key.toUpperCase()}` })));
  const answer = `I3 = ${amps(total.i3)} down through R3 (V_A = ${s(total.va)} V): ${parts}. Power in R3 ${s(total.p3)} W.`;
  return { input, cases, total, powerSum, steps, answer };
}
