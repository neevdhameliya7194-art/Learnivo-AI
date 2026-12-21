/**
 * A multi-digit BCD (decimal) adder built from 4-bit binary adders, as in Morris Mano:
 * each digit stage adds the two 4-bit codes and the carry in, giving K Z8 Z4 Z2 Z1. When the
 * result is above 9 the correction C = K + Z8·Z4 + Z8·Z2 is 1; then 0110 is added to bring the
 * digit back into 0–9 and C is the decimal carry into the next stage. Deterministic, no AI.
 */

export const BCD_ADDER_LIMITS = { maxDigits: 6 } as const;

export interface BcdAdderInput {
  a: string;
  b: string;
  carryIn: number;
}

export interface BcdStage {
  /** 0 = units, 1 = tens, … */
  place: number;
  a: number;
  b: number;
  cin: number;
  /** The 5-bit binary sum K Z8 Z4 Z2 Z1 as a number 0–19. */
  raw: number;
  k: number;
  z: [number, number, number, number];
  /** C = K + Z8·Z4 + Z8·Z2. */
  correct: number;
  /** The output digit after any +0110. */
  digit: number;
  cout: number;
  note: string;
}

export interface BcdAdderResult {
  input: BcdAdderInput;
  stages: BcdStage[];
  sum: string;
  corrections: number;
  answer: string;
}

const PLACES = ['units', 'tens', 'hundreds', 'thousands', 'ten-thousands', 'hundred-thousands'];

/** A digit as its 4-bit 8421 code. */
export function bcdNibble(d: number): string {
  return d.toString(2).padStart(4, '0');
}

export function parseBcdAdder(aText: string, bText: string, cinText: string): { values?: BcdAdderInput; error?: string } {
  const a = aText.replace(/[\s,_]/g, '');
  const b = bText.replace(/[\s,_]/g, '');
  for (const [name, v] of [
    ['A', a],
    ['B', b],
  ] as const) {
    if (!v) return { error: `Type the decimal number ${name}, such as 478.` };
    if (!/^\d+$/.test(v)) return { error: `${name} must be a whole decimal number (digits 0 to 9 only).` };
    if (v.length > BCD_ADDER_LIMITS.maxDigits) return { error: `${name} may have at most ${BCD_ADDER_LIMITS.maxDigits} digits.` };
  }
  const c = cinText.trim() || '0';
  if (c !== '0' && c !== '1') return { error: 'The carry into the units stage is 0 or 1.' };
  return { values: { a: a.replace(/^0+(?=\d)/, ''), b: b.replace(/^0+(?=\d)/, ''), carryIn: Number(c) } };
}

export function solveBcdAdder(input: BcdAdderInput): BcdAdderResult {
  const n = Math.max(input.a.length, input.b.length);
  const da = input.a.padStart(n, '0');
  const db = input.b.padStart(n, '0');
  const stages: BcdStage[] = [];
  let carry = input.carryIn;
  for (let place = 0; place < n; place++) {
    const a = Number(da[n - 1 - place]);
    const b = Number(db[n - 1 - place]);
    const raw = a + b + carry;
    const k = raw >> 4;
    const z: [number, number, number, number] = [(raw >> 3) & 1, (raw >> 2) & 1, (raw >> 1) & 1, raw & 1];
    const correct = k | (z[0] & z[1]) | (z[0] & z[2]);
    const digit = correct ? (raw + 6) & 15 : raw;
    const p = PLACES[place]!;
    const kz = `${k}${z.join('')}`;
    const why = [k ? 'K = 1' : '', z[0] & z[1] ? 'Z8·Z4 = 1' : '', z[0] & z[2] ? 'Z8·Z2 = 1' : ''].filter(Boolean).join(' and ');
    const note = correct
      ? `${p}: ${a} + ${b}${carry ? ' + 1' : ''} = ${raw}, binary ${kz}. ${why}, so C = 1: add 0110 to get ${bcdNibble(digit)} (${digit}) and carry 1.`
      : `${p}: ${a} + ${b}${carry ? ' + 1' : ''} = ${raw}, binary ${kz}. C = 0, so ${bcdNibble(digit)} (${digit}) is already a valid digit; carry 0.`;
    stages.push({ place, a, b, cin: carry, raw, k, z, correct, digit, cout: correct, note });
    carry = correct;
  }
  const sum = `${carry ? '1' : ''}${stages.map((s) => s.digit).reverse().join('')}`;
  const corrections = stages.filter((s) => s.correct).length;
  const code = (x: string) => [...x].map((d) => bcdNibble(Number(d))).join(' ');
  const cinText = input.carryIn ? ' + 1' : '';
  const answer = `${input.a} + ${input.b}${cinText} = ${sum}. In BCD: ${code(da)} + ${code(db)}${cinText} = ${carry ? '0001 ' : ''}${code(stages.map((s) => s.digit).reverse().join(''))}. ${corrections} of ${n} digit stage${n === 1 ? '' : 's'} needed the +0110 correction${carry ? ', and the last carry becomes a new digit 1' : ''}.`;
  return { input, stages, sum, corrections, answer };
}
