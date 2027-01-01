/**
 * Test vectors for stuck-at faults: one line of a combinational circuit is stuck at 0 or 1. Every
 * input pattern is tried on the good and on the faulty circuit, which gives the patterns that
 * detect each fault, the faults no pattern can show, and a smallest test set.
 * Deterministic, no AI.
 */

export const STUCKAT_LIMITS = { maxInputs: 4, maxGates: 8 } as const;

export type StuckOp = 'AND' | 'OR' | 'NOT' | 'NAND' | 'NOR' | 'XOR' | 'XNOR';
export interface StuckGate {
  name: string;
  op: StuckOp;
  inputs: string[];
}

export interface StuckAtInput {
  inputs: string[];
  /** In an order where every gate comes after the gates that feed it. */
  gates: StuckGate[];
  /** Gate outputs that feed no other gate. */
  outputs: string[];
}

export interface StuckFault {
  line: string;
  value: 0 | 1;
  /** Pattern numbers that detect it, the first input being the leading bit. */
  tests: number[];
}

export interface StuckAtResult {
  input: StuckAtInput;
  /** Inputs first, then gate outputs. */
  names: string[];
  faults: StuckFault[];
  undetectable: StuckFault[];
  /** A smallest set of patterns that detects every detectable fault. */
  testSet: number[];
  /** Groups of two or more faults that exactly the same patterns detect. */
  groups: StuckFault[][];
  lines: string[];
  answer: string;
}

const OPS: StuckOp[] = ['AND', 'OR', 'NOT', 'NAND', 'NOR', 'XOR', 'XNOR'];
const NAME = /^[A-Za-z][A-Za-z0-9]{0,3}$/;
export const stuckBits = (pattern: number, n: number): string => pattern.toString(2).padStart(n, '0');
export const stuckName = (f: { line: string; value: number }): string => `${f.line}/${f.value}`;

export function parseStuckAt(text: string): { values?: StuckAtInput; error?: string } {
  const L = STUCKAT_LIMITS;
  const parts = text.split(/[;\n]+/).map((x) => x.trim()).filter(Boolean);
  if (!parts.length) return { error: 'Type at least one gate, such as D = AND(A, B).' };
  if (parts.length > L.maxGates) return { error: `Use at most ${L.maxGates} gates.` };
  const gates: StuckGate[] = [];
  for (const part of parts) {
    const m = /^(\S+)\s*=\s*([A-Za-z]+)\s*\(([^()]*)\)$/.exec(part);
    if (!m) return { error: `"${part}" is not a gate. Write it like D = AND(A, B).` };
    const [name, op, inside] = [m[1]!, m[2]!.toUpperCase() as StuckOp, m[3]!.split(',').map((x) => x.trim())];
    if (!OPS.includes(op)) return { error: `${m[2]} is not a gate type. Use ${OPS.join(', ')}.` };
    const wrong = [name, ...inside].find((x) => !NAME.test(x));
    if (wrong !== undefined) return { error: wrong ? `"${wrong}" is not a usable name. Use a letter, then up to 3 letters or digits.` : `${name} has an empty input.` };
    if (gates.some((g) => g.name === name)) return { error: `${name} is defined twice.` };
    if (op === 'NOT' ? inside.length !== 1 : inside.length < 2 || inside.length > 3) return { error: op === 'NOT' ? `${name}: NOT takes one input.` : `${name}: ${op} takes 2 or 3 inputs.` };
    gates.push({ name, op, inputs: inside });
  }
  const made = new Set(gates.map((g) => g.name));
  const inputs = [...new Set(gates.flatMap((g) => g.inputs))].filter((x) => !made.has(x)).sort();
  // Put the gates in order: each one after everything that feeds it.
  const sorted: StuckGate[] = [];
  const known = new Set(inputs);
  while (sorted.length < gates.length) {
    const next = gates.find((g) => !known.has(g.name) && g.inputs.every((x) => known.has(x)));
    if (!next) return { error: 'The gates feed each other in a loop. Only circuits without feedback can be tested this way.' };
    sorted.push(next);
    known.add(next.name);
  }
  if (inputs.length > L.maxInputs) return { error: `Use at most ${L.maxInputs} inputs; this circuit has ${inputs.length}.` };
  const fed = new Set(gates.flatMap((g) => g.inputs));
  return { values: { inputs, gates: sorted, outputs: gates.filter((g) => !fed.has(g.name)).map((g) => g.name) } };
}

const gateValue = (op: StuckOp, v: number[]): number => {
  const ones = v.filter(Boolean).length;
  if (op === 'AND' || op === 'NAND') return Number((ones === v.length) === (op === 'AND'));
  if (op === 'OR' || op === 'NOR') return Number(ones > 0 === (op === 'OR'));
  if (op === 'NOT') return 1 - v[0]!;
  return op === 'XOR' ? ones % 2 : 1 - (ones % 2);
};

/** The value of every line for one pattern, with one line held at a value if a fault is given. */
export function stuckValues(input: StuckAtInput, pattern: number, fault?: { line: string; value: number }): Record<string, number> {
  const v: Record<string, number> = {};
  const set = (name: string, x: number) => {
    v[name] = fault?.line === name ? fault.value : x;
  };
  input.inputs.forEach((name, i) => set(name, (pattern >> (input.inputs.length - 1 - i)) & 1));
  for (const g of input.gates) set(g.name, gateValue(g.op, g.inputs.map((x) => v[x]!)));
  return v;
}

/** A smallest set of patterns that hits every list; earlier patterns first when there is a choice. */
function smallestCover(lists: number[][], patterns: number): number[] {
  if (!lists.length) return [];
  for (let size = 1; ; size++) {
    const pick = (from: number, chosen: number[]): number[] | null => {
      if (chosen.length === size) return lists.every((l) => l.some((t) => chosen.includes(t))) ? chosen : null;
      for (let t = from; t < patterns; t++) {
        const got = pick(t + 1, [...chosen, t]);
        if (got) return got;
      }
      return null;
    };
    const got = pick(0, []);
    if (got) return got;
  }
}

export function solveStuckAt(input: StuckAtInput): StuckAtResult {
  const n = input.inputs.length;
  const patterns = 1 << n;
  const names = [...input.inputs, ...input.gates.map((g) => g.name)];
  const good = Array.from({ length: patterns }, (_, t) => stuckValues(input, t));
  const faults = names.flatMap((line) =>
    ([0, 1] as const).map((value): StuckFault => ({
      line,
      value,
      tests: good.flatMap((g, t) => {
        const bad = stuckValues(input, t, { line, value });
        return input.outputs.some((o) => bad[o] !== g[o]) ? [t] : [];
      }),
    })),
  );
  const undetectable = faults.filter((f) => !f.tests.length);
  const detectable = faults.filter((f) => f.tests.length);
  const testSet = smallestCover(detectable.map((f) => f.tests), patterns);
  const byTests = new Map<string, StuckFault[]>();
  for (const f of detectable) byTests.set(f.tests.join(), [...(byTests.get(f.tests.join()) ?? []), f]);
  const groups = [...byTests.values()].filter((g) => g.length > 1);
  const bits = (t: number) => stuckBits(t, n);
  return {
    input,
    names,
    faults,
    undetectable,
    testSet,
    groups,
    lines: [
      `${names.length} lines (${input.inputs.length} input${input.inputs.length === 1 ? '' : 's'}, ${input.gates.length} gate output${input.gates.length === 1 ? '' : 's'}), each stuck at 0 or at 1: ${faults.length} single faults.`,
      `Smallest test set, inputs in the order ${input.inputs.join(' ')}: ${testSet.map(bits).join(', ')}. That is ${testSet.length} of the ${patterns} patterns.`,
      groups.length ? `Found by exactly the same patterns: ${groups.map((g) => g.map(stuckName).join(' = ')).join('; ')}.` : 'No two faults are found by exactly the same patterns.',
      undetectable.length
        ? `No pattern shows ${undetectable.map(stuckName).join(', ')}: the output is right with or without the fault, so the circuit has a part it does not need.`
        : 'Every fault changes an output for at least one pattern, so no line is redundant.',
    ],
    answer: `${testSet.length} test pattern${testSet.length === 1 ? '' : 's'} (${testSet.map(bits).join(', ')}) find${testSet.length === 1 ? 's' : ''} ${detectable.length} of the ${faults.length} stuck-at faults. ${undetectable.length ? `Undetectable: ${undetectable.map(stuckName).join(', ')}.` : 'None is undetectable.'}`,
  };
}
