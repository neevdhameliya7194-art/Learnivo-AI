/**
 * Flip-flop conversion: build one kind of flip-flop (the target) from another (the one you have,
 * the source) by adding logic in front of it. The conversion table lists every combination of
 * the target's inputs and the present state Q, the next state the target must give (its
 * characteristic table), and the source inputs that produce that change (the source's excitation
 * table). Each source input is then simplified on a K-map (by the minimiser in digital.ts), and the
 * finished circuit is simulated row by row to prove it works. SR, JK, D and T. Deterministic, no AI.
 */
import { minimise } from './digital';

export type FfKind = 'SR' | 'JK' | 'D' | 'T';
export const FF_KINDS: readonly FfKind[] = ['SR', 'JK', 'D', 'T'];

/** The input names of each flip-flop. */
export const FF_INPUTS: Record<FfKind, string[]> = { SR: ['S', 'R'], JK: ['J', 'K'], D: ['D'], T: ['T'] };

export interface FfconvInput {
  /** The flip-flop you have. */
  source: FfKind;
  /** The flip-flop to build. */
  target: FfKind;
}

export interface FfconvRow {
  /** Row number on the K-map: the target's inputs, then Q as the last bit. */
  index: number;
  /** Target input values, in FF_INPUTS order. */
  inputs: number[];
  q: number;
  /** Next state the target must give; null for SR with S = R = 1 (not allowed, so a don't-care). */
  next: number | null;
  /** Source inputs needed: '0', '1' or 'X'. */
  source: string[];
  /** Next state the finished circuit actually gives (null on don't-care rows). */
  built: number | null;
}

export interface FfconvEquation {
  input: string;
  sop: string;
  ones: number[];
  dontCares: number[];
}

export interface FfconvResult {
  input: FfconvInput;
  vars: string[];
  rows: FfconvRow[];
  equations: FfconvEquation[];
  /** Every allowed row gives the right next state. */
  works: boolean;
  answer: string;
}

/** Next state of a flip-flop from its inputs and present state; null when the inputs are not allowed. */
export function ffNext(kind: FfKind, inputs: number[], q: number): number | null {
  const [a = 0, b = 0] = inputs;
  if (kind === 'D') return a;
  if (kind === 'T') return a ^ q;
  if (kind === 'JK') return a && b ? 1 - q : a ? 1 : b ? 0 : q;
  if (a && b) return null;
  return a ? 1 : b ? 0 : q;
}

/** Inputs a flip-flop needs to go from q to next: '0', '1' or 'X' (either works). */
export function ffExcitation(kind: FfKind, q: number, next: number): string[] {
  if (kind === 'D') return [String(next)];
  if (kind === 'T') return [String(q ^ next)];
  if (kind === 'JK') return q === 0 ? [String(next), 'X'] : ['X', String(1 - next)];
  // SR: 0→0 S0 RX, 0→1 S1 R0, 1→0 S0 R1, 1→1 SX R0.
  if (q === 0) return next ? ['1', '0'] : ['0', 'X'];
  return next ? ['X', '0'] : ['0', '1'];
}

function kind(text: string, what: string): { value?: FfKind; error?: string } {
  const t = text.trim().toUpperCase().replace(/[\s-]/g, '');
  if ((FF_KINDS as readonly string[]).includes(t)) return { value: t as FfKind };
  return { error: `Choose ${what}: SR, JK, D or T.` };
}

export function parseFfconv(source: string, target: string): { values?: FfconvInput; error?: string } {
  const s = kind(source, 'the flip-flop you have');
  if (s.error) return { error: s.error };
  const t = kind(target, 'the flip-flop to build');
  if (t.error) return { error: t.error };
  if (s.value === t.value) return { error: 'Pick two different flip-flops: turning a flip-flop into itself needs no extra logic.' };
  return { values: { source: s.value!, target: t.value! } };
}

export function solveFfconv(input: FfconvInput): FfconvResult {
  const { source, target } = input;
  const tIn = FF_INPUTS[target];
  const sIn = FF_INPUTS[source];
  const vars = [...tIn, 'Q'];
  const n = vars.length;
  const rows: FfconvRow[] = [];
  for (let index = 0; index < 1 << n; index++) {
    const bits = vars.map((_, i) => (index >> (n - 1 - i)) & 1);
    const q = bits[n - 1]!;
    const ins = bits.slice(0, n - 1);
    const next = ffNext(target, ins, q);
    rows.push({ index, inputs: ins, q, next, source: next === null ? sIn.map(() => 'X') : ffExcitation(source, q, next), built: null });
  }
  const equations: FfconvEquation[] = sIn.map((name, k) => {
    const ones = rows.filter((r) => r.source[k] === '1').map((r) => r.index);
    const dontCares = rows.filter((r) => r.source[k] === 'X').map((r) => r.index);
    const m = minimise({ vars, ones, dontCares });
    const covered = m.sop === '1' ? rows.map((r) => r.index) : [...new Set(m.groups.flatMap((g) => g.cells))].sort((a, b) => a - b);
    return { input: name, sop: m.sop, ones: covered, dontCares };
  });
  // Simulate the finished circuit: the logic drives the source flip-flop.
  let works = true;
  for (const r of rows) {
    if (r.next === null) continue;
    const drive = equations.map((e) => (e.ones.includes(r.index) ? 1 : 0));
    r.built = ffNext(source, drive, r.q);
    if (r.built !== r.next) works = false;
  }
  const eqText = equations.map((e) => `${e.input} = ${e.sop}`).join(', ');
  const an = (k: FfKind) => (k === 'SR' ? 'an' : 'a');
  const answer = `To build ${an(target)} ${target} flip-flop from ${an(source)} ${source} flip-flop: ${eqText}.`;
  return { input, vars, rows, equations, works, answer };
}
