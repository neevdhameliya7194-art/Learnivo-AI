/**
 * Dividing a clock by a whole number, also an odd one with a 50% duty cycle: a counter on the rising
 * edge, and a copy on the falling edge when half a cycle is needed. Deterministic, no AI.
 */

export interface ClkDivInput {
  /** Input clock in MHz. */
  mhz: number;
  n: number;
  /** Wanted duty cycle in percent. */
  duty: number;
}

export interface ClkDivResult {
  input: ClkDivInput;
  outMhz: number;
  /** Half input cycles the output is high, of 2n. */
  halves: number;
  /** Real duty cycle in percent. */
  real: number;
  bits: number;
  /** none: rising edge only; or / and: joined with a copy half a cycle later. */
  gate: 'none' | 'or' | 'and';
  /** Counts for which signal A is high. */
  high: number;
  /** Two output periods, one value for each half input cycle. */
  clock: number[];
  count: number[];
  a: number[];
  b: number[];
  out: number[];
  answer: string;
}

export const CLKDIV_EXAMPLES: { label: string; mhz: string; n: string; duty: string }[] = [
  { label: '÷5, half high', mhz: '100', n: '5', duty: '50' },
  { label: '÷6, half high', mhz: '48', n: '6', duty: '50' },
  { label: '÷4, short pulse', mhz: '50', n: '4', duty: '12.5' },
];

export function fmtClkDiv(v: number): string {
  return String(Number(v.toPrecision(4)));
}

export function parseClkDiv(t: { mhz: string; n: string; duty: string }): { values?: ClkDivInput; error?: string } {
  const num = (s: string) => (/^(\d+\.?\d*|\.\d+)$/.test(s.trim()) ? Number(s) : NaN);
  const [mhz, n, duty] = [num(t.mhz), num(t.n), num(t.duty)];
  if (!(mhz >= 0.001 && mhz <= 5000)) return { error: 'The input clock is from 0.001 to 5000 MHz.' };
  if (!(Number.isInteger(n) && n >= 2 && n <= 12)) return { error: 'Divide by a whole number from 2 to 12.' };
  if (!(duty > 0 && duty < 100)) return { error: 'The duty cycle is between 0 and 100%, without the ends.' };
  return { values: { mhz, n, duty } };
}

export function solveClkDiv(input: ClkDivInput): ClkDivResult {
  const { mhz, n, duty } = input;
  const halves = Math.min(2 * n - 1, Math.max(1, Math.round((2 * n * duty) / 100)));
  const gate = halves % 2 === 0 ? 'none' : halves === 1 ? 'and' : 'or';
  // OR makes the pulse half a cycle longer than A, AND makes it half a cycle shorter.
  const high = gate === 'none' ? halves / 2 : gate === 'or' ? (halves - 1) / 2 : 1;
  const ticks = Array.from({ length: 4 * n }, (_, i) => i);
  const count = ticks.map((i) => Math.floor(i / 2) % n);
  const a = count.map((v) => (v < high ? 1 : 0));
  // The signal repeats, so the copy may look back past the start.
  const b = ticks.map((i) => a[(i + 4 * n - 1) % (4 * n)]!);
  const out = ticks.map((i) => (gate === 'none' ? a[i]! : gate === 'or' ? a[i]! | b[i]! : a[i]! & b[i]!));
  const real = (100 * halves) / (2 * n);
  const outMhz = mhz / n;
  const f = fmtClkDiv;
  const same = Math.abs(real - duty) < 1e-9;
  return {
    input,
    outMhz,
    halves,
    real,
    bits: Math.ceil(Math.log2(n)),
    gate,
    high,
    clock: ticks.map((i) => (i % 2 === 0 ? 1 : 0)),
    count,
    a,
    b,
    out,
    answer: `${f(mhz)} MHz ÷ ${n} = ${f(outMhz)} MHz, high for ${f(halves / 2)} of every ${n} cycles: a duty cycle of ${f(real)}%${same ? '' : `, the nearest to ${f(duty)}%`}.`,
  };
}
