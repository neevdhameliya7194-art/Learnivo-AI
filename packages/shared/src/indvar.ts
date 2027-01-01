/**
 * Induction variables and strength reduction. In a loop on i, each line t = a·x + b (x is i or an
 * earlier such variable) is itself linear in i: t = A·i + B. The multiplication can then be
 * replaced by one addition of A × step in each round. Deterministic, no AI.
 */

export interface IndLine {
  name: string;
  /** Written multiplier, or null when the line has no multiplication. */
  mul: number | null;
  base: string;
  add: number;
}

export interface IndInput {
  start: number;
  last: number;
  step: number;
  lines: IndLine[];
  /** Cycles for one multiplication; an addition takes 1. */
  mulCost: number;
}

export interface IndVar {
  name: string;
  /** name = coef·i + offset. */
  coef: number;
  offset: number;
  init: number;
  inc: number;
}

export interface IndResult {
  input: IndInput;
  rounds: number;
  vars: IndVar[];
  before: string[];
  after: string[];
  /** i removed: the test uses this variable. */
  noI: string[] | null;
  testVar: string | null;
  muls: number;
  addsBefore: number;
  addsAfter: number;
  cyclesBefore: number;
  cyclesAfter: number;
  /** Values of i and of every variable in each round. */
  table: number[][];
  answer: string;
}

export const IND_EXAMPLES: { label: string; start: string; last: string; step: string; code: string; mulCost: string }[] = [
  { label: 'Array addresses', start: '0', last: '9', step: '1', code: 't = 4*i\nu = t + 100', mulCost: '3' },
  { label: 'A chain', start: '1', last: '10', step: '1', code: 'j = 3*i + 2\nk = 2*j - 1', mulCost: '4' },
  { label: 'Counting in twos', start: '0', last: '10', step: '2', code: 'a = 5*i\nb = -2*i + 40', mulCost: '3' },
];

const neg = (v: number) => String(v).replace('-', '−');
const signed = (v: number) => (v < 0 ? ` − ${-v}` : ` + ${v}`);

export function indLine(l: IndLine): string {
  return `${l.name} = ${l.mul === null ? '' : `${neg(l.mul)} * `}${l.base}${l.add ? signed(l.add) : ''}`;
}

/** A·i + B as text. */
export function indForm(v: { coef: number; offset: number }): string {
  if (v.coef === 0) return neg(v.offset);
  const head = v.coef === 1 ? 'i' : v.coef === -1 ? '−i' : `${neg(v.coef)}·i`;
  return `${head}${v.offset ? signed(v.offset) : ''}`;
}

export function parseInd(t: { start: string; last: string; step: string; code: string; mulCost: string }): { values?: IndInput; error?: string } {
  const whole = (s: string) => (/^-?\d+$/.test(s.trim().replace('−', '-')) ? Number(s.trim().replace('−', '-')) : NaN);
  const [start, last, step, mulCost] = [whole(t.start), whole(t.last), whole(t.step), whole(t.mulCost)];
  if (!(Math.abs(start) <= 100)) return { error: 'The first value of i is a whole number from −100 to 100.' };
  if (!(Math.abs(last) <= 100)) return { error: 'The last value of i is a whole number from −100 to 100.' };
  if (!(step >= 1 && step <= 20)) return { error: 'The step is a whole number from 1 to 20.' };
  if (last < start) return { error: 'The loop never runs: the last value of i is below the first.' };
  if (Math.floor((last - start) / step) + 1 > 20) return { error: 'Keep the loop to 20 rounds or fewer.' };
  if (!(mulCost >= 1 && mulCost <= 20)) return { error: 'A multiplication takes 1 to 20 cycles.' };
  const rows = t.code.split('\n').map((l) => l.trim()).filter(Boolean);
  if (rows.length < 1 || rows.length > 4) return { error: 'Write 1 to 4 lines, such as t = 4*i.' };
  const lines: IndLine[] = [];
  for (const row of rows) {
    const m = /^([a-z]\w{0,5})=(?:(-?\d+)\*)?([a-z]\w{0,5})([+-]\d+)?$/i.exec(row.replace(/−/g, '-').replace(/\s+/g, ''));
    if (!m) return { error: `“${row}” should look like t = 4*i + 2.` };
    const [name, base] = [m[1]!, m[3]!];
    if (name === 'i') return { error: 'The loop itself changes i, so a line may not set it.' };
    if (lines.some((l) => l.name === name)) return { error: `“${name}” is set twice. Use a new name.` };
    if (base !== 'i' && !lines.some((l) => l.name === base)) return { error: `“${base}” is not i or a name from a line above.` };
    const mul = m[2] === undefined ? null : Number(m[2]);
    const add = m[4] ? Number(m[4]) : 0;
    if (Math.abs(mul ?? 0) > 100 || Math.abs(add) > 1000) return { error: 'Multiply by at most 100 and add at most 1000.' };
    if (mul === 0) return { error: `“${name}” multiplies by 0, so it never changes.` };
    lines.push({ name, mul, base, add });
  }
  return { values: { start, last, step, lines, mulCost } };
}

export function solveInd(input: IndInput): IndResult {
  const { start, last, step, lines, mulCost } = input;
  const rounds = Math.floor((last - start) / step) + 1;
  const vars: IndVar[] = [];
  for (const l of lines) {
    const from = vars.find((v) => v.name === l.base) ?? { coef: 1, offset: 0 };
    const m = l.mul ?? 1;
    const coef = m * from.coef;
    const offset = m * from.offset + l.add;
    vars.push({ name: l.name, coef, offset, init: coef * start + offset, inc: coef * step });
  }
  const uses = `use ${vars.map((v) => v.name).join(', ')}`;
  const bump = (v: { name: string; inc: number }) => `  ${v.name} = ${v.name}${signed(v.inc)}`;
  const iInc = { name: 'i', inc: step };
  const before = [`i = ${neg(start)}`, `while i <= ${neg(last)}:`, ...lines.map((l) => `  ${indLine(l)}`), `  ${uses}`, bump(iInc)];
  const setup = vars.map((v) => `${v.name} = ${neg(v.init)}`);
  const after = [`i = ${neg(start)}`, ...setup, `while i <= ${neg(last)}:`, `  ${uses}`, ...vars.map(bump), bump(iInc)];
  const tv = vars[0]!;
  const bound = tv.coef * last + tv.offset;
  const noI = [...setup, `while ${tv.name} ${tv.coef > 0 ? '<=' : '>='} ${neg(bound)}:`, `  ${uses}`, ...vars.map(bump)];
  const muls = rounds * lines.filter((l) => l.mul !== null).length;
  const addsBefore = rounds * (1 + lines.filter((l) => l.add !== 0).length);
  const addsAfter = rounds * (1 + vars.length);
  const cyclesBefore = muls * mulCost + addsBefore;
  const table = Array.from({ length: rounds }, (_, r) => {
    const i = start + r * step;
    return [i, ...vars.map((v) => v.coef * i + v.offset)];
  });
  const gain = cyclesBefore - addsAfter;
  const what = muls === 0 ? 'There is no multiplication to remove' : `${muls} multiplication${muls === 1 ? '' : 's'} become${muls === 1 ? 's' : ''} additions`;
  const time = gain > 0 ? `the loop takes ${addsAfter} cycles instead of ${cyclesBefore}` : gain === 0 ? `the loop still takes ${addsAfter} cycles` : `the loop would take ${addsAfter} cycles instead of ${cyclesBefore}, so leave it as it is`;
  return { input, rounds, vars, before, after, noI, testVar: tv.name, muls, addsBefore, addsAfter, cyclesBefore, cyclesAfter: addsAfter, table, answer: `${what}: ${time}.` };
}
