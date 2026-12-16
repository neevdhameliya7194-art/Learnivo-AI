/**
 * Converting between Mealy and Moore machines, the standard theory-of-computation exercise.
 *  - Mealy → Moore: a state q is split into one copy per distinct output on the transitions that
 *    enter it (q⁰, q¹, …), each copy giving that output; every transition goes to the copy that
 *    carries its output. A state with no incoming transition keeps one copy, given the first
 *    output symbol of the machine (any symbol would do: a Moore machine's output before the first
 *    input is ignored when the two are compared). The start state's first copy is the new start.
 *  - Moore → Mealy: each transition q —a→ p is labelled with λ(p), the output of the state it enters.
 * Both machines are then run on a test string: the Moore machine prints one extra output first
 * (its start state's), and after it the two output strings agree. Deterministic, no AI.
 */

export const MEALYMOORE_LIMITS = { maxStates: 8, maxInputs: 3, maxTest: 16 } as const;

export type MmDirection = 'toMoore' | 'toMealy';

/** A complete machine: next[q][a] is a state index; Mealy has out[q][a], Moore has stateOut[q]. */
export interface MmMachine {
  kind: 'mealy' | 'moore';
  states: string[];
  inputs: string[];
  next: number[][];
  out: string[][];
  stateOut: string[];
}

export interface MmInput {
  direction: MmDirection;
  machine: MmMachine;
  test: string[];
}

export interface MmTraceStep {
  symbol: string;
  mealyFrom: string;
  mealyTo: string;
  mealyOut: string;
  mooreTo: string;
  mooreOut: string;
}

export interface MmResult {
  input: MmInput;
  mealy: MmMachine;
  moore: MmMachine;
  /** Mealy → Moore: for each original state, the copies made and why. */
  splits: { state: string; copies: string[]; outputs: string[]; note: string }[];
  mooreStart: string;
  mooreFirst: string;
  trace: MmTraceStep[];
  mealyOutput: string;
  mooreOutput: string;
  agree: boolean;
  steps: string[];
  answer: string;
}

export const MEALYMOORE_EXAMPLES = [
  { label: 'Mealy → Moore (textbook)', direction: 'toMoore' as MmDirection, table: 'q1: 0>q3/0 1>q2/0\nq2: 0>q2/1 1>q4/0\nq3: 0>q2/1 1>q1/1\nq4: 0>q4/1 1>q3/0', test: '0110' },
  { label: 'Moore → Mealy', direction: 'toMealy' as MmDirection, table: 'A/0: 0>B 1>A\nB/1: 0>B 1>C\nC/0: 0>A 1>C', test: '0011' },
  { label: 'Odd number of 1s (Mealy)', direction: 'toMoore' as MmDirection, table: 'E: 0>E/0 1>O/1\nO: 0>O/1 1>E/0', test: '1011' },
];

const NAME = /^[A-Za-z][A-Za-z0-9]{0,3}$/;
const SYM = /^[A-Za-z0-9]$/;

/** Parse "q1: 0>q3/0 1>q2/0" (Mealy) or "A/0: 0>B 1>A" (Moore), one state per line. */
export function parseMealyMoore(direction: string, tableText: string, testText: string): { values?: MmInput; error?: string } {
  if (direction !== 'toMoore' && direction !== 'toMealy') return { error: 'Choose Mealy → Moore or Moore → Mealy.' };
  const kind = direction === 'toMoore' ? 'mealy' : 'moore';
  const lines = tableText
    .split(/\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return { error: kind === 'mealy' ? 'Type the Mealy machine, one state per line, such as "q1: 0>q2/1 1>q1/0".' : 'Type the Moore machine, one state per line, such as "A/0: 0>B 1>A".' };
  if (lines.length > MEALYMOORE_LIMITS.maxStates) return { error: `Use at most ${MEALYMOORE_LIMITS.maxStates} states.` };
  const states: string[] = [];
  const stateOut: string[] = [];
  const raw: { line: string; moves: string[] }[] = [];
  for (const line of lines) {
    const m = /^([^:]+):(.*)$/.exec(line);
    if (!m) return { error: `"${line}" needs a colon after the state, such as "${kind === 'mealy' ? 'q1: 0>q2/1' : 'A/0: 0>B'}".` };
    const head = m[1]!.trim();
    let name = head;
    if (kind === 'moore') {
      const h = /^(\S+)\s*\/\s*(\S+)$/.exec(head);
      if (!h || !SYM.test(h[2]!)) return { error: `"${head}" should be a state and its output, such as "A/0".` };
      name = h[1]!;
      stateOut.push(h[2]!);
    }
    if (!NAME.test(name)) return { error: `"${name}" is not a state name: use a letter then up to 3 letters or digits, such as q1 or A.` };
    if (states.includes(name)) return { error: `State ${name} is listed twice.` };
    states.push(name);
    raw.push({ line, moves: m[2]!.trim().split(/[\s,;]+/).filter(Boolean) });
  }
  let inputs: string[] | null = null;
  const next: number[][] = [];
  const out: string[][] = [];
  for (const [qi, r] of raw.entries()) {
    const row = new Map<string, { to: string; o: string }>();
    for (const mv of r.moves) {
      const mm = kind === 'mealy' ? /^([^>]+)>([^/]+)\/(.+)$/.exec(mv) : /^([^>]+)>(.+)$/.exec(mv);
      if (!mm) return { error: `"${mv}" in state ${states[qi]} is not a move: write ${kind === 'mealy' ? 'input>next/output, such as 0>q2/1' : 'input>next, such as 0>B'}.` };
      const a = mm[1]!;
      if (!SYM.test(a)) return { error: `"${a}" in state ${states[qi]} is not an input symbol: use one letter or digit.` };
      if (row.has(a)) return { error: `State ${states[qi]} has two moves on input ${a}; a machine must be deterministic.` };
      if (!states.includes(mm[2]!)) return { error: `State ${states[qi]} moves to ${mm[2]} on ${a}, but ${mm[2]} has no line of its own.` };
      const o = kind === 'mealy' ? mm[3]! : '';
      if (kind === 'mealy' && !SYM.test(o)) return { error: `"${o}" in state ${states[qi]} is not an output symbol: use one letter or digit.` };
      row.set(a, { to: mm[2]!, o });
    }
    if (!row.size) return { error: `State ${states[qi]} has no moves.` };
    const keys = [...row.keys()];
    if (!inputs) {
      if (keys.length > MEALYMOORE_LIMITS.maxInputs) return { error: `Use at most ${MEALYMOORE_LIMITS.maxInputs} input symbols.` };
      inputs = keys;
    } else {
      const missing = inputs.find((a) => !row.has(a));
      if (missing !== undefined) return { error: `State ${states[qi]} has no move on input ${missing}; every state needs a move on every input.` };
      const extra = keys.find((a) => !inputs!.includes(a));
      if (extra !== undefined) return { error: `State ${states[qi]} has a move on ${extra}, which ${states[0]} does not; every state needs the same inputs.` };
    }
    next.push(inputs.map((a) => states.indexOf(row.get(a)!.to)));
    out.push(inputs.map((a) => row.get(a)!.o));
  }
  const test = [...testText.replace(/[\s,]/g, '')];
  if (test.length > MEALYMOORE_LIMITS.maxTest) return { error: `Use a test string of at most ${MEALYMOORE_LIMITS.maxTest} symbols.` };
  const bad = test.find((a) => !inputs!.includes(a));
  if (bad !== undefined) return { error: `The test string uses "${bad}", which is not an input of the machine (${inputs!.join(', ')}).` };
  const machine: MmMachine = { kind, states, inputs: inputs!, next, out: kind === 'mealy' ? out : [], stateOut: kind === 'moore' ? stateOut : [] };
  return { values: { direction, machine, test } };
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function solveMealyMoore(input: MmInput): MmResult {
  const m = input.machine;
  let mealy: MmMachine;
  let moore: MmMachine;
  const splits: MmResult['splits'] = [];
  const steps: string[] = [];
  if (m.kind === 'mealy') {
    mealy = m;
    const outputs = [...new Set(m.out.flat())];
    // Distinct outputs entering each state, in the order the table lists them.
    const entering = m.states.map(() => [] as string[]);
    m.next.forEach((row, q) => row.forEach((p, a) => !entering[p]!.includes(m.out[q]![a]!) && entering[p]!.push(m.out[q]![a]!)));
    const copyName = (q: number, o: string) => (entering[q]!.length > 1 ? `${m.states[q]}${o}` : m.states[q]!);
    const states: string[] = [];
    const stateOut: string[] = [];
    const origin: { q: number; o: string }[] = [];
    m.states.forEach((name, q) => {
      const outs = entering[q]!.length ? entering[q]! : [outputs[0]!];
      const copies = outs.map((o) => copyName(q, o));
      for (const [k, o] of outs.entries()) {
        states.push(copies[k]!);
        stateOut.push(o);
        origin.push({ q, o });
      }
      const note = !entering[q]!.length
        ? `${name} has no incoming transition, so it stays one state; it is given output ${outputs[0]} (any output would do).`
        : outs.length === 1
          ? `Every transition into ${name} outputs ${outs[0]}, so ${name} stays one state with output ${outs[0]}.`
          : `Transitions into ${name} output ${outs.join(' and ')}, so ${name} splits into ${copies.join(', ')}.`;
      splits.push({ state: name, copies, outputs: outs, note });
    });
    const next = origin.map(({ q }) => m.next[q]!.map((p, a) => states.indexOf(copyName(p, m.out[q]![a]!))));
    moore = { kind: 'moore', states, inputs: m.inputs, next, out: [], stateOut };
    steps.push(...splits.map((x) => x.note));
    steps.push(`Each copy keeps the moves of its original state, and each move goes to the copy that carries its output: ${plural(m.states.length, 'state', 'states')} become ${plural(states.length, 'state', 'states')}.`);
  } else {
    moore = m;
    const out = m.next.map((row) => row.map((p) => m.stateOut[p]!));
    mealy = { kind: 'mealy', states: m.states, inputs: m.inputs, next: m.next, out, stateOut: [] };
    steps.push(`Each transition q —a→ p takes the output of the state it enters, λ(p); the states stay the same (${plural(m.states.length, 'state', 'states')}).`);
    m.states.forEach((q, i) => steps.push(`${q}: ${m.inputs.map((a, k) => `${a} → ${m.states[m.next[i]![k]!]} outputs ${out[i]![k]}`).join(', ')}.`));
  }
  // Run both machines.
  let qa = 0;
  let qb = 0;
  const trace: MmTraceStep[] = [];
  for (const sym of input.test) {
    const a = mealy.inputs.indexOf(sym);
    const from = mealy.states[qa]!;
    const mo = mealy.out[qa]![a]!;
    qa = mealy.next[qa]![a]!;
    qb = moore.next[qb]![a]!;
    trace.push({ symbol: sym, mealyFrom: from, mealyTo: mealy.states[qa]!, mealyOut: mo, mooreTo: moore.states[qb]!, mooreOut: moore.stateOut[qb]! });
  }
  const mooreFirst = moore.stateOut[0]!;
  const mealyOutput = trace.map((t) => t.mealyOut).join('');
  const mooreOutput = mooreFirst + trace.map((t) => t.mooreOut).join('');
  const agree = mooreOutput.slice(1) === mealyOutput;
  if (input.test.length)
    steps.push(`On ${input.test.join('')}: the Mealy machine outputs ${mealyOutput}; the Moore machine outputs ${mooreOutput}, which is ${mooreFirst} (its start state's output) followed by ${mooreOutput.slice(1)}${agree ? ', the same' : ', which differs'}.`);
  const answer =
    m.kind === 'mealy'
      ? `The ${m.states.length}-state Mealy machine becomes a ${moore.states.length}-state Moore machine${input.test.length ? `; on ${input.test.join('')} the outputs are ${mealyOutput} and ${mooreFirst}·${mooreOutput.slice(1)}` : ''}.`
      : `The ${m.states.length}-state Moore machine becomes a ${m.states.length}-state Mealy machine${input.test.length ? `; on ${input.test.join('')} the outputs are ${mooreFirst}·${mooreOutput.slice(1)} and ${mealyOutput}` : ''}.`;
  return { input, mealy, moore, splits, mooreStart: moore.states[0]!, mooreFirst, trace, mealyOutput, mooreOutput, agree, steps, answer };
}
