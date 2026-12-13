/**
 * Analysis of a clocked sequential circuit: from the flip-flop input equations (D, T or JK) and
 * an output equation, build the state table and state diagram, decide Mealy or Moore, and clock
 * an input sequence through it from a start state. Deterministic, no AI.
 *
 *   D:  Q⁺ = D        T:  Q⁺ = T ⊕ Q        JK:  Q⁺ = JQ' + K'Q
 */
import { parseBoolExpr, type BoolFunction } from './digital';

export const SEQANA_LIMITS = { maxFlipFlops: 3, maxClocks: 16 } as const;

export type SeqAnaKind = 'D' | 'T' | 'JK';

export interface SeqAnaEquation {
  /** The input name as written in capitals, such as DA, JB or Y. */
  name: string;
  text: string;
}

export interface SeqAnaInput {
  equations: SeqAnaEquation[];
  start: string;
  /** One input bit per clock. Ignored (but counted) when the circuit has no input X. */
  inputs: number[];
}

export interface SeqAnaFlipFlop {
  name: string;
  kind: SeqAnaKind;
}

export interface SeqAnaRow {
  /** Present state bits, flip-flops in letter order. */
  state: string;
  /** The input x, or null when the circuit has no input. */
  x: number | null;
  /** Flip-flop input values, such as { JA: 1, KA: 0 }. */
  ffInputs: Record<string, number>;
  next: string;
  /** The output, or null when there is no output equation. */
  y: number | null;
}

export interface SeqAnaStep {
  clock: number;
  state: string;
  x: number | null;
  y: number | null;
  next: string;
  note: string;
}

export interface SeqAnaResult {
  input: SeqAnaInput;
  flipFlops: SeqAnaFlipFlop[];
  hasX: boolean;
  outputName: string | null;
  machine: 'Mealy' | 'Moore' | 'No output';
  rows: SeqAnaRow[];
  steps: SeqAnaStep[];
  unreachable: string[];
  /** The bits of y, clock by clock (empty without an output). */
  outputs: number[];
  answer: string;
}

type Fn = { fn: BoolFunction } | { constant: number };

const FF_LETTERS = ['A', 'B', 'C'];

function evalFn(f: Fn, env: Record<string, number>): number {
  if ('constant' in f) return f.constant;
  const n = f.fn.vars.length;
  let row = 0;
  f.fn.vars.forEach((v, i) => (row |= (env[v] ?? 0) << (n - 1 - i)));
  return f.fn.ones.includes(row) ? 1 : 0;
}

const bits = (v: number, n: number) => (n ? v.toString(2).padStart(n, '0') : '');

export function parseSeqAnalysis(equationText: string, startText: string, inputText: string): { values?: SeqAnaInput; error?: string } {
  const parts = equationText
    .split(/[;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (!parts.length) return { error: "Write one equation per flip-flop input, such as DA = AX + BX; DB = A'X; Y = (A + B)X'." };
  const equations: SeqAnaEquation[] = [];
  for (const p of parts) {
    const eq = p.indexOf('=');
    if (eq < 0) return { error: `"${p}" needs an equals sign, such as DA = AX + BX.` };
    const name = p.slice(0, eq).replace(/\s+/g, '').toUpperCase();
    const text = p.slice(eq + 1).trim();
    if (!/^([DTJK][ABC]|Y|Z)$/.test(name)) return { error: `"${name || '(nothing)'}" is not a flip-flop input or an output. Use DA, TA, JA and KA (for flip-flops A, B and C) and Y or Z for the output.` };
    if (equations.some((e) => e.name === name)) return { error: `${name} is given twice.` };
    if (!text) return { error: `${name} has nothing after the equals sign.` };
    equations.push({ name, text });
  }
  const outs = equations.filter((e) => e.name === 'Y' || e.name === 'Z');
  if (outs.length > 1) return { error: 'Give at most one output, Y or Z.' };
  const ffNames = FF_LETTERS.filter((l) => equations.some((e) => e.name.length === 2 && e.name[1] === l));
  if (!ffNames.length) return { error: 'Give at least one flip-flop input, such as DA = AX + BX.' };
  for (const l of ffNames) {
    const kinds = [...new Set(equations.filter((e) => e.name.length === 2 && e.name[1] === l).map((e) => (e.name[0] === 'J' || e.name[0] === 'K' ? 'JK' : e.name[0]!)))];
    if (kinds.length > 1) return { error: `Flip-flop ${l} has inputs of two kinds (${kinds.join(' and ')}). Use one kind per flip-flop.` };
    if (kinds[0] === 'JK') {
      const hasJ = equations.some((e) => e.name === `J${l}`);
      const hasK = equations.some((e) => e.name === `K${l}`);
      if (!hasJ || !hasK) return { error: `Flip-flop ${l} has ${hasJ ? 'J' : 'K'} but no ${hasJ ? 'K' : 'J'}. Give both J${l} and K${l}.` };
    }
  }
  const allowed = [...ffNames, 'X'];
  for (const e of equations) {
    if (/^[01]$/.test(e.text)) continue;
    const f = parseBoolExpr(e.text);
    if (!f.fn) return { error: `In ${e.name}: ${f.error}` };
    const bad = f.fn.vars.find((v) => !allowed.includes(v));
    if (bad) return { error: `In ${e.name}, "${bad}" is not a flip-flop or the input. Use ${ffNames.join(', ')} and X.` };
  }
  const n = ffNames.length;
  const start = startText.replace(/\s+/g, '');
  if (!new RegExp(`^[01]{${n}}$`).test(start)) return { error: `The start state needs ${n} bit${n === 1 ? '' : 's'}, one for each of ${ffNames.join(', ')}, such as ${'0'.repeat(n)}.` };
  const raw = inputText.replace(/[\s,]+/g, '');
  if (!raw || raw.length > SEQANA_LIMITS.maxClocks) return { error: `Type the input bits x for each clock, such as 1 0 1 1 (1 to ${SEQANA_LIMITS.maxClocks} bits).` };
  const badBit = [...raw].find((ch) => ch !== '0' && ch !== '1');
  if (badBit) return { error: `"${badBit}" is not a bit. Use 0 and 1 only.` };
  return { values: { equations, start, inputs: [...raw].map(Number) } };
}

export function solveSeqAnalysis(input: SeqAnaInput): SeqAnaResult {
  const fns = new Map<string, Fn>();
  for (const e of input.equations) fns.set(e.name, /^[01]$/.test(e.text) ? { constant: Number(e.text) } : { fn: parseBoolExpr(e.text).fn! });
  const names = FF_LETTERS.filter((l) => input.equations.some((e) => e.name.length === 2 && e.name[1] === l));
  const flipFlops: SeqAnaFlipFlop[] = names.map((l) => {
    const k = input.equations.find((e) => e.name.length === 2 && e.name[1] === l)!.name[0]!;
    return { name: l, kind: k === 'J' || k === 'K' ? 'JK' : (k as SeqAnaKind) };
  });
  const out = input.equations.find((e) => e.name === 'Y' || e.name === 'Z');
  const outputName = out ? out.name : null;
  const usesX = (f: Fn | undefined) => !!f && 'fn' in f && f.fn.vars.includes('X');
  const hasX = [...fns.values()].some(usesX);
  const n = flipFlops.length;

  const evalAt = (state: number, x: number) => {
    const env: Record<string, number> = { X: x };
    names.forEach((l, i) => (env[l] = (state >> (n - 1 - i)) & 1));
    const ffInputs: Record<string, number> = {};
    let next = 0;
    flipFlops.forEach((ff, i) => {
      const q = env[ff.name]!;
      let q1: number;
      if (ff.kind === 'D') {
        const d = evalFn(fns.get(`D${ff.name}`)!, env);
        ffInputs[`D${ff.name}`] = d;
        q1 = d;
      } else if (ff.kind === 'T') {
        const t = evalFn(fns.get(`T${ff.name}`)!, env);
        ffInputs[`T${ff.name}`] = t;
        q1 = t ^ q;
      } else {
        const j = evalFn(fns.get(`J${ff.name}`)!, env);
        const k = evalFn(fns.get(`K${ff.name}`)!, env);
        ffInputs[`J${ff.name}`] = j;
        ffInputs[`K${ff.name}`] = k;
        q1 = (j & (1 - q)) | ((1 - k) & q);
      }
      next |= q1 << (n - 1 - i);
    });
    const y = outputName ? evalFn(fns.get(outputName)!, env) : null;
    return { ffInputs, next, y };
  };

  const xs = hasX ? [0, 1] : [0];
  const rows: SeqAnaRow[] = [];
  for (let s = 0; s < 1 << n; s++)
    for (const x of xs) {
      const e = evalAt(s, x);
      rows.push({ state: bits(s, n), x: hasX ? x : null, ffInputs: e.ffInputs, next: bits(e.next, n), y: e.y });
    }

  let machine: SeqAnaResult['machine'] = 'No output';
  if (outputName) {
    machine = 'Moore';
    if (hasX) for (let s = 0; s < 1 << n; s++) if (evalAt(s, 0).y !== evalAt(s, 1).y) machine = 'Mealy';
  }

  // States reachable from the start under any input.
  const seen = new Set<number>([parseInt(input.start, 2)]);
  const queue = [parseInt(input.start, 2)];
  while (queue.length) {
    const s = queue.shift()!;
    for (const x of xs) {
      const t = evalAt(s, x).next;
      if (!seen.has(t)) {
        seen.add(t);
        queue.push(t);
      }
    }
  }
  const unreachable = Array.from({ length: 1 << n }, (_, s) => s)
    .filter((s) => !seen.has(s))
    .map((s) => bits(s, n));

  const steps: SeqAnaStep[] = [];
  let s = parseInt(input.start, 2);
  const outputs: number[] = [];
  input.inputs.forEach((bit, i) => {
    const x = hasX ? bit : null;
    const e = evalAt(s, bit);
    const ins = Object.entries(e.ffInputs)
      .map(([k, v]) => `${k} = ${v}`)
      .join(', ');
    if (e.y !== null) outputs.push(e.y);
    const yText = e.y === null ? '' : ` ${outputName} = ${e.y}.`;
    const note = `Clock ${i + 1}: state ${names.join('')} = ${bits(s, n)}${x === null ? '' : `, x = ${x}`}. ${ins}, so the next state is ${bits(e.next, n)}.${yText}`;
    steps.push({ clock: i + 1, state: bits(s, n), x, y: e.y, next: bits(e.next, n), note });
    s = e.next;
  });

  const path = [input.start, ...steps.map((t) => t.next)].join(' → ');
  const kindText = machine === 'No output' ? 'It has no output equation.' : machine === 'Mealy' ? `It is a Mealy machine: ${outputName} depends on x as well as the state.` : `It is a Moore machine: ${outputName} depends only on the state.`;
  const outText = outputName ? ` ${outputName} = ${outputs.join(' ')}.` : '';
  const answer = `${names.join('')}: ${path}.${outText} ${kindText}`;
  return { input, flipFlops, hasX, outputName, machine, rows, steps, unreachable, outputs, answer };
}
