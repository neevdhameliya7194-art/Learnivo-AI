/**
 * Dynamic branch prediction for one conditional branch: static always-taken and never-taken,
 * a 1-bit predictor (repeat the last outcome) and a 2-bit saturating counter
 * (00 strongly not taken, 01 weakly not taken, 10 weakly taken, 11 strongly taken; taken counts
 * up, not taken counts down, predict taken in 10 and 11). Deterministic, no AI.
 */
import { sig4 } from './thermo';

export const BPRED_LIMITS = { maxOutcomes: 64, maxRepeat: 20, maxPenalty: 20 } as const;

export type BpKind = '2bit' | '1bit' | 'taken' | 'nottaken';

export const BP_NAMES: Record<BpKind, string> = {
  '2bit': '2-bit counter',
  '1bit': '1-bit predictor',
  taken: 'Always taken',
  nottaken: 'Never taken',
};

export interface BpInput {
  kind: BpKind;
  /** 2-bit: counter 0–3; 1-bit: 0 (not taken) or 1 (taken); static: 0. */
  start: number;
  /** true = taken. */
  outcomes: boolean[];
  penalty: number;
}

export interface BpRow {
  step: number;
  actual: boolean;
  before: string;
  predicted: boolean;
  correct: boolean;
  after: string;
  /** The predictor state index after this branch (for drawing). */
  stateAfter: number;
  stateBefore: number;
  note: string;
}

export interface BpSummary {
  kind: BpKind;
  name: string;
  hits: number;
  misses: number;
  accuracy: number;
}

export interface BpResult {
  input: BpInput;
  rows: BpRow[];
  hits: number;
  misses: number;
  /** Percentage of branches predicted correctly. */
  accuracy: number;
  stalls: number;
  compare: BpSummary[];
  answer: string;
}

const TWO_BIT = ['00', '01', '10', '11'] as const;
const TWO_BIT_NAME = ['strongly not taken', 'weakly not taken', 'weakly taken', 'strongly taken'] as const;

/** The label of a predictor state, such as "01" or "T". */
export function bpStateLabel(kind: BpKind, state: number): string {
  if (kind === '2bit') return TWO_BIT[state]!;
  if (kind === '1bit') return state ? 'T' : 'N';
  return kind === 'taken' ? 'T' : 'N';
}

/** Parse outcomes such as "TTTN TTTN" or "TTTN*3" (1 and 0 also work). */
export function parseBpOutcomes(text: string): { values?: boolean[]; error?: string } {
  const groups = text
    .trim()
    .toUpperCase()
    .replace(/\s*[*×X]\s*(\d)/g, '*$1')
    .split(/[\s,]+/)
    .filter(Boolean);
  if (!groups.length) return { error: 'Type the branch outcomes, T for taken and N for not taken, such as TTTN TTTN.' };
  const out: boolean[] = [];
  for (const g of groups) {
    const m = /^([TN10]+)(?:\*(\d+))?$/.exec(g);
    if (!m) return { error: `"${g}" is not a list of outcomes. Use T and N, with *3 after a group to repeat it.` };
    const times = m[2] === undefined ? 1 : Number(m[2]);
    if (times < 1 || times > BPRED_LIMITS.maxRepeat) return { error: `Repeat a group 1 to ${BPRED_LIMITS.maxRepeat} times.` };
    const bits = [...m[1]!].map((ch) => ch === 'T' || ch === '1');
    for (let i = 0; i < times; i++) out.push(...bits);
    if (out.length > BPRED_LIMITS.maxOutcomes) break;
  }
  if (out.length > BPRED_LIMITS.maxOutcomes) return { error: `Use at most ${BPRED_LIMITS.maxOutcomes} outcomes.` };
  return { values: out };
}

export function parseBranchPred(kind: BpKind, start: number, outcomesText: string, penaltyText: string): { values?: BpInput; error?: string } {
  const o = parseBpOutcomes(outcomesText);
  if (!o.values) return { error: o.error };
  const penalty = Number(penaltyText.trim());
  if (!penaltyText.trim() || !Number.isInteger(penalty) || penalty < 0 || penalty > BPRED_LIMITS.maxPenalty)
    return { error: `The misprediction penalty is 0 to ${BPRED_LIMITS.maxPenalty} cycles (a whole number).` };
  const max = kind === '2bit' ? 3 : kind === '1bit' ? 1 : 0;
  const s = Math.min(max, Math.max(0, Math.round(start)));
  return { values: { kind, start: s, outcomes: o.values, penalty } };
}

function run(kind: BpKind, start: number, outcomes: boolean[]): BpRow[] {
  let state = start;
  return outcomes.map((actual, i) => {
    const before = state;
    const predicted = kind === '2bit' ? state >= 2 : kind === '1bit' ? state === 1 : kind === 'taken';
    const correct = predicted === actual;
    if (kind === '2bit') state = actual ? Math.min(3, state + 1) : Math.max(0, state - 1);
    else if (kind === '1bit') state = actual ? 1 : 0;
    const word = (b: boolean) => (b ? 'taken' : 'not taken');
    let note = `Predict ${word(predicted)}, actually ${word(actual)}: ${correct ? 'correct' : 'mispredicted'}.`;
    if (kind === '2bit')
      note += before === state ? ` The counter stays at ${TWO_BIT[state]} (${TWO_BIT_NAME[state]}).` : ` The counter goes ${TWO_BIT[before]} → ${TWO_BIT[state]} (${TWO_BIT_NAME[state]}).`;
    else if (kind === '1bit') note += before === state ? ` The bit stays ${bpStateLabel(kind, state)}.` : ` The bit flips to ${bpStateLabel(kind, state)}.`;
    return { step: i + 1, actual, before: bpStateLabel(kind, before), predicted, correct, after: bpStateLabel(kind, state), stateBefore: before, stateAfter: state, note };
  });
}

const summary = (kind: BpKind, rows: BpRow[]): BpSummary => {
  const hits = rows.filter((x) => x.correct).length;
  return { kind, name: BP_NAMES[kind], hits, misses: rows.length - hits, accuracy: rows.length ? (100 * hits) / rows.length : 0 };
};

export function solveBranchPred(input: BpInput): BpResult {
  const rows = run(input.kind, input.start, input.outcomes);
  const own = summary(input.kind, rows);
  // Compare every predictor from the same first guess (the 2-bit counter starts strong).
  const taken = input.kind === '2bit' ? input.start >= 2 : input.kind === '1bit' ? input.start === 1 : input.kind === 'taken';
  const starts: Record<BpKind, number> = { '2bit': taken ? 3 : 0, '1bit': taken ? 1 : 0, taken: 0, nottaken: 0 };
  const compare = (['2bit', '1bit', 'taken', 'nottaken'] as BpKind[]).map((k) => (k === input.kind ? own : summary(k, run(k, starts[k], input.outcomes))));
  const stalls = own.misses * input.penalty;
  const n = rows.length;
  const answer = `${own.name}: ${own.hits} of ${n} predicted correctly (${sig4(own.accuracy)} %), ${own.misses} misprediction${own.misses === 1 ? '' : 's'} costing ${stalls} stall cycle${stalls === 1 ? '' : 's'}.`;
  return { input, rows, hits: own.hits, misses: own.misses, accuracy: own.accuracy, stalls, compare, answer };
}
