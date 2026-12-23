/**
 * IEEE 754 single-precision multiplication the way the hardware does it:
 *   1. sign = sign A XOR sign B;
 *   2. exponent: add the biased exponents and subtract the bias 127 once;
 *   3. multiply the two 24-bit significands (hidden 1 restored) into a 48-bit product, which lies in [1, 4);
 *   4. normalise: if the product is 2 or more, shift right once and add 1 to the exponent;
 *   5. round to 24 bits, to nearest with ties to even, using a guard, a round and a sticky bit;
 *      renormalise if rounding carries out;
 *   6. check for overflow (biased exponent 255 or more gives ∞) and underflow.
 * Normal numbers only as inputs; a zero operand gives a signed zero. Deterministic, no AI.
 */
import { showFloat } from './fpadd';

export const FPMUL_LIMITS = { maxNormal: 3.4028234663852886e38, minNormal: 1.1754943508222875e-38 } as const;

export interface FpMulInput {
  a: number;
  b: number;
}

export interface FpMulOperand {
  value: number;
  bits: string;
  hex: string;
  sign: number;
  biased: number;
  exp: number;
  /** 24-bit significand with the hidden 1 (0 for zero). */
  sig: number;
  inexact: boolean;
}

export interface FpMulRow {
  label: string;
  value: string;
  note: string;
}

export interface FpMulResult {
  input: FpMulInput;
  a: FpMulOperand;
  b: FpMulOperand;
  sign: number;
  /** ea + eb − 127 before normalising. */
  biasedSum: number;
  /** 48-bit product of the significands, in binary (2 integer bits, then 46 fraction bits). */
  product: string;
  normShift: 0 | 1;
  guard: number;
  round: number;
  sticky: number;
  roundedUp: boolean;
  inexact: boolean;
  overflow: boolean;
  underflow: boolean;
  zero: boolean;
  result: FpMulOperand;
  rows: FpMulRow[];
  answer: string;
}

const view = new DataView(new ArrayBuffer(4));
const bitsOf = (f: number) => {
  view.setFloat32(0, f);
  return view.getUint32(0);
};

function operand(x: number, typed: number): FpMulOperand {
  const value = Math.fround(x);
  const u = bitsOf(value);
  const sign = u >>> 31;
  const biased = (u >>> 23) & 0xff;
  const frac = u & 0x7fffff;
  const zero = biased === 0 && frac === 0;
  const bits = u.toString(2).padStart(32, '0');
  return {
    value,
    bits: `${bits[0]} ${bits.slice(1, 9)} ${bits.slice(9)}`,
    hex: `0x${u.toString(16).toUpperCase().padStart(8, '0')}`,
    sign,
    biased,
    exp: zero ? 0 : biased - 127,
    sig: zero ? 0 : frac + 2 ** 23,
    inexact: value !== typed,
  };
}

const sig24 = (s: number) => {
  const b = s.toString(2).padStart(24, '0');
  return `${b[0]}.${b.slice(1)}`;
};
const pow = (e: number) => `2^${String(e).replace('-', '−')}`;

export function parseFpMul(aText: string, bText: string): { values?: FpMulInput; error?: string } {
  const read = (t: string, name: string): { v?: number; error?: string } => {
    const s = t.trim().replace(/−/g, '-').replace(/\s+/g, '');
    if (!s) return { error: `Type the ${name} number.` };
    if (!/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(s)) return { error: `"${t.trim()}" is not a number. Use digits, a point and an optional exponent such as 1.5e3.` };
    const v = Number(s);
    if (!Number.isFinite(v) || Math.abs(Math.fround(v)) > FPMUL_LIMITS.maxNormal) return { error: `The ${name} number is too large for single precision (largest about 3.403 × 10^38).` };
    if (v !== 0 && Math.abs(Math.fround(v)) < FPMUL_LIMITS.minNormal) return { error: `The ${name} number is too small: normal single-precision numbers start at about 1.175 × 10^−38.` };
    return { v };
  };
  const a = read(aText, 'first');
  if (a.error) return { error: a.error };
  const b = read(bText, 'second');
  if (b.error) return { error: b.error };
  return { values: { a: a.v!, b: b.v! } };
}

export function solveFpMul(input: FpMulInput): FpMulResult {
  const a = operand(input.a, input.a);
  const b = operand(input.b, input.b);
  const sign = a.sign ^ b.sign;
  const rows: FpMulRow[] = [];
  const base = { input, a, b, sign };
  const stored = (o: FpMulOperand, name: string) => (o.inexact ? ` ${name} ${showFloat(input[name === 'A' ? 'a' : 'b'])} cannot be stored exactly; the nearest float is ${showFloat(o.value)}.` : '');
  rows.push({ label: 'Sign', value: `${a.sign} XOR ${b.sign} = ${sign}`, note: `The product is ${sign ? 'negative' : 'positive'}.` });

  if (a.sig === 0 || b.sig === 0) {
    const value = sign ? -0 : 0;
    const result = operand(value, value);
    rows.push({ label: 'Zero', value: '0', note: 'One operand is zero, so the product is a zero with the sign above; nothing else is computed.' });
    return { ...base, biasedSum: 0, product: '0', normShift: 0, guard: 0, round: 0, sticky: 0, roundedUp: false, inexact: false, overflow: false, underflow: false, zero: true, result, rows, answer: `${showFloat(a.value)} × ${showFloat(b.value)} = ${showFloat(value)}: a zero operand gives a signed zero. Stored as ${result.hex}.` };
  }

  const biasedSum = a.biased + b.biased - 127;
  rows.push({ label: 'Exponent', value: `${a.biased} + ${b.biased} − 127 = ${biasedSum}`, note: `Both fields carry the bias 127, so it is subtracted once: ${pow(a.exp)} × ${pow(b.exp)} = ${pow(biasedSum - 127)}.` });

  const P = BigInt(a.sig) * BigInt(b.sig); // < 2^48
  const pBits = P.toString(2).padStart(48, '0');
  const product = `${pBits.slice(0, 2)}.${pBits.slice(2)}`;
  rows.push({ label: 'Significands', value: `${sig24(a.sig)} × ${sig24(b.sig)}`, note: 'Multiply the 24-bit significands with the hidden 1 put back: the 48-bit product lies between 1 and 4.' });
  rows.push({ label: 'Product', value: product, note: `${pBits[0] === '1' ? 'The product is 2 or more.' : 'The product is between 1 and 2.'}` });

  const normShift: 0 | 1 = pBits[0] === '1' ? 1 : 0;
  let exp = biasedSum + normShift;
  // Keep 24 bits starting at the leading 1; everything after is used for rounding.
  const lead = normShift ? 0 : 1;
  const keep = pBits.slice(lead, lead + 24);
  const rest = pBits.slice(lead + 24);
  const guard = Number(rest[0]);
  const round = Number(rest[1]);
  const sticky = rest.slice(2).includes('1') ? 1 : 0;
  rows.push({
    label: 'Normalise',
    value: `${keep[0]}.${keep.slice(1)}|${guard}${round}${sticky}`,
    note: normShift ? `Shift right once to get 1.xxx and add 1 to the exponent: ${biasedSum} + 1 = ${exp}.` : `Already in the form 1.xxx; the exponent stays ${exp}.`,
  });

  let s = parseInt(keep, 2);
  const lsb = s & 1;
  const roundedUp = guard === 1 && (round === 1 || sticky === 1 || lsb === 1);
  const inexact = guard === 1 || round === 1 || sticky === 1;
  let note: string;
  if (!inexact) note = 'Guard, round and sticky are all 0: the product fits in 24 bits exactly.';
  else if (!guard) note = `Guard bit 0: less than half a unit in the last place is cut off, so round down (truncate).`;
  else if (round || sticky) note = 'Guard 1 with round or sticky 1: more than half, so round up.';
  else note = `Exactly half way (guard 1, round and sticky 0): ties go to even, and the last bit is ${lsb}, so round ${lsb ? 'up' : 'down'}.`;
  if (roundedUp) {
    s += 1;
    if (s === 2 ** 24) {
      s = 2 ** 23;
      exp += 1;
      note += ` Rounding carried out to 10.000…, so shift right once more: exponent ${exp}.`;
    }
  }
  rows.push({ label: 'Round', value: sig24(s), note });

  const overflow = exp >= 255;
  const underflow = exp <= 0;
  let value: number;
  if (overflow) value = sign ? -Infinity : Infinity;
  else if (underflow) value = Math.fround(a.value * b.value);
  else value = (sign ? -1 : 1) * s * 2 ** (exp - 127 - 23);
  const result = operand(value, value);
  rows.push({
    label: 'Result',
    value: overflow ? (sign ? '−∞' : '∞') : `${sign} ${exp.toString(2).padStart(8, '0')} ${(s - 2 ** 23).toString(2).padStart(23, '0')}`,
    note: overflow ? `Biased exponent ${exp} does not fit in 8 bits (255 is kept for ∞ and NaN): overflow to ${sign ? '−' : ''}∞.` : underflow ? `Biased exponent ${exp} is below 1: the product underflows. Hardware gives a subnormal number or zero, which this lab does not work through.` : `Pack sign ${sign}, exponent ${exp} and the 23 bits after the point: ${result.hex}.`,
  });

  const head = `${showFloat(a.value)} × ${showFloat(b.value)} = ${showFloat(value)}`;
  const tail = overflow
    ? ': the product is too large for single precision, so it overflows to infinity.'
    : underflow
      ? ': the product is smaller than the smallest normal number (underflow).'
      : inexact
        ? `, rounded ${roundedUp ? 'up' : 'down'}: the exact product needs more than 24 significant bits. Stored as ${result.hex}.`
        : ` exactly. Stored as ${result.hex}.`;
  return { ...base, biasedSum, product, normShift, guard, round, sticky, roundedUp, inexact, overflow, underflow, zero: false, result, rows, answer: `${head}${tail}${stored(a, 'A')}${stored(b, 'B')}` };
}
