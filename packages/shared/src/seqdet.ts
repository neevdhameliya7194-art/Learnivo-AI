/**
 * Sequence detectors as Mealy and Moore machines for a binary pattern (2 to 6 bits), with or
 * without overlapping matches. State k means "the last k bits are the first k bits of the
 * pattern". The Mealy machine has n states and puts out 1 on the transition that completes the
 * pattern; the Moore machine has n + 1 states and puts out 1 while in the extra "found" state, so
 * its output appears one clock later. Both are run on an input string. Deterministic, no AI.
 */

export interface SeqDetInput {
  pattern: string;
  input: string;
  overlap: boolean;
}

export interface SeqDetRow {
  /** Clock number, from 1. */
  t: number;
  bit: string;
  mealyFrom: number;
  mealyTo: number;
  mealyOut: number;
  mooreTo: number;
  /** Moore output after this clock: the output of the new state. */
  mooreOut: number;
}

export interface SeqDetResult {
  input: SeqDetInput;
  /** mealy[k][b] = [next state, output] for input bit b. */
  mealy: [number, number][][];
  /** moore[k] = { next: [on 0, on 1], out }. */
  moore: { next: [number, number]; out: number }[];
  rows: SeqDetRow[];
  /** Clocks at which a match ends. */
  matches: number[];
  /** Longest proper prefix of the pattern that is also a suffix. */
  border: number;
  lines: string[];
  answer: string;
}

export function parseSeqDet(pattern: string, input: string, overlap: boolean): { values?: SeqDetInput; error?: string } {
  const p = pattern.replace(/\s+/g, '');
  const x = input.replace(/\s+/g, '');
  if (!/^[01]+$/.test(p)) return { error: 'Type the pattern in 0s and 1s, such as 1011.' };
  if (p.length < 2 || p.length > 6) return { error: 'Use a pattern of 2 to 6 bits.' };
  if (!/^[01]+$/.test(x)) return { error: 'Type the input in 0s and 1s, such as 1011011.' };
  if (x.length > 40) return { error: 'Keep the input to 40 bits or fewer.' };
  return { values: { pattern: p, input: x, overlap } };
}

/** Longest j < limit with text ending in pattern[0..j). */
function longestPrefixSuffix(text: string, pattern: string, limit: number): number {
  for (let j = Math.min(limit, text.length); j > 0; j--) if (text.endsWith(pattern.slice(0, j))) return j;
  return 0;
}

export function solveSeqDet(input: SeqDetInput): SeqDetResult {
  const { pattern, overlap } = input;
  const n = pattern.length;
  const border = longestPrefixSuffix(pattern.slice(1), pattern, n - 1);
  const after = overlap ? border : 0;
  const mealy: [number, number][][] = [];
  for (let k = 0; k < n; k++) {
    mealy.push(
      ['0', '1'].map((b): [number, number] => {
        const s = pattern.slice(0, k) + b;
        if (s === pattern) return [after, 1];
        return [longestPrefixSuffix(s, pattern, n - 1), 0];
      }),
    );
  }
  const moore: { next: [number, number]; out: number }[] = [];
  for (let k = 0; k <= n; k++) {
    const from = k === n ? after : k;
    const next = mealy[from]!.map(([to, out]) => (out ? n : to)) as [number, number];
    moore.push({ next, out: k === n ? 1 : 0 });
  }
  const rows: SeqDetRow[] = [];
  let ms = 0;
  let mo = 0;
  const matches: number[] = [];
  [...input.input].forEach((bit, i) => {
    const [to, out] = mealy[ms]![Number(bit)]!;
    const mTo = moore[mo]!.next[Number(bit)]!;
    rows.push({ t: i + 1, bit, mealyFrom: ms, mealyTo: to, mealyOut: out, mooreTo: mTo, mooreOut: moore[mTo]!.out });
    if (out) matches.push(i + 1);
    ms = to;
    mo = mTo;
  });
  const mode = overlap ? 'overlapping' : 'non-overlapping';
  const lines = [
    `State k means the last k bits match the first k bits of ${pattern}; S0 is the start.`,
    `Mealy: ${n} states (S0–S${n - 1}). The transition that completes ${pattern} outputs 1 and goes to S${after}${overlap ? (border ? ` (${pattern.slice(0, border)} is both a prefix and a suffix of ${pattern}, so it can start the next match)` : ' (no prefix of the pattern is also a suffix, so nothing carries over)') : ' (non-overlapping: start again)'}.`,
    `Moore: ${n + 1} states (S0–S${n}); S${n} means "just found" and outputs 1, so the Moore output comes one clock after the Mealy output.`,
    matches.length ? `Mealy output is 1 during clock${matches.length === 1 ? '' : 's'} ${matches.join(', ')}, as the last bit arrives; Moore output is 1 just after ${matches.length === 1 ? 'that clock' : 'those clocks'}, once the machine is in S${n}.` : 'The pattern never ends inside this input, so both outputs stay 0.',
  ];
  const answer = `Detecting ${pattern} (${mode}): Mealy needs ${n} states and Moore ${n + 1}; the input has ${matches.length} match${matches.length === 1 ? '' : 'es'}${matches.length ? `, ending at clock${matches.length === 1 ? '' : 's'} ${matches.join(', ')}` : ''}.`;
  return { input, mealy, moore, rows, matches, border, lines, answer };
}
