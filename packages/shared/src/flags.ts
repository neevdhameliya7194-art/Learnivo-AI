/**
 * Binary addition and subtraction in an n-bit adder, with the carry into every column and the
 * four status flags: carry (C), overflow (V), zero (Z) and negative (N). Says whether the result
 * is right when the bits are read as unsigned numbers and as two's complement numbers.
 * Deterministic, no AI.
 */

export type FlagOp = 'add' | 'sub';
export const FLAG_WIDTHS = [4, 8, 16] as const;
export type FlagWidth = (typeof FLAG_WIDTHS)[number];

export interface FlagsResult {
  bits: FlagWidth;
  op: FlagOp;
  /** Bit patterns as non-negative numbers below 2^bits. */
  a: number;
  b: number;
  /** The second operand as it enters the adder: B for addition, NOT B for subtraction. */
  bIn: number;
  carryIn: 0 | 1;
  result: number;
  /** Carry into each column, most significant first, then the carry out as the first character. */
  carries: string;
  c: 0 | 1;
  v: 0 | 1;
  z: 0 | 1;
  n: 0 | 1;
  aText: string;
  bText: string;
  bInText: string;
  resultText: string;
  operandLines: string[];
  flagLines: { id: 'c' | 'v' | 'z' | 'n'; text: string }[];
  unsignedLine: string;
  signedLine: string;
  unsignedOk: boolean;
  signedOk: boolean;
}

const group = (s: string) => s.replace(/(.{4})(?=.)/g, '$1 ');
export const toBits = (x: number, bits: number) => group(x.toString(2).padStart(bits, '0'));
export const toSigned = (x: number, bits: number) => (x >= 2 ** (bits - 1) ? x - 2 ** bits : x);
const signed = (x: number) => (x < 0 ? `−${-x}` : x > 0 ? `+${x}` : '0');

/** A decimal number (signed or unsigned), a binary pattern like 0b1011 or a hexadecimal one like 0x7F. */
export function parseOperand(text: string, bits: FlagWidth, name: string): { value?: number; error?: string } {
  const t = text.trim().replace(/\s+/g, '').replace('−', '-');
  const max = 2 ** bits;
  if (t === '') return { error: `Type ${name} as a decimal number like 100 or −28, in binary like 0b0110 or in hexadecimal like 0x7F.` };
  const bin = /^0b([01]+)$/i.exec(t);
  if (bin) {
    if (bin[1]!.length > bits) return { error: `${name} has ${bin[1]!.length} bits, but the adder is ${bits} bits wide.` };
    return { value: parseInt(bin[1]!, 2) };
  }
  const hex = /^0x([0-9a-f]+)$/i.exec(t);
  if (hex) {
    const v = parseInt(hex[1]!, 16);
    if (hex[1]!.length > bits / 4 || v >= max) return { error: `${name} does not fit in ${bits} bits (${bits / 4} hexadecimal digit${bits === 4 ? '' : 's'}).` };
    return { value: v };
  }
  if (!/^-?\d{1,6}$/.test(t)) return { error: `"${text.trim()}" is not a number. Type ${name} as a decimal number like 100 or −28, in binary like 0b0110 or in hexadecimal like 0x7F.` };
  const v = Number(t);
  if (v < -max / 2 || v >= max) return { error: `${name} does not fit in ${bits} bits: use ${-max / 2} to ${max - 1}.`.replace(/-(\d)/, '−$1') };
  return { value: v < 0 ? v + max : v };
}

export function solveFlags(bits: FlagWidth, op: FlagOp, a: number, b: number): FlagsResult {
  const max = 2 ** bits;
  const mask = max - 1;
  const bIn = op === 'add' ? b : ~b & mask;
  const carryIn: 0 | 1 = op === 'add' ? 0 : 1;
  let carry: number = carryIn;
  let result = 0;
  // carriesIn[i] is the carry into bit i; index bits is the carry out.
  const carriesIn: number[] = [];
  for (let i = 0; i < bits; i++) {
    carriesIn.push(carry);
    const sum = ((a >> i) & 1) + ((bIn >> i) & 1) + carry;
    result |= (sum & 1) << i;
    carry = sum >> 1;
  }
  carriesIn.push(carry);
  const c = carry as 0 | 1;
  const intoMsb = carriesIn[bits - 1]!;
  const v = (c ^ intoMsb) as 0 | 1;
  const z: 0 | 1 = result === 0 ? 1 : 0;
  const n = ((result >> (bits - 1)) & 1) as 0 | 1;
  const sa = toSigned(a, bits);
  const sb = toSigned(b, bits);
  const sr = toSigned(result, bits);
  const trueUnsigned = op === 'add' ? a + b : a - b;
  const trueSigned = op === 'add' ? sa + sb : sa - sb;
  const unsignedOk = trueUnsigned === result;
  const signedOk = trueSigned === sr;
  const sym = op === 'add' ? '+' : '−';
  const aText = toBits(a, bits);
  const bText = toBits(b, bits);
  const bInText = toBits(bIn, bits);
  const resultText = toBits(result, bits);
  return {
    bits,
    op,
    a,
    b,
    bIn,
    carryIn,
    result,
    carries: carriesIn
      .slice()
      .reverse()
      .join(''),
    c,
    v,
    z,
    n,
    aText,
    bText,
    bInText,
    resultText,
    operandLines: [
      `A = ${aText} (unsigned ${a}, signed ${signed(sa)})`,
      `B = ${bText} (unsigned ${b}, signed ${signed(sb)})`,
      op === 'add' ? 'The adder computes A + B with a carry-in of 0.' : `Subtraction is done by adding the two's complement of B: A + NOT B + 1, with NOT B = ${bInText} and a carry-in of 1.`,
      `Result = ${resultText} (unsigned ${result}, signed ${signed(sr)})`,
    ],
    flagLines: [
      {
        id: 'c',
        text:
          op === 'add'
            ? `C = ${c}: ${c ? 'there is a carry out of the top bit, so the unsigned sum does not fit.' : 'there is no carry out of the top bit.'}`
            : `C = ${c}: ${c ? 'a carry out during subtraction means no borrow was needed (A ≥ B as unsigned numbers).' : 'no carry out during subtraction means a borrow was needed (A < B as unsigned numbers).'}`,
      },
      { id: 'v', text: `V = ${v}: the carry into the top bit is ${intoMsb} and the carry out of it is ${c}; ${v ? 'they differ, so the signed result has overflowed.' : 'they are equal, so there is no signed overflow.'}` },
      { id: 'z', text: `Z = ${z}: the result is ${z ? 'all zeros.' : 'not zero.'}` },
      { id: 'n', text: `N = ${n}: the top bit of the result is ${n}${n ? ', so it is negative when read as a signed number.' : '.'}` },
    ],
    unsignedLine: unsignedOk
      ? `Unsigned: ${a} ${sym} ${b} = ${trueUnsigned}, and the result reads ${result}. Correct.`
      : `Unsigned: ${a} ${sym} ${b} = ${String(trueUnsigned).replace('-', '−')}, which is outside 0 to ${mask}, so the result reads ${result}. Wrong: ${op === 'add' ? 'C = 1 reports it' : 'C = 0 (a borrow) reports it'}.`,
    signedLine: signedOk
      ? `Signed: (${signed(sa)}) ${sym} (${signed(sb)}) = ${signed(trueSigned)}, and the result reads ${signed(sr)}. Correct.`
      : `Signed: (${signed(sa)}) ${sym} (${signed(sb)}) = ${signed(trueSigned)}, which is outside −${max / 2} to +${max / 2 - 1}, so the result reads ${signed(sr)}. Wrong: V = 1 reports it.`,
    unsignedOk,
    signedOk,
  };
}
