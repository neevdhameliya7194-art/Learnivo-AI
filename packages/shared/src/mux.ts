/**
 * Implementing a Boolean function with a multiplexer: the implementation table and the value of
 * every data input (0, 1, the data variable or its complement). Deterministic, no AI.
 */
import type { BoolFunction } from './digital';

export type MuxInput = '0' | '1' | string;
export interface MuxResult {
  /** Select lines, most significant first. */
  selects: string[];
  /** The variable fed to the data inputs, or null when every variable is a select line. */
  dataVar: string | null;
  /** Size, like "4:1". */
  size: string;
  /** inputs[i] is what goes to data input I_i. */
  inputs: MuxInput[];
  /** Implementation table: for each data input, the minterm with the data variable 0 and with it 1. */
  table: { input: number; low: number; high: number }[];
  steps: string[];
}

const cellValue = (fn: BoolFunction, c: number): '0' | '1' | 'X' => (fn.ones.includes(c) ? '1' : fn.dontCares.includes(c) ? 'X' : '0');

/**
 * With `dataVar` null every variable is a select line and a 2^n:1 MUX gets 0 or 1 on each input.
 * Otherwise the other variables are the select lines (in their usual order) and each data input
 * is 0, 1, the data variable or its complement. Don't-cares are chosen to make a constant.
 */
export function muxImplement(fn: BoolFunction, dataVar: string | null): MuxResult | { error: string } {
  const n = fn.vars.length;
  if (n < 2) return { error: 'Use a function of at least 2 variables.' };
  if (dataVar === null) {
    const inputs = Array.from({ length: 1 << n }, (_, c) => (cellValue(fn, c) === '1' ? '1' : '0'));
    return {
      selects: fn.vars,
      dataVar: null,
      size: `${1 << n}:1`,
      inputs,
      table: [],
      steps: [
        `All ${n} variables go to the select lines (${fn.vars.join(', ')}), so a ${1 << n}:1 multiplexer is needed.`,
        `Each data input I_m is the value of F for minterm m: 1 for ${fn.ones.join(', ') || 'none'}, 0 for the rest${fn.dontCares.length ? ` (don't-cares ${fn.dontCares.join(', ')} are set to 0)` : ''}.`,
      ],
    };
  }
  const d = fn.vars.indexOf(dataVar);
  if (d < 0) return { error: `${dataVar} is not one of the variables.` };
  const selects = fn.vars.filter((_, i) => i !== d);
  const shift = n - 1 - d;
  const table: MuxResult['table'] = [];
  const inputs: MuxInput[] = [];
  const steps = [`${dataVar} goes to the data inputs and ${selects.join(', ')} to the select lines, so a ${1 << (n - 1)}:1 multiplexer is enough.`, `Implementation table: the row ${dataVar}′ holds the minterms with ${dataVar} = 0, the row ${dataVar} those with ${dataVar} = 1; input I_i is the column whose select lines read i in binary.`];
  for (let i = 0; i < 1 << (n - 1); i++) {
    // Insert a 0 or 1 bit for the data variable into the select value i.
    const highPart = (i >> shift) << (shift + 1);
    const lowPart = i & ((1 << shift) - 1);
    const low = highPart | lowPart;
    const high = low | (1 << shift);
    table.push({ input: i, low, high });
    const [a, b] = [cellValue(fn, low), cellValue(fn, high)];
    let v: MuxInput;
    let why: string;
    if ((a === '1' || a === 'X') && (b === '1' || b === 'X') && (a === '1' || b === '1')) {
      v = '1';
      why = 'F is 1 whatever the data variable is';
    } else if (a !== '1' && b !== '1') {
      v = '0';
      why = a === 'X' && b === 'X' ? 'both are don’t-cares, so 0 is simplest' : 'F is 0 whatever the data variable is';
    } else if (b === '1') {
      v = dataVar;
      why = `F is 1 only when ${dataVar} = 1`;
    } else {
      v = `${dataVar}′`;
      why = `F is 1 only when ${dataVar} = 0`;
    }
    inputs.push(v);
    steps.push(`I${i}: minterm ${low} (${dataVar} = 0) is ${a} and minterm ${high} (${dataVar} = 1) is ${b}, so I${i} = ${v} (${why}).`);
  }
  return { selects, dataVar, size: `${1 << (n - 1)}:1`, inputs, table, steps };
}

/** The output of the multiplexer as built, for a row of the truth table. */
export function muxOutput(r: MuxResult, fn: BoolFunction, cell: number): 0 | 1 {
  const n = fn.vars.length;
  if (r.dataVar === null) return r.inputs[cell] === '1' ? 1 : 0;
  const d = fn.vars.indexOf(r.dataVar);
  const shift = n - 1 - d;
  const bit = (cell >> shift) & 1;
  const sel = ((cell >> (shift + 1)) << shift) | (cell & ((1 << shift) - 1));
  const v = r.inputs[sel]!;
  return v === '1' ? 1 : v === '0' ? 0 : v === r.dataVar ? (bit as 0 | 1) : ((1 - bit) as 0 | 1);
}
