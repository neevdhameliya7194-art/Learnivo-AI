/**
 * A BCD to seven-segment decoder: for each segment a–g, the BCD digits that light it, the
 * truth table over the inputs A B C D (A the most significant bit), and the minimal
 * sum-of-products from the Quine–McCluskey method (qm.ts). Codes 1010 to 1111 are not digits:
 * either don't-cares (smaller circuits) or forced blank. A common-cathode display needs
 * active-high outputs (1 = segment on); a common-anode display needs active-low outputs, so each
 * output is minimised from the digits where its segment is off. Deterministic, no AI.
 */
import { solveQm } from './qm';

export const SEVENSEG_NAMES = ['a', 'b', 'c', 'd', 'e', 'f', 'g'] as const;
export type SegName = (typeof SEVENSEG_NAMES)[number];

/** The segments of each digit without the optional tails on 6, 7 and 9. */
const BASE: Record<number, string> = { 0: 'abcdef', 1: 'bc', 2: 'abdeg', 3: 'abcdg', 4: 'bcfg', 5: 'acdfg', 6: 'cdefg', 7: 'abc', 8: 'abcdefg', 9: 'abcfg' };

export interface SevenSegInput {
  /** 6 drawn with the top bar a. */
  tail6: boolean;
  /** 7 drawn with the left bar f. */
  tail7: boolean;
  /** 9 drawn with the bottom bar d. */
  tail9: boolean;
  /** Common anode: an output of 0 lights its segment. */
  activeLow: boolean;
  /** Codes 10 to 15 are don't-cares (otherwise they blank the display). */
  dontCares: boolean;
  /** The input code to show, 0 to 15. */
  code: number;
}

export interface SevenSegOutput {
  seg: SegName;
  /** Digits 0–9 that light this segment. */
  lit: number[];
  /** Minterms of the output function (the 1s of the output, not always the lit digits). */
  minterms: number[];
  dontCares: number[];
  sop: string;
  literals: number;
  /** The chosen prime implicants as bit patterns such as "1---". */
  primes: string[];
  /** The output for each code 0 to 15 of the minimised circuit. */
  outputs: number[];
}

export interface SevenSegResult {
  input: SevenSegInput;
  segs: SevenSegOutput[];
  totalLiterals: number;
  /** Segments lit for the chosen code by the minimised circuit. */
  shown: SegName[];
  /** The digit those segments make, or null when they make none. */
  shownDigit: number | null;
  lines: string[];
  answer: string;
}

/** The segments that light digit d (0–9) with these tail choices. */
export function sevenSegDigit(d: number, tails: { tail6: boolean; tail7: boolean; tail9: boolean }): SegName[] {
  let s = BASE[d]!;
  if (d === 6 && tails.tail6) s += 'a';
  if (d === 7 && tails.tail7) s += 'f';
  if (d === 9 && tails.tail9) s += 'd';
  return SEVENSEG_NAMES.filter((x) => s.includes(x));
}

const bits4 = (v: number) => v.toString(2).padStart(4, '0');
const covers = (p: string, v: number) => [...bits4(v)].every((b, i) => p[i] === '-' || p[i] === b);

export function parseSevenSeg(code: string): { values?: number; error?: string } {
  const t = code.trim();
  if (/^[01]{4}$/.test(t)) return { values: parseInt(t, 2) };
  if (/^\d{1,2}$/.test(t) && Number(t) <= 15) return { values: Number(t) };
  if (!t) return { error: 'Type a 4-bit input code such as 0110, or a number from 0 to 15.' };
  return { error: `"${t.slice(0, 10)}" is not a 4-bit code (A B C D, such as 0110) or a number from 0 to 15.` };
}

export function solveSevenSeg(input: SevenSegInput): SevenSegResult {
  const { activeLow, dontCares, code } = input;
  const digits = Array.from({ length: 10 }, (_, d) => sevenSegDigit(d, input));
  const invalid = [10, 11, 12, 13, 14, 15];
  const segs: SevenSegOutput[] = SEVENSEG_NAMES.map((seg) => {
    const lit = digits.flatMap((s, d) => (s.includes(seg) ? [d] : []));
    const dark = digits.flatMap((s, d) => (s.includes(seg) ? [] : [d]));
    // Active-low outputs are 1 where the segment is dark; a forced blank code is dark too.
    const minterms = activeLow ? [...dark, ...(dontCares ? [] : invalid)] : lit;
    const dcs = dontCares ? invalid : [];
    const q = solveQm({ n: 4, minterms, dontCares: dcs });
    const primes = q.chosen.map((name) => q.primes.find((p) => p.name === name)!.bits);
    const outputs = Array.from({ length: 16 }, (_, v) => (primes.some((p) => covers(p, v)) ? 1 : 0));
    return { seg, lit, minterms, dontCares: dcs, sop: q.sop, literals: q.literals, primes, outputs };
  });
  const totalLiterals = segs.reduce((t, s) => t + s.literals, 0);
  const shown = segs.filter((s) => s.outputs[code] === (activeLow ? 0 : 1)).map((s) => s.seg);
  const key = shown.join('');
  const match = digits.findIndex((s) => s.join('') === key);
  const shownDigit = match >= 0 ? match : null;
  const name = activeLow ? 'common anode, active-low outputs' : 'common cathode, active-high outputs';
  const lines = [
    ...segs.map((s) => `${s.seg}${activeLow ? "'" : ''} = Σm(${s.minterms.join(', ')})${s.dontCares.length ? ` + d(${s.dontCares.join(', ')})` : ''} = ${s.sop}  [${s.literals} literal${s.literals === 1 ? '' : 's'}]`),
    `${totalLiterals} literals in all (${name}; codes 1010 to 1111 ${dontCares ? "are don't-cares" : 'blank the display'}).`,
  ];
  const what =
    code <= 9
      ? `Code ${bits4(code)} shows ${code}: segments ${shown.join(' ')}.`
      : shown.length === 0
        ? `Code ${bits4(code)} is not BCD and the display stays blank.`
        : `Code ${bits4(code)} is not BCD; this circuit lights ${shown.join(' ')}${shownDigit === null ? '' : `, which looks like ${shownDigit}`}.`;
  const answer = `7 output equations with ${totalLiterals} literals in all. ${what}`;
  return { input, segs, totalLiterals, shown, shownDigit, lines, answer };
}
