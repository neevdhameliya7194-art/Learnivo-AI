/**
 * Synchronous counter design: from a count sequence, the state table, the flip-flop inputs from
 * the excitation table, the simplified input equations (by the K-map minimiser in digital.ts)
 * and where the unused states go. Deterministic, no AI. D, T and JK flip-flops.
 */
import { minimise, type BoolFunction } from './digital';

export const COUNTER_LIMITS = { maxBits: 4, maxStates: 16 } as const;

export type FlipFlop = 'D' | 'T' | 'JK';
export const FF_INFO: Record<FlipFlop, { name: string; rule: string }> = {
  D: { name: 'D flip-flop', rule: 'D = the next state.' },
  T: { name: 'T flip-flop', rule: 'T = 1 when the bit must change, 0 when it stays.' },
  JK: { name: 'JK flip-flop', rule: '0→0: J=0, K=X. 0→1: J=1, K=X. 1→0: J=X, K=1. 1→1: J=X, K=0.' },
};

/** "0 1 3 7 6 4" or "0,1,3,7,6,4" → the states in order. The counter returns to the first. */
export function parseCountSequence(text: string): { states?: number[]; error?: string } {
  const parts = text.split(/[\s,;→>-]+/).filter(Boolean);
  if (parts.length < 2) return { error: 'Type at least 2 states, like 0 1 3 7 6 4.' };
  if (parts.some((p) => !/^\d+$/.test(p))) return { error: 'Write the states as whole numbers in decimal, like 0 1 3 7 6 4.' };
  const states = parts.map(Number);
  const big = states.find((s) => s > COUNTER_LIMITS.maxStates - 1);
  if (big !== undefined) return { error: `${big} needs more than ${COUNTER_LIMITS.maxBits} flip-flops. Use states from 0 to ${COUNTER_LIMITS.maxStates - 1}.` };
  const seen = new Set<number>();
  for (const s of states) {
    if (seen.has(s)) return { error: `${s} appears twice. Each state can appear only once; the counter goes back to the first state by itself.` };
    seen.add(s);
  }
  return { states };
}

type Bit = '0' | '1' | 'X';
export interface CounterRow {
  present: number;
  next: number;
  /** One entry per flip-flop input, in the same order as `inputs`. */
  values: Bit[];
}
export interface CounterEquation {
  input: string;
  sop: string;
  /** Rows (present states) where the chosen groups make this input 1. */
  ones: number[];
}
export interface UnusedState {
  state: number;
  /** Where the circuit as designed sends it. */
  next: number;
}
export interface CounterResult {
  bits: number;
  /** Flip-flop names, most significant first, like Q2, Q1, Q0. */
  names: string[];
  /** Input names, like J2, K2, J1, … */
  inputs: string[];
  rows: CounterRow[];
  unusedStates: number[];
  equations: CounterEquation[];
  unused: UnusedState[];
  /** True when every unused state reaches the count sequence. */
  selfStarting: boolean;
  /** Unused states that never reach the sequence (the counter locks out). */
  lockOut: number[];
  steps: string[];
}

export const bin = (v: number, bits: number) => v.toString(2).padStart(bits, '0');

function excitation(ff: FlipFlop, q: number, qNext: number): Bit[] {
  if (ff === 'D') return [qNext ? '1' : '0'];
  if (ff === 'T') return [q !== qNext ? '1' : '0'];
  if (q === 0) return qNext ? ['1', 'X'] : ['0', 'X'];
  return qNext ? ['X', '0'] : ['X', '1'];
}

/**
 * The counter needs ceil(log2(largest state + 1)) flip-flops (at least 2). States not in the
 * sequence are don't-cares when simplifying; afterwards the lab checks where they actually go.
 */
export function designCounter(states: number[], ff: FlipFlop): CounterResult {
  const bits = Math.max(2, Math.ceil(Math.log2(Math.max(...states) + 1)));
  const names = Array.from({ length: bits }, (_, i) => `Q${bits - 1 - i}`);
  const per = ff === 'JK' ? ['J', 'K'] : [ff];
  const inputs = names.flatMap((q) => per.map((p) => `${p}${q.slice(1)}`));
  const nextOf = new Map(states.map((s, i) => [s, states[(i + 1) % states.length]!]));
  const rows: CounterRow[] = states.map((s) => {
    const next = nextOf.get(s)!;
    const values = names.flatMap((_, i) => {
      const shift = bits - 1 - i;
      return excitation(ff, (s >> shift) & 1, (next >> shift) & 1);
    });
    return { present: s, next, values };
  });
  const unusedStates = Array.from({ length: 1 << bits }, (_, i) => i).filter((s) => !nextOf.has(s));
  const equations: CounterEquation[] = inputs.map((input, k) => {
    const fn: BoolFunction = {
      vars: names,
      ones: rows.filter((r) => r.values[k] === '1').map((r) => r.present).sort((a, b) => a - b),
      dontCares: [...unusedStates, ...rows.filter((r) => r.values[k] === 'X').map((r) => r.present)].sort((a, b) => a - b),
    };
    const m = minimise(fn);
    const ones = [...new Set(m.groups.flatMap((g) => g.cells))].sort((a, b) => a - b);
    return { input, sop: m.sop, ones };
  });

  // Where the circuit as built sends each unused state.
  const value = (k: number, s: number) => (equations[k]!.sop === '1' ? 1 : equations[k]!.ones.includes(s) ? 1 : 0);
  const step = (s: number) => {
    let next = 0;
    names.forEach((_, i) => {
      const shift = bits - 1 - i;
      const q = (s >> shift) & 1;
      let qn: number;
      if (ff === 'D') qn = value(i, s);
      else if (ff === 'T') qn = q ^ value(i, s);
      else {
        const j = value(2 * i, s);
        const kk = value(2 * i + 1, s);
        qn = j && kk ? 1 - q : j ? 1 : kk ? 0 : q;
      }
      next |= qn << shift;
    });
    return next;
  };
  const unused = unusedStates.map((s) => ({ state: s, next: step(s) }));
  const lockOut = unusedStates.filter((s) => {
    const seen = new Set<number>();
    let x = s;
    while (!nextOf.has(x) && !seen.has(x)) {
      seen.add(x);
      x = step(x);
    }
    return !nextOf.has(x);
  });

  const steps = [
    `The largest state is ${Math.max(...states)}, so ${bits} flip-flops are needed (${names.join(', ')}; ${2 ** bits} possible states).`,
    `Each present state goes to the next one in the sequence, and ${states[states.length - 1]} goes back to ${states[0]}.`,
    `${FF_INFO[ff].name}: ${FF_INFO[ff].rule}`,
    unusedStates.length ? `States ${unusedStates.join(', ')} are not in the sequence, so they are don't-cares (X) on every map.` : 'All the states are used, so there are no don’t-cares.',
    ...equations.map((e) => `${e.input}: 1 in states ${rowsWith(rows, inputs.indexOf(e.input), '1')}${ff === 'JK' ? `, X in ${rowsWith(rows, inputs.indexOf(e.input), 'X') || 'none'}` : ''}. Simplified, ${e.input} = ${e.sop}.`),
  ];
  return { bits, names, inputs, rows, unusedStates, equations, unused, selfStarting: lockOut.length === 0, lockOut, steps };
}

function rowsWith(rows: CounterRow[], k: number, v: Bit): string {
  const xs = rows.filter((r) => r.values[k] === v).map((r) => r.present);
  return xs.length ? xs.join(', ') : 'none';
}
