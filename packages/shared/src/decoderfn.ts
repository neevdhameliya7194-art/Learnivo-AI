/**
 * Boolean functions built from an n-to-2ⁿ decoder and output gates. Output Dk of the decoder is
 * the k-th minterm of the inputs, so a function is the OR of the outputs of its minterms. When a
 * function has more than half of all minterms, the NOR of the other outputs is cheaper
 * (F = (sum of the outputs F leaves out)′). Deterministic, no AI.
 */

export const DECODERFN_LIMITS = { minInputs: 2, maxInputs: 4, maxFunctions: 4 } as const;

export interface DecoderFnInput {
  n: number;
  /** Minterms of each function, ascending. */
  functions: number[][];
  /** Test input as a number 0 … 2ⁿ − 1. */
  test: number;
}

export interface DecoderFnGate {
  name: string;
  minterms: number[];
  /** Decoder outputs wired to the gate. */
  uses: number[];
  gate: 'OR' | 'NOR' | 'NOT' | 'wire' | 'one' | 'zero';
  expr: string;
  inputs: number;
  value: 0 | 1;
  note: string;
}

export interface DecoderFnResult {
  input: DecoderFnInput;
  vars: string[];
  /** Product term of every decoder output, such as A′BC′. */
  lines: string[];
  outs: DecoderFnGate[];
  gates: number;
  gateInputs: number;
  /** Test input written as bits. */
  testBits: string;
  answer: string;
}

const VARS = ['A', 'B', 'C', 'D'];

export function parseDecoderFn(nText: string, functionsText: string, testText: string): { values?: DecoderFnInput; error?: string } {
  const n = Number(nText.trim());
  if (!Number.isInteger(n) || n < DECODERFN_LIMITS.minInputs || n > DECODERFN_LIMITS.maxInputs) return { error: 'The decoder has 2, 3 or 4 inputs (a 2-to-4, 3-to-8 or 4-to-16 decoder).' };
  const size = 2 ** n;
  const parts = functionsText.split(';').map((p) => p.trim());
  while (parts.length && parts[parts.length - 1] === '') parts.pop();
  if (!parts.length) return { error: 'Type the minterms of at least one function, such as 1 2 4 7.' };
  if (parts.length > DECODERFN_LIMITS.maxFunctions) return { error: `Use at most ${DECODERFN_LIMITS.maxFunctions} functions, separated by semicolons.` };
  const functions: number[][] = [];
  for (const [k, p] of parts.entries()) {
    const tokens = p.split(/[\s,]+/).filter(Boolean);
    if (!tokens.length) return { error: `Function F${k + 1} has no minterms. Give it at least one, or remove the extra semicolon.` };
    const seen = new Set<number>();
    for (const t of tokens) {
      const m = Number(t);
      if (!/^\d+$/.test(t) || m >= size) return { error: `"${t}" is not a minterm. Use whole numbers 0 to ${size - 1}.` };
      if (seen.has(m)) return { error: `Minterm ${m} is listed twice in F${k + 1}.` };
      seen.add(m);
    }
    functions.push([...seen].sort((a, b) => a - b));
  }
  const bits = testText.trim();
  if (!new RegExp(`^[01]{${n}}$`).test(bits)) return { error: `The test input is ${n} bits of 0s and 1s, such as ${'1'.repeat(n - 1)}0.` };
  return { values: { n, functions, test: parseInt(bits, 2) } };
}

const sum = (ks: number[]) => ks.map((k) => `D${k}`).join(' + ');

export function solveDecoderFn(input: DecoderFnInput): DecoderFnResult {
  const { n, functions, test } = input;
  const size = 2 ** n;
  const vars = VARS.slice(0, n);
  const lines = Array.from({ length: size }, (_, k) =>
    vars
      .map((v, i) => ((k >> (n - 1 - i)) & 1 ? v : `${v}′`))
      .join(''),
  );
  const outs: DecoderFnGate[] = functions.map((ms, i) => {
    const name = `F${i + 1}`;
    const others = Array.from({ length: size }, (_, k) => k).filter((k) => !ms.includes(k));
    const value: 0 | 1 = ms.includes(test) ? 1 : 0;
    let gate: DecoderFnGate['gate'];
    let uses: number[];
    let expr: string;
    let note: string;
    if (others.length === 0) {
      gate = 'one';
      uses = [];
      expr = `${name} = 1`;
      note = `${name} has every minterm, so it is always 1: no gate is needed.`;
    } else if (ms.length * 2 <= size) {
      uses = ms;
      if (ms.length === 1) {
        gate = 'wire';
        expr = `${name} = D${ms[0]}`;
        note = `${name} has one minterm, so it is output D${ms[0]} itself: no gate is needed.`;
      } else {
        gate = 'OR';
        expr = `${name} = ${sum(ms)}`;
        note = `${name} has ${ms.length} of the ${size} minterms, so OR those ${ms.length} outputs.`;
      }
    } else {
      uses = others;
      if (others.length === 1) {
        gate = 'NOT';
        expr = `${name} = D${others[0]}′`;
        note = `${name} has every minterm but ${others[0]}, so ${name} is NOT D${others[0]}: one inverter.`;
      } else {
        gate = 'NOR';
        expr = `${name} = (${sum(others)})′`;
        note = `${name} has ${ms.length} of the ${size} minterms, more than half, so NOR the ${others.length} outputs it leaves out.`;
      }
    }
    const inputs = gate === 'OR' || gate === 'NOR' || gate === 'NOT' ? uses.length : 0;
    return { name, minterms: ms, uses, gate, expr, inputs, value, note };
  });
  const gates = outs.filter((o) => o.inputs > 0).length;
  const gateInputs = outs.reduce((a, o) => a + o.inputs, 0);
  const testBits = test.toString(2).padStart(n, '0');
  const answer = `A ${n}-to-${size} decoder with ${gates} gate${gates === 1 ? '' : 's'} (${gateInputs} gate input${gateInputs === 1 ? '' : 's'}). Input ${vars.join('')} = ${testBits} makes D${test} high, so ${outs.map((o) => `${o.name} = ${o.value}`).join(', ')}.`;
  return { input, vars, lines, outs, gates, gateInputs, testBits, answer };
}
