/**
 * IEEE 754 single-precision addition the way the hardware does it:
 *   1. unpack sign, biased exponent and the 24-bit significand (hidden 1 restored);
 *   2. align: shift the smaller significand right by the exponent difference, keeping a guard,
 *      a round and a sticky bit (the sticky bit is the OR of everything shifted further out);
 *   3. add the significands (subtract if the signs differ);
 *   4. normalise: one right shift after a carry out, or left shifts after cancellation;
 *   5. round to nearest, ties to even, and renormalise if rounding carries out.
 * Normal numbers only (no subnormals, infinities or NaN as inputs). Deterministic, no AI.
 */

export const FPADD_LIMITS = { maxNormal: 3.4028234663852886e38, minNormal: 1.1754943508222875e-38 } as const;

export interface FpAddInput {
  a: number;
  b: number;
}

export interface FpUnpacked {
  /** The value actually stored in single precision. */
  value: number;
  bits: string;
  hex: string;
  sign: number;
  /** Biased exponent field, 0 to 255. */
  biased: number;
  /** Unbiased exponent (for zero, 0). */
  exp: number;
  /** 24-bit significand with the hidden 1 (0 for zero). */
  sig: number;
  /** True when the typed decimal number could not be stored exactly. */
  inexact: boolean;
}

export interface FpAddRow {
  label: string;
  /** Significand in binary with the point, then | and the guard, round and sticky bits. */
  sig: string;
  exp: string;
  note: string;
}

export interface FpAddResult {
  input: FpAddInput;
  a: FpUnpacked;
  b: FpUnpacked;
  /** Exponent difference: how far the smaller significand is shifted right. */
  shift: number;
  subtract: boolean;
  rows: FpAddRow[];
  guard: number;
  round: number;
  sticky: number;
  roundedUp: boolean;
  /** True when bits were lost, so the result is not the exact sum. */
  inexact: boolean;
  overflow: boolean;
  underflow: boolean;
  result: FpUnpacked;
  steps: string[];
  answer: string;
}

const view = new DataView(new ArrayBuffer(4));

function bitsOf(f: number): number {
  view.setFloat32(0, f);
  return view.getUint32(0);
}

function fromBits(u: number): number {
  view.setUint32(0, u >>> 0);
  return view.getFloat32(0);
}

/** A number with up to 9 significant figures (enough to tell floats apart), "−" for negatives. */
export function showFloat(x: number): string {
  if (x === Infinity) return '∞';
  if (x === -Infinity) return '−∞';
  if (x === 0) return Object.is(x, -0) ? '−0' : '0';
  const ax = Math.abs(x);
  let s: string;
  if (ax >= 1e7 || ax < 1e-4) {
    const [m, e] = x.toExponential(8).split('e');
    s = `${String(Number(m))} × 10^${Number(e)}`;
  } else s = String(Number(x.toPrecision(9)));
  return s.replace(/-/g, '−');
}

function unpack(x: number, typed: number): FpUnpacked {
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

/** 24-bit significand (plus extra bits) as 1.xxxx…|GRS. */
function sigText(v: number, extra = 3, intBits = 1): string {
  const total = 23 + intBits + extra;
  const s = Math.round(v).toString(2).padStart(total, '0');
  return `${s.slice(0, intBits)}.${s.slice(intBits, intBits + 23)}${extra ? `|${s.slice(intBits + 23)}` : ''}`;
}

export function parseFpAdd(aText: string, bText: string): { values?: FpAddInput; error?: string } {
  const read = (t: string, name: string): { v?: number; error?: string } => {
    const s = t.trim().replace(/−/g, '-').replace(/\s+/g, '');
    if (!s) return { error: `Type the ${name} number.` };
    if (!/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(s)) return { error: `"${t.trim()}" is not a number. Use digits, a point and an optional exponent such as 1.5e3.` };
    const v = Number(s);
    if (!Number.isFinite(v) || Math.abs(Math.fround(v)) > FPADD_LIMITS.maxNormal) return { error: `The ${name} number is too large for single precision (largest about 3.403 × 10^38).` };
    if (v !== 0 && Math.abs(Math.fround(v)) < FPADD_LIMITS.minNormal) return { error: `The ${name} number is too small: normal single-precision numbers start at about 1.175 × 10^−38.` };
    return { v };
  };
  const a = read(aText, 'first');
  if (a.error) return { error: a.error };
  const b = read(bText, 'second');
  if (b.error) return { error: b.error };
  return { values: { a: a.v!, b: b.v! } };
}

export function solveFpAdd(input: FpAddInput): FpAddResult {
  const a = unpack(input.a, input.a);
  const b = unpack(input.b, input.b);
  const steps: string[] = [];
  const rows: FpAddRow[] = [];
  // Put the larger magnitude first.
  const swap = b.sig !== 0 && (a.sig === 0 || b.exp > a.exp || (b.exp === a.exp && b.sig > a.sig));
  const big = swap ? b : a;
  const small = swap ? a : b;
  const subtract = a.sign !== b.sign;
  const shift = small.sig === 0 ? 0 : big.exp - small.exp;
  let guard = 0;
  let round = 0;
  let sticky = 0;
  let roundedUp = false;
  let inexact = false;
  let overflow = false;
  let underflow = false;
  let result: FpUnpacked;
  const eText = (e: number) => `2^${e}`.replace('-', '−');

  rows.push({ label: swap ? 'B (larger)' : 'A', sig: sigText(big.sig * 8), exp: big.sig ? eText(big.exp) : '—', note: 'larger magnitude' });
  rows.push({ label: swap ? 'A' : 'B', sig: sigText(small.sig * 8), exp: small.sig ? eText(small.exp) : '—', note: 'smaller magnitude' });

  if (big.sig === 0) {
    // Both zero.
    const value = a.sign && b.sign ? -0 : 0;
    result = unpack(value, value);
    steps.push('Both numbers are zero, so the sum is zero.');
  } else if (small.sig === 0) {
    result = unpack(big.value, big.value);
    steps.push(`${showFloat(small.value)} is zero, so the sum is the other number unchanged.`);
  } else {
    const A = big.sig * 8;
    const B = small.sig * 8;
    const shifted = shift >= 31 ? 0 : Math.floor(B / 2 ** shift);
    const lost = shift >= 31 ? B : B - shifted * 2 ** shift;
    const Bal = lost > 0 ? shifted | 1 : shifted;
    steps.push(
      shift === 0
        ? `The exponents are equal (${eText(big.exp)}), so no alignment is needed.`
        : `Align: the exponents are ${eText(big.exp)} and ${eText(small.exp)}, so shift the smaller significand right by ${shift} place${shift === 1 ? '' : 's'}${lost > 0 ? '; bits shifted past the round bit are ORed into the sticky bit' : ''}.`,
    );
    rows.push({ label: `>> ${shift}`, sig: sigText(Bal), exp: eText(big.exp), note: 'aligned' });
    let S = subtract ? A - Bal : A + Bal;
    let e = big.exp;
    steps.push(subtract ? `The signs differ, so subtract the significands: ${sigText(A)} − ${sigText(Bal)}.` : `The signs are the same, so add the significands: ${sigText(A)} + ${sigText(Bal)}.`);
    if (S === 0) {
      result = unpack(0, 0);
      rows.push({ label: subtract ? 'A − B' : 'A + B', sig: sigText(0), exp: '—', note: 'zero' });
      steps.push('The significands cancel exactly, so the sum is +0.');
    } else {
      rows.push({ label: subtract ? 'A − B' : 'A + B', sig: S >= 2 ** 27 ? sigText(S, 3, 2) : sigText(S), exp: eText(e), note: subtract ? 'difference' : 'sum' });
      if (S >= 2 ** 27) {
        S = (S >> 1) | (S & 1);
        e += 1;
        steps.push(`The sum carried into a second integer bit, so shift right once and add 1 to the exponent (now ${eText(e)}); the bit shifted out joins the sticky bit.`);
      } else if (S < 2 ** 26) {
        let k = 0;
        while (S < 2 ** 26) {
          S *= 2;
          e -= 1;
          k += 1;
        }
        steps.push(`Leading bits cancelled, so shift left ${k} place${k === 1 ? '' : 's'} and take ${k} from the exponent (now ${eText(e)}).`);
      } else steps.push('The result is already normalised (1.xxx).');
      rows.push({ label: 'Normalised', sig: sigText(S), exp: eText(e), note: 'before rounding' });
      const low = S & 7;
      guard = low >> 2;
      round = (low >> 1) & 1;
      sticky = low & 1;
      let keep = Math.floor(S / 8);
      inexact = low !== 0;
      roundedUp = guard === 1 && (round === 1 || sticky === 1 || (keep & 1) === 1);
      const grs = `${guard}${round}${sticky}`;
      if (!inexact) steps.push('Round: guard, round and sticky are 000, so nothing is lost and the sum is exact.');
      else if (roundedUp) steps.push(`Round to nearest even: GRS = ${grs}${grs === '100' ? ' is exactly halfway and the last kept bit is 1 (odd)' : ' is more than halfway'}, so add 1 to the last kept bit.`);
      else steps.push(`Round to nearest even: GRS = ${grs}${grs === '100' ? ' is exactly halfway and the last kept bit is 0 (even)' : ' is less than halfway'}, so drop them (truncate).`);
      if (roundedUp) keep += 1;
      if (keep === 2 ** 24) {
        keep = 2 ** 23;
        e += 1;
        steps.push(`Rounding carried out of the significand, so shift right once more (exponent now ${eText(e)}).`);
      }
      rows.push({ label: 'Rounded', sig: sigText(keep, 0), exp: eText(e), note: roundedUp ? 'rounded up' : inexact ? 'truncated' : 'exact' });
      if (e > 127) {
        overflow = true;
        const value = big.sign ? -Infinity : Infinity;
        result = unpack(value, value);
        steps.push(`The exponent ${e} is above 127, the largest allowed: overflow, so the result is ${showFloat(value)}.`);
      } else if (e < -126) {
        underflow = true;
        const value = Math.fround(a.value + b.value);
        result = unpack(value, value);
        steps.push(`The exponent ${e} is below −126: the result is too small for a normal number. Hardware would store it as a subnormal (${showFloat(value)}); this lab does not show subnormal rounding.`);
      } else {
        const u = (big.sign << 31) | ((e + 127) << 23) | (keep - 2 ** 23);
        const value = fromBits(u);
        result = unpack(value, value);
        steps.push(`Pack: sign ${big.sign}, biased exponent ${String(e).replace('-', '−')} + 127 = ${e + 127} = ${(e + 127).toString(2).padStart(8, '0')}, fraction = the 23 bits after the point.`);
      }
    }
  }
  const showB = b.value < 0 || Object.is(b.value, -0) ? `(${showFloat(b.value)})` : showFloat(b.value);
  const answer = `${showFloat(a.value)} + ${showB} = ${showFloat(result.value)} in single precision (${result.hex})${overflow ? ': overflow' : underflow ? ': underflow' : inexact ? ', rounded' : ', exact'}.`;
  return { input, a, b, shift, subtract, rows, guard, round, sticky, roundedUp, inexact, overflow, underflow, result, steps, answer };
}
