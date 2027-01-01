/**
 * One LSTM cell with one input and one hidden value, run over a short sequence.
 *   f = σ(wx·x + wh·h + b)    forget gate       i = σ(…)  input gate       o = σ(…)  output gate
 *   g = tanh(…)               candidate
 *   c' = f·c + i·g            cell state        h' = o·tanh(c')
 * Start: c = h = 0. Of a value stored at step k, the product of all later forget gates is left.
 * Deterministic, no AI.
 */

export const LSTM_LIMITS = { steps: 12, input: 10, weight: 20 } as const;
export const LSTM_GATES = ['f', 'i', 'g', 'o'] as const;
export type LstmGate = (typeof LSTM_GATES)[number];
export const LSTM_NAMES: Record<LstmGate, string> = { f: 'forget gate', i: 'input gate', g: 'candidate', o: 'output gate' };

export interface LstmWeights {
  x: number;
  h: number;
  b: number;
}

export interface LstmInput {
  xs: number[];
  weights: Record<LstmGate, LstmWeights>;
}

export interface LstmStep {
  x: number;
  before: { c: number; h: number };
  /** The sum before the σ or tanh of each gate. */
  sums: Record<LstmGate, number>;
  gates: Record<LstmGate, number>;
  c: number;
  h: number;
  note: string;
}

export interface LstmResult {
  input: LstmInput;
  steps: LstmStep[];
  /** share[k]: how much of what step k stored is still in the cell at the end. */
  share: number[];
  answer: string;
}

export function showLstm(v: number): string {
  if (Math.abs(v) < 5e-7) return '0';
  const r = Number(v.toPrecision(4));
  return String(Math.abs(r) < 1e-4 ? r.toExponential(1) : r).replaceAll('-', '−');
}

const sigma = (v: number) => 1 / (1 + Math.exp(-v));

const numbers = (text: string) =>
  text
    .replace(/−/g, '-')
    .split(/[\s,;]+/)
    .filter(Boolean)
    .map((s) => (/^-?\d*\.?\d+$/.test(s) ? Number(s) : NaN));

export function parseLstm(xsText: string, weights: Record<LstmGate, string>): { values?: LstmInput; error?: string } {
  const xs = numbers(xsText);
  if (!xs.length) return { error: 'Type at least one input, such as 1 0 0 0.' };
  if (xs.length > LSTM_LIMITS.steps) return { error: `Use at most ${LSTM_LIMITS.steps} inputs.` };
  if (xs.some((v) => !(Math.abs(v) <= LSTM_LIMITS.input))) return { error: `Every input must be a number from −${LSTM_LIMITS.input} to ${LSTM_LIMITS.input}.` };
  const out = {} as Record<LstmGate, LstmWeights>;
  for (const k of LSTM_GATES) {
    const w = numbers(weights[k]);
    if (w.length !== 3 || w.some((v) => !(Math.abs(v) <= LSTM_LIMITS.weight))) return { error: `The ${LSTM_NAMES[k]} needs three numbers from −${LSTM_LIMITS.weight} to ${LSTM_LIMITS.weight}: for x, for h and the bias.` };
    out[k] = { x: w[0]!, h: w[1]!, b: w[2]! };
  }
  return { values: { xs, weights: out } };
}

export function solveLstm(input: LstmInput): LstmResult {
  const s = showLstm;
  const steps: LstmStep[] = [];
  let [c, h] = [0, 0];
  for (const [n, x] of input.xs.entries()) {
    const before = { c, h };
    const sum = (k: LstmGate) => input.weights[k].x * x + input.weights[k].h * before.h + input.weights[k].b;
    const sums = { f: sum('f'), i: sum('i'), g: sum('g'), o: sum('o') };
    const gates = { f: sigma(sums.f), i: sigma(sums.i), g: Math.tanh(sums.g), o: sigma(sums.o) };
    c = gates.f * before.c + gates.i * gates.g;
    h = gates.o * Math.tanh(c);
    steps.push({ x, before, sums, gates, c, h, note: `x${n + 1} = ${s(x)}. Forget gate ${s(gates.f)}, input gate ${s(gates.i)}, candidate ${s(gates.g)}: c = ${s(gates.f)} × ${s(before.c)} + ${s(gates.i)} × ${s(gates.g)} = ${s(c)}. Output gate ${s(gates.o)}: h = ${s(gates.o)} × tanh(${s(c)}) = ${s(h)}.` });
  }
  const share = steps.map((_, k) => steps.slice(k + 1).reduce((p, q) => p * q.gates.f, 1));
  const n = steps.length;
  const tail = n > 1 ? ` Of what step 1 stored, ${s(share[0]! * 100)}% is left in the cell.` : '';
  return { input, steps, share, answer: `After ${n} input${n === 1 ? '' : 's'} the cell holds c = ${s(c)} and gives out h = ${s(h)}.${tail}` };
}
