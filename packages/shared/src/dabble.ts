/**
 * Binary to BCD by the double dabble (shift-and-add-3) algorithm.
 * The BCD digits start at 0. For each of the n binary bits, most significant first:
 *   1. every BCD digit that is 5 or more gets 3 added (so that the shift carries correctly into the next digit),
 *   2. the whole register (BCD digits then the remaining binary bits) shifts left by one.
 * After n shifts the BCD digits hold the decimal value. Adding 3 before the shift is the same as adding 6
 * after it: the usual BCD correction for a digit that passed 9.
 * Deterministic, no AI.
 */

export const DABBLE_LIMITS = { maxBits: 16 } as const;

export interface DabbleInput {
  bits: string;
}

export interface DabbleRow {
  /** Shift number 1…n that this row belongs to. */
  shift: number;
  action: 'add' | 'shift';
  /** BCD digits, most significant first, each 0–15 (shown as 4 bits). */
  digits: number[];
  /** Binary bits not yet shifted in. */
  rest: string;
  /** Digit positions (0 = most significant) that had 3 added in this row. */
  added: number[];
  note: string;
}

export interface DabbleResult {
  input: DabbleInput;
  value: number;
  digitCount: number;
  rows: DabbleRow[];
  corrections: number;
  bcd: string;
  answer: string;
}

const nib = (d: number) => d.toString(2).padStart(4, '0');
const PLACE = ['ones', 'tens', 'hundreds', 'thousands', 'ten-thousands'];

export function parseDabble(text: string): { values?: DabbleInput; error?: string } {
  const bits = text.replace(/[\s_]/g, '');
  if (!bits) return { error: 'Type a binary number, such as 11111111.' };
  if (!/^[01]+$/.test(bits)) return { error: 'Use only the digits 0 and 1.' };
  if (bits.length > DABBLE_LIMITS.maxBits) return { error: `Use at most ${DABBLE_LIMITS.maxBits} bits.` };
  return { values: { bits } };
}

/** The BCD string of a whole number, e.g. 255 → "0010 0101 0101". */
export function toBcd(value: number, digitCount?: number): string {
  const s = String(value).padStart(digitCount ?? 1, '0');
  return [...s].map((ch) => nib(Number(ch))).join(' ');
}

export function solveDabble(input: DabbleInput): DabbleResult {
  const { bits } = input;
  const n = bits.length;
  const value = parseInt(bits, 2);
  const digitCount = String(2 ** n - 1).length;
  const digits = Array<number>(digitCount).fill(0);
  const rows: DabbleRow[] = [];
  let corrections = 0;
  const place = (i: number) => PLACE[digitCount - 1 - i]!;
  for (let s = 1; s <= n; s++) {
    const added: number[] = [];
    for (let i = 0; i < digitCount; i++) {
      if (digits[i]! >= 5) {
        digits[i] = digits[i]! + 3;
        added.push(i);
      }
    }
    if (added.length) {
      corrections += added.length;
      rows.push({
        shift: s,
        action: 'add',
        digits: [...digits],
        rest: bits.slice(s - 1),
        added,
        note: `Before shift ${s}: ${added.map((i) => `the ${place(i)} digit was ${digits[i]! - 3} (5 or more), so add 3 → ${nib(digits[i]!)}`).join('; ')}.`,
      });
    }
    // Shift the whole register left by one: each digit's top bit carries into the digit on its left.
    const incoming = Number(bits[s - 1]);
    let carry = incoming;
    for (let i = digitCount - 1; i >= 0; i--) {
      const v = digits[i]! * 2 + carry;
      carry = v >> 4;
      digits[i] = v & 15;
    }
    rows.push({ shift: s, action: 'shift', digits: [...digits], rest: bits.slice(s), added: [], note: `Shift ${s}: everything moves left one place and bit ${incoming} comes in.` });
  }
  const bcd = digits.map(nib).join(' ');
  const answer = `${bits} (${value}) becomes BCD ${bcd} after ${n} shift${n === 1 ? '' : 's'} and ${corrections} add-3 correction${corrections === 1 ? '' : 's'}.`;
  return { input, value, digitCount, rows, corrections, bcd, answer };
}
