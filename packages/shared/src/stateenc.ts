/**
 * State encoding (state assignment) for a synchronous machine with one input X and D flip-flops:
 * the same state table coded three ways.
 *   Binary:  state i (in the order typed) gets code i in k = ⌈log₂ n⌉ bits.
 *   Gray:    state i gets i XOR (i >> 1), so neighbours in the list differ in one bit.
 *   One-hot: n flip-flops, exactly one is 1; D for state S is the OR of "previous state AND the
 *            input that leads to S", read straight from the table (the usual simplified one-hot form).
 * For binary and Gray each next-state bit Dj is a function of the state bits and X; codes no
 * state uses are don't-cares, and the minimal sum of products comes from the Quine–McCluskey
 * solver (fewest products, then fewest literals). Cost = flip-flops and literals of the
 * next-state logic; output logic is not counted. Deterministic, no AI.
 */
import { solveQm } from './qm';

export const STATE_ENC_LIMITS = { minStates: 2, maxStates: 8, maxName: 3 } as const;

export type StateEncName = 'binary' | 'gray' | 'onehot';

export interface StateEncInput {
  states: string[];
  /** next[i] = [next state on X = 0, next state on X = 1], as indexes. */
  next: [number, number][];
}

export interface StateEncEquation {
  lhs: string;
  rhs: string;
  literals: number;
  /** Binary and Gray only: cells (state code·2 + X) where the bit is 1, and don't-cares. */
  ones: number[];
  dontCares: number[];
  note: string;
}

export interface StateEncCoding {
  name: StateEncName;
  label: string;
  codes: string[];
  flipFlops: number;
  literals: number;
  equations: StateEncEquation[];
}

export interface StateEncResult {
  input: StateEncInput;
  bits: number;
  codings: StateEncCoding[];
  best: StateEncName[];
  answer: string;
}

const LABEL: Record<StateEncName, string> = { binary: 'Binary', gray: 'Gray', onehot: 'One-hot' };

export function parseStateEnc(text: string): { values?: StateEncInput; error?: string } {
  const L = STATE_ENC_LIMITS;
  const lines = text
    .split(/[;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (!lines.length) return { error: 'Type one state per part, such as A: A B; B: C B — the next state for X = 0, then for X = 1.' };
  const rows: { name: string; to: [string, string] }[] = [];
  for (const line of lines) {
    const m = /^([A-Za-z0-9]+)\s*:\s*([A-Za-z0-9]+)[\s,]+([A-Za-z0-9]+)$/.exec(line);
    if (!m) return { error: `"${line.slice(0, 24)}" should look like A: B C (state, then its next state for X = 0 and for X = 1).` };
    const [, name, n0, n1] = m;
    for (const nm of [name!, n0!, n1!]) if (nm.length > L.maxName) return { error: `"${nm}" is too long; use state names of up to ${L.maxName} letters or digits.` };
    if (rows.some((r) => r.name === name)) return { error: `State ${name} is listed twice.` };
    rows.push({ name: name!, to: [n0!, n1!] });
  }
  if (rows.length < L.minStates || rows.length > L.maxStates) return { error: `Give from ${L.minStates} to ${L.maxStates} states (you gave ${rows.length}).` };
  const states = rows.map((r) => r.name);
  const next: [number, number][] = [];
  for (const r of rows) {
    const idx = r.to.map((t) => states.indexOf(t));
    const bad = r.to.find((t, i) => idx[i]! < 0);
    if (bad !== undefined) return { error: `State ${r.name} goes to ${bad}, which is not in the list.` };
    next.push([idx[0]!, idx[1]!]);
  }
  return { values: { states, next } };
}

function bitsOf(v: number, k: number): string {
  return v.toString(2).padStart(k, '0');
}

function term(bits: string, vars: string[]): string {
  const s = [...bits].map((b, i) => (b === '-' ? '' : vars[i]! + (b === '0' ? '′' : ''))).join('');
  return s || '1';
}

function codedEquations(input: StateEncInput, codes: number[], k: number, name: 'binary' | 'gray'): StateEncEquation[] {
  const vars = [...Array.from({ length: k }, (_, j) => `Q${k - 1 - j}`), 'X'];
  const used = new Set(codes);
  const eqs: StateEncEquation[] = [];
  for (let j = k - 1; j >= 0; j--) {
    const ones: number[] = [];
    const dontCares: number[] = [];
    for (let c = 0; c < 2 ** k; c++)
      for (let x = 0; x < 2; x++) {
        const cell = c * 2 + x;
        if (!used.has(c)) {
          dontCares.push(cell);
          continue;
        }
        const s = codes.indexOf(c);
        const to = codes[input.next[s]![x]!]!;
        if ((to >> j) & 1) ones.push(cell);
      }
    let rhs: string;
    let literals: number;
    if (!ones.length) {
      rhs = '0';
      literals = 0;
    } else {
      const q = solveQm({ n: k + 1, minterms: ones, dontCares });
      const chosen = q.chosen.map((nm) => q.primes.find((p) => p.name === nm)!);
      rhs = chosen.length === 1 && !chosen[0]!.bits.replace(/-/g, '') ? '1' : chosen.map((p) => term(p.bits, vars)).join(' + ');
      literals = chosen.reduce((t, p) => t + p.literals, 0);
    }
    const lhs = `D${j}`;
    const list = (xs: number[]) => (xs.length ? xs.join(', ') : 'none');
    const note = `${LABEL[name]}, ${lhs} (next value of Q${j}) as a function of ${vars.join(', ')}: 1 in cells ${list(ones)}${dontCares.length ? `; unused codes give don't-cares ${list(dontCares)}` : ''}. Minimal: ${lhs} = ${rhs} (${literals} literal${literals === 1 ? '' : 's'}).`;
    eqs.push({ lhs, rhs, literals, ones, dontCares, note });
  }
  return eqs;
}

export function solveStateEnc(input: StateEncInput): StateEncResult {
  const { states, next } = input;
  const n = states.length;
  const k = Math.max(1, Math.ceil(Math.log2(n)));
  const binCodes = states.map((_, i) => i);
  const grayCodes = states.map((_, i) => i ^ (i >> 1));
  const codings: StateEncCoding[] = [];
  for (const [name, codes] of [
    ['binary', binCodes],
    ['gray', grayCodes],
  ] as const) {
    const equations = codedEquations(input, codes, k, name);
    codings.push({ name, label: LABEL[name], codes: codes.map((c) => bitsOf(c, k)), flipFlops: k, literals: equations.reduce((t, e) => t + e.literals, 0), equations });
  }
  // One-hot: D_S = Σ over transitions into S of (previous state · input literal).
  const hot: StateEncEquation[] = states.map((s, i) => {
    const parts: { text: string; lit: number }[] = [];
    states.forEach((p, j) => {
      const [a, b] = next[j]!;
      if (a === i && b === i) parts.push({ text: p, lit: 1 });
      else if (a === i) parts.push({ text: `${p}·X′`, lit: 2 });
      else if (b === i) parts.push({ text: `${p}·X`, lit: 2 });
    });
    const rhs = parts.length ? parts.map((x) => x.text).join(' + ') : '0';
    const literals = parts.reduce((t, x) => t + x.lit, 0);
    const note = `One-hot, D_${s} (flip-flop of state ${s}): ${parts.length ? `it becomes 1 after ${parts.map((x) => x.text).join(', ')}` : `no transition enters ${s}, so it is only ever set by reset`}. D_${s} = ${rhs} (${literals} literal${literals === 1 ? '' : 's'}).`;
    return { lhs: `D_${s}`, rhs, literals, ones: [], dontCares: [], note };
  });
  codings.push({ name: 'onehot', label: LABEL.onehot, codes: states.map((_, i) => bitsOf(2 ** (n - 1 - i), n)), flipFlops: n, literals: hot.reduce((t, e) => t + e.literals, 0), equations: hot });

  const least = Math.min(...codings.map((c) => c.literals));
  const best = codings.filter((c) => c.literals === least).map((c) => c.name);
  const names = best.map((b) => LABEL[b]);
  const joined = names.length === 1 ? names[0]! : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
  const answer = `${codings.map((c) => `${c.label}: ${c.flipFlops} flip-flop${c.flipFlops === 1 ? '' : 's'}, ${c.literals} literal${c.literals === 1 ? '' : 's'}`).join('. ')}. Fewest literals: ${joined} (${least}).`;
  return { input, bits: k, codings, best, answer };
}
