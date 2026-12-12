/**
 * Binary codes taught in digital electronics:
 *  - decimal → natural binary → Gray code (gᵢ = bᵢ₊₁ ⊕ bᵢ, the top bit copied),
 *  - Gray → binary (bᵢ = bᵢ₊₁ ⊕ gᵢ, working down from the top bit),
 *  - BCD (8421), excess-3 (BCD + 0011) and the self-complementing 2421 code, digit by digit,
 *  - BCD addition digit by digit, adding 0110 when a digit sum is above 9 or makes a carry.
 * Deterministic, no AI.
 */

export const BINCODE_LIMITS = { maxDecimal: 65535, maxGrayBits: 16, maxBcd: 9999 } as const;

export type BinCodeMode = 'decimal' | 'gray' | 'bcdadd';

export type BinCodeInput = { mode: 'decimal'; n: number } | { mode: 'gray'; gray: string } | { mode: 'bcdadd'; a: number; b: number };

export interface BinCodeXorRow {
  /** Bit index, the top bit first. */
  bit: number;
  text: string;
}

export interface BcdAddColumn {
  /** Decimal place, 0 = units. */
  place: number;
  aDigit: number;
  bDigit: number;
  carryIn: number;
  /** Binary sum of the two nibbles and the carry, 0 to 19. */
  raw: number;
  rawBits: string;
  corrected: boolean;
  /** The 4 bits kept for this digit. */
  digitBits: string;
  carryOut: number;
  note: string;
}

export interface BinCodeResult {
  input: BinCodeInput;
  /** Decimal value shown (the number, the decoded Gray value or the sum). */
  value: number;
  binary: string;
  gray: string;
  xorRows: BinCodeXorRow[];
  bcd: string[];
  xs3: string[];
  aiken: string[];
  columns: BcdAddColumn[];
  corrections: number;
  lines: string[];
  answer: string;
}

const nibble = (d: number) => d.toString(2).padStart(4, '0');
const AIKEN = ['0000', '0001', '0010', '0011', '0100', '1011', '1100', '1101', '1110', '1111'];

/** Natural binary with at least one digit and no leading zeros. */
export function binCodeBinary(n: number): string {
  return n.toString(2);
}

/** Gray code of a bit string of the same width. */
export function binaryToGray(bits: string): string {
  return bits
    .split('')
    .map((b, i) => (i === 0 ? b : String(Number(bits[i - 1]) ^ Number(b))))
    .join('');
}

/** Binary from a Gray bit string of the same width. */
export function grayToBinary(gray: string): string {
  let prev = 0;
  let out = '';
  for (const g of gray) {
    prev ^= Number(g);
    out += String(prev);
  }
  return out;
}

const digitsOf = (n: number) => String(n).split('').map(Number);

export function parseBinCodes(mode: BinCodeMode, aText: string, bText: string): { values?: BinCodeInput; error?: string } {
  const a = aText.trim();
  if (mode === 'gray') {
    const g = a.replace(/\s+/g, '');
    if (!g) return { error: 'Type a Gray code made of 0s and 1s, such as 1101.' };
    if (!/^[01]+$/.test(g)) return { error: 'A Gray code uses only the digits 0 and 1.' };
    if (g.length > BINCODE_LIMITS.maxGrayBits) return { error: `Use at most ${BINCODE_LIMITS.maxGrayBits} bits.` };
    return { values: { mode, gray: g } };
  }
  const whole = (t: string, max: number, name: string): { v?: number; error?: string } => {
    if (!t) return { error: `Type ${name} as a whole number from 0 to ${max}.` };
    if (!/^\d+$/.test(t)) return { error: `${name[0]!.toUpperCase()}${name.slice(1)} must be a whole number from 0 to ${max}, with digits only.` };
    const v = Number(t);
    if (v > max) return { error: `${name[0]!.toUpperCase()}${name.slice(1)} must be at most ${max}.` };
    return { v };
  };
  if (mode === 'decimal') {
    const p = whole(a, BINCODE_LIMITS.maxDecimal, 'the decimal number');
    return p.error ? { error: p.error } : { values: { mode, n: p.v! } };
  }
  const pa = whole(a, BINCODE_LIMITS.maxBcd, 'the first number');
  if (pa.error) return { error: pa.error };
  const pb = whole(bText.trim(), BINCODE_LIMITS.maxBcd, 'the second number');
  if (pb.error) return { error: pb.error };
  return { values: { mode, a: pa.v!, b: pb.v! } };
}

function codesOf(n: number) {
  const ds = digitsOf(n);
  return { bcd: ds.map(nibble), xs3: ds.map((d) => nibble(d + 3)), aiken: ds.map((d) => AIKEN[d]!) };
}

function encodeRows(bits: string): BinCodeXorRow[] {
  const w = bits.length;
  return bits.split('').map((b, i) => {
    const bit = w - 1 - i;
    if (i === 0) return { bit, text: `g${bit} = b${bit} = ${b} (the top bit is copied)` };
    const prev = bits[i - 1]!;
    return { bit, text: `g${bit} = b${bit + 1} ⊕ b${bit} = ${prev} ⊕ ${b} = ${Number(prev) ^ Number(b)}` };
  });
}

function decodeRows(gray: string): BinCodeXorRow[] {
  const w = gray.length;
  const bin = grayToBinary(gray);
  return gray.split('').map((g, i) => {
    const bit = w - 1 - i;
    if (i === 0) return { bit, text: `b${bit} = g${bit} = ${g} (the top bit is copied)` };
    return { bit, text: `b${bit} = b${bit + 1} ⊕ g${bit} = ${bin[i - 1]} ⊕ ${g} = ${bin[i]}` };
  });
}

export function solveBinCodes(input: BinCodeInput): BinCodeResult {
  if (input.mode === 'decimal') {
    const n = input.n;
    const binary = binCodeBinary(n);
    const gray = binaryToGray(binary);
    const c = codesOf(n);
    const lines = [
      `Binary: divide by 2 repeatedly and read the remainders upwards: ${n} = ${binary}₂ (${binary.length} bit${binary.length === 1 ? '' : 's'}).`,
      `Gray: keep the top bit, then XOR each pair of neighbouring binary bits: ${gray}.`,
      `BCD (8421): each decimal digit in 4 bits: ${c.bcd.join(' ')} (${4 * c.bcd.length} bits against ${binary.length} in binary).`,
      `Excess-3: add 3 (0011) to every digit before coding it: ${c.xs3.join(' ')}.`,
      `2421 code: weights 2, 4, 2, 1; digits 5 to 9 start with 1, so each code word's 9s complement is its bitwise NOT: ${c.aiken.join(' ')}.`,
    ];
    return {
      input,
      value: n,
      binary,
      gray,
      xorRows: encodeRows(binary),
      ...c,
      columns: [],
      corrections: 0,
      lines,
      answer: `${n} = binary ${binary}, Gray ${gray}, BCD ${c.bcd.join(' ')}, excess-3 ${c.xs3.join(' ')}`,
    };
  }
  if (input.mode === 'gray') {
    const gray = input.gray;
    const binary = grayToBinary(gray);
    const value = parseInt(binary, 2);
    const c = codesOf(value);
    const lines = [
      `Work down from the top bit: each binary bit is the binary bit above it XOR the Gray bit in the same place.`,
      `Binary ${binary}₂ = ${value} in decimal.`,
      `Check: re-encoding ${binary} gives Gray ${binaryToGray(binary)}.`,
      `In BCD ${value} is ${c.bcd.join(' ')} and in excess-3 ${c.xs3.join(' ')}.`,
    ];
    return { input, value, binary, gray, xorRows: decodeRows(gray), ...c, columns: [], corrections: 0, lines, answer: `Gray ${gray} = binary ${binary} = ${value}` };
  }
  const { a, b } = input;
  const da = digitsOf(a).reverse();
  const db = digitsOf(b).reverse();
  const places = Math.max(da.length, db.length);
  const columns: BcdAddColumn[] = [];
  let carry = 0;
  for (let p = 0; p < places; p++) {
    const x = da[p] ?? 0;
    const y = db[p] ?? 0;
    const raw = x + y + carry;
    const rawBits = raw > 15 ? `1 ${nibble(raw - 16)}` : nibble(raw);
    const corrected = raw > 9;
    const kept = corrected ? (raw + 6) % 16 : raw;
    const carryOut = corrected ? 1 : 0;
    const why = raw > 15 ? `${raw} made a carry out of the nibble` : `${rawBits} is ${raw}, more than 9`;
    const note = corrected
      ? `${nibble(x)} + ${nibble(y)}${carry ? ' + 1' : ''} = ${rawBits}: ${why}, so add 0110 → ${nibble(kept)}, carry 1.`
      : `${nibble(x)} + ${nibble(y)}${carry ? ' + 1' : ''} = ${rawBits} = ${raw}, a valid digit; no correction.`;
    columns.push({ place: p, aDigit: x, bDigit: y, carryIn: carry, raw, rawBits, corrected, digitBits: nibble(kept), carryOut, note });
    carry = carryOut;
  }
  const value = a + b;
  const sumBcd = codesOf(value).bcd;
  const corrections = columns.filter((col) => col.corrected).length;
  const c = codesOf(value);
  const lines = [
    `Write each number in BCD: ${a} = ${codesOf(a).bcd.join(' ')}, ${b} = ${codesOf(b).bcd.join(' ')}.`,
    'Add the 4-bit groups from the units digit leftwards, as ordinary binary, passing each carry on.',
    'A digit sum above 9 (1010 to 1111, or one that carried out of the 4 bits) is not a BCD digit: add 0110 (6) to skip the six unused codes, which also makes the carry into the next digit.',
    `${a} + ${b} = ${value}: BCD ${sumBcd.join(' ')}, with ${corrections} correction${corrections === 1 ? '' : 's'}.`,
  ];
  return {
    input,
    value,
    binary: binCodeBinary(value),
    gray: binaryToGray(binCodeBinary(value)),
    xorRows: [],
    ...c,
    columns,
    corrections,
    lines,
    answer: `${a} + ${b} = ${value}: BCD ${sumBcd.join(' ')} (${corrections} correction${corrections === 1 ? '' : 's'})`,
  };
}
