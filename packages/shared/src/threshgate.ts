/**
 * Threshold gate (linear threshold element): the output is 1 when Σ wᵢxᵢ ≥ T.
 * Forward: weights and T → truth table. Backward: a truth table → the smallest whole-number
 * weights that make it, or a proof that one gate cannot: two ON rows and two OFF rows whose
 * inputs add up to the same totals. Deterministic, no AI.
 */

export const THRESH_LIMITS = { minVars: 2, maxVars: 4, maxWeight: 9, maxT: 36, searchWeight: 3 } as const;
export const THRESH_NAMES = ['A', 'B', 'C', 'D'] as const;

export type ThreshMode = 'gate' | 'find';

export interface ThreshInput {
  mode: ThreshMode;
  n: number;
  /** For "gate". */
  weights: number[];
  t: number;
  /** For "find": the rows with output 1. */
  on: number[];
}

export interface ThreshRow {
  row: number;
  bits: number[];
  sum: number;
  out: 0 | 1;
}

/** Why one gate cannot do it: rows on[0] + on[1] and off[0] + off[1] have the same input totals. */
export interface ThreshProof {
  on: [number, number];
  off: [number, number];
}

export interface ThreshResult {
  input: ThreshInput;
  /** null when no single gate can make the function. */
  gate: { weights: number[]; t: number } | null;
  rows: ThreshRow[];
  on: number[];
  proof: ThreshProof | null;
  /** Largest OFF sum and smallest ON sum, when both exist. */
  offMax: number | null;
  onMin: number | null;
  rule: string;
  answer: string;
}

export const THRESH_EXAMPLES: { label: string; mode: ThreshMode; n: string; weights: string; t: string; on: string }[] = [
  { label: 'Majority of three', mode: 'gate', n: '3', weights: '1 1 1', t: '2', on: '3 5 6 7' },
  { label: 'One strong input', mode: 'gate', n: '3', weights: '2 1 1', t: '2', on: '3 4 5 6 7' },
  { label: 'Negative weight', mode: 'gate', n: '3', weights: '2 -1 1', t: '2', on: '4 5 7' },
  { label: 'Find: AB + AC + AD + BCD', mode: 'find', n: '4', weights: '2 1 1 1', t: '3', on: '7 9 10 11 12 13 14 15' },
  { label: 'Find: XOR', mode: 'find', n: '2', weights: '1 1', t: '1', on: '1 2' },
];

const show = (v: number) => String(v).replace('-', '−');
const bitsOf = (row: number, n: number) => Array.from({ length: n }, (_, i) => (row >> (n - 1 - i)) & 1);

export function parseThreshGate(mode: ThreshMode, nText: string, weightsText: string, tText: string, onText: string): { values?: ThreshInput; error?: string } {
  const L = THRESH_LIMITS;
  const split = (s: string) => s.replace(/−/g, '-').split(/[\s,]+/).filter(Boolean);
  const whole = (s: string) => (/^[-+]?\d+$/.test(s) ? Number(s) : NaN);
  if (mode === 'gate') {
    const w = split(weightsText).map(whole);
    if (w.length < L.minVars || w.length > L.maxVars) return { error: `Give ${L.minVars} to ${L.maxVars} weights, one for each input.` };
    if (w.some((v) => !(Math.abs(v) <= L.maxWeight))) return { error: `Weights are whole numbers from −${L.maxWeight} to ${L.maxWeight}.` };
    const t = whole(tText.trim().replace('−', '-'));
    if (!(Math.abs(t) <= L.maxT)) return { error: `The threshold is a whole number from −${L.maxT} to ${L.maxT}.` };
    return { values: { mode, n: w.length, weights: w, t, on: [] } };
  }
  const n = whole(nText.trim());
  if (!(n >= L.minVars && n <= L.maxVars)) return { error: `Use ${L.minVars} to ${L.maxVars} inputs.` };
  const top = 2 ** n - 1;
  const on = split(onText).map(whole);
  if (on.some((v) => !(v >= 0 && v <= top))) return { error: `Row numbers go from 0 to ${top} with ${n} inputs.` };
  return { values: { mode, n, weights: [], t: 0, on: [...new Set(on)].sort((a, b) => a - b) } };
}

/** Whole-number weights with the smallest total size that separate the ON rows from the OFF rows. */
export function findThreshold(n: number, on: readonly number[]): { weights: number[]; t: number } | null {
  const S = THRESH_LIMITS.searchWeight;
  const isOn = new Set(on);
  const rows = Array.from({ length: 2 ** n }, (_, r) => r);
  if (!on.length) return { weights: Array.from({ length: n }, () => 0), t: 1 };
  if (on.length === rows.length) return { weights: Array.from({ length: n }, () => 0), t: 0 };
  let best: { weights: number[]; t: number; size: number } | null = null;
  const w = Array.from({ length: n }, () => 0);
  const walk = (i: number, size: number) => {
    if (best && size >= best.size) return;
    if (i === n) {
      let [lo, hi] = [Infinity, -Infinity];
      for (const r of rows) {
        const sum = w.reduce((s, v, j) => s + v * ((r >> (n - 1 - j)) & 1), 0);
        if (isOn.has(r)) lo = Math.min(lo, sum);
        else hi = Math.max(hi, sum);
      }
      if (lo > hi) best = { weights: w.slice(), t: lo, size };
      return;
    }
    for (let m = 0; m <= S; m++)
      for (const v of m ? [m, -m] : [0]) {
        w[i] = v;
        walk(i + 1, size + m);
      }
    w[i] = 0;
  };
  walk(0, 0);
  const found = best as { weights: number[]; t: number } | null;
  return found && { weights: found.weights, t: found.t };
}

/** Two ON rows and two OFF rows (a row may repeat) whose inputs add up to the same totals. */
export function thresholdProof(n: number, on: readonly number[]): ThreshProof | null {
  const isOn = new Set(on);
  const off = Array.from({ length: 2 ** n }, (_, r) => r).filter((r) => !isOn.has(r));
  const total = (a: number, b: number) => bitsOf(a, n).map((v, i) => v + bitsOf(b, n)[i]!).join('');
  const seen = new Map<string, [number, number]>();
  for (const a of off) for (const b of off) if (a <= b && !seen.has(total(a, b))) seen.set(total(a, b), [a, b]);
  for (const a of on)
    for (const b of on) {
      const hit = a <= b ? seen.get(total(a, b)) : undefined;
      if (hit) return { on: [a, b], off: hit };
    }
  return null;
}

/** The firing rule in words, such as 2A − B + C ≥ 2. */
export function threshRule(weights: readonly number[], t: number): string {
  let out = '';
  weights.forEach((w, i) => {
    if (!w) return;
    const size = `${Math.abs(w) === 1 ? '' : Math.abs(w)}${THRESH_NAMES[i]}`;
    out += out ? `${w < 0 ? ' − ' : ' + '}${size}` : `${w < 0 ? '−' : ''}${size}`;
  });
  return `${out || '0'} ≥ ${show(t)}`;
}

export function solveThreshGate(input: ThreshInput): ThreshResult {
  const { mode, n } = input;
  const gate = mode === 'gate' ? { weights: input.weights, t: input.t } : findThreshold(n, input.on);
  const rows: ThreshRow[] = Array.from({ length: 2 ** n }, (_, row) => {
    const bits = bitsOf(row, n);
    const sum = gate ? bits.reduce((s, b, i) => s + (b ? gate.weights[i]! : 0), 0) : 0;
    return { row, bits, sum, out: (gate ? sum >= gate.t : input.on.includes(row)) ? 1 : 0 };
  });
  const on = rows.filter((r) => r.out).map((r) => r.row);
  const proof = gate ? null : thresholdProof(n, on);
  const sums = (v: 0 | 1) => rows.filter((r) => r.out === v).map((r) => r.sum);
  const rule = gate ? threshRule(gate.weights, gate.t) : '';
  const where = !on.length ? 'never 1' : on.length === rows.length ? 'always 1' : `1 for row${on.length === 1 ? '' : 's'} ${on.join(', ')}`;
  const answer = !gate
    ? 'No single threshold gate can make this function, whatever the weights.'
    : mode === 'find'
      ? `One gate is enough: ${rule}, with weights ${gate.weights.map(show).join(', ')} and threshold ${show(gate.t)}.`
      : `The output is ${where}. The gate fires when ${rule}.`;
  return { input, gate, rows, on, proof, offMax: gate && sums(0).length ? Math.max(...sums(0)) : null, onMin: gate && on.length ? Math.min(...sums(1)) : null, rule, answer };
}
