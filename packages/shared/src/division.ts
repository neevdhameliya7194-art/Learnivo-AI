/**
 * Binary division of unsigned numbers as a processor does it, by the restoring and the
 * non-restoring method: the accumulator A, the quotient register Q and the divisor M after
 * every shift, subtraction and restore. Deterministic, no AI.
 */

export type DivMethod = 'restoring' | 'nonrestoring';
export const DIV_METHODS: { id: DivMethod; name: string }[] = [
  { id: 'restoring', name: 'Restoring' },
  { id: 'nonrestoring', name: 'Non-restoring' },
];

export const DIV_MAX_BITS = 8;

export interface DivInput {
  dividend: number;
  divisor: number;
  /** Width of Q and M; A has one more bit for the sign. */
  bits: number;
  method: DivMethod;
}

export interface DivRow {
  /** Cycle number, or 0 for the start and the final correction. */
  cycle: number;
  action: string;
  a: string;
  q: string;
}

export interface DivResult {
  input: DivInput;
  /** M in `bits + 1` bits, as it is added to A. */
  m: string;
  rows: DivRow[];
  quotient: number;
  remainder: number;
  /** A then Q at the end. */
  finalBits: string;
  /** How many times A had to be restored (restoring) or corrected at the end (non-restoring). */
  restores: number;
  answer: string;
  result: string;
  check: string;
}

const bitLength = (v: number) => Math.max(1, v.toString(2).length);

/** `width` bits of a value, two's complement for a negative one. */
const bin = (v: number, width: number) => (((v % 2 ** width) + 2 ** width) % 2 ** width).toString(2).padStart(width, '0');

export function parseDivision(dividendText: string, divisorText: string, bitsText: string, method: DivMethod): { values?: DivInput; error?: string } {
  const max = 2 ** DIV_MAX_BITS - 1;
  const whole = (text: string, name: string): number | string => {
    const t = text.trim();
    if (t === '') return `Type the ${name}.`;
    if (!/^\d+$/.test(t)) return `${name.charAt(0).toUpperCase() + name.slice(1)}: "${t}" is not a whole number of 0 or more.`;
    const v = Number(t);
    if (v > max) return `${name.charAt(0).toUpperCase() + name.slice(1)} must be ${max} or less (${DIV_MAX_BITS} bits).`;
    return v;
  };
  const dividend = whole(dividendText, 'dividend');
  if (typeof dividend === 'string') return { error: dividend };
  const divisor = whole(divisorText, 'divisor');
  if (typeof divisor === 'string') return { error: divisor };
  if (divisor === 0) return { error: 'The divisor cannot be 0.' };
  const need = Math.max(bitLength(dividend), bitLength(divisor));
  let bits = need;
  const b = bitsText.trim();
  if (b !== '') {
    if (!/^\d+$/.test(b)) return { error: `Bits: "${b}" is not a whole number.` };
    bits = Number(b);
    if (bits > DIV_MAX_BITS) return { error: `Use ${DIV_MAX_BITS} bits or fewer.` };
    if (bits < need) return { error: `These numbers need at least ${need} bits.` };
  }
  return { values: { dividend, divisor, bits, method } };
}

export function solveDivision(input: DivInput): DivResult {
  const { dividend, divisor, bits, method } = input;
  const wide = bits + 1;
  let a = 0;
  let q = dividend;
  let restores = 0;
  const rows: DivRow[] = [{ cycle: 0, action: 'Start', a: bin(a, wide), q: bin(q, bits) }];
  const top = () => Math.floor(q / 2 ** (bits - 1)) % 2;
  for (let cycle = 1; cycle <= bits; cycle++) {
    const wasNegative = a < 0;
    a = a * 2 + top();
    q = (q * 2) % 2 ** bits;
    rows.push({ cycle, action: 'Shift A and Q left', a: bin(a, wide), q: `${bin(q, bits).slice(0, -1)}_` });
    if (method === 'restoring' || !wasNegative) {
      a -= divisor;
      rows.push({ cycle, action: 'A = A − M', a: bin(a, wide), q: `${bin(q, bits).slice(0, -1)}_` });
    } else {
      a += divisor;
      rows.push({ cycle, action: 'A was negative, so A = A + M', a: bin(a, wide), q: `${bin(q, bits).slice(0, -1)}_` });
    }
    if (a < 0) {
      if (method === 'restoring') {
        a += divisor;
        restores++;
        rows.push({ cycle, action: 'A is negative: Q₀ = 0, restore A = A + M', a: bin(a, wide), q: bin(q, bits) });
      } else {
        rows.push({ cycle, action: 'A is negative: Q₀ = 0', a: bin(a, wide), q: bin(q, bits) });
      }
    } else {
      q += 1;
      rows.push({ cycle, action: 'A is not negative: Q₀ = 1', a: bin(a, wide), q: bin(q, bits) });
    }
  }
  if (a < 0) {
    a += divisor;
    restores++;
    rows.push({ cycle: 0, action: 'A is negative at the end: correct it with A = A + M', a: bin(a, wide), q: bin(q, bits) });
  }
  return {
    input,
    m: bin(divisor, wide),
    rows,
    quotient: q,
    remainder: a,
    finalBits: bin(a, wide) + bin(q, bits),
    restores,
    answer: `${dividend} ÷ ${divisor} = ${q} remainder ${a}`,
    result: `Quotient in Q = ${bin(q, bits)} = ${q}; remainder in A = ${bin(a, wide)} = ${a}`,
    check: `Check: ${q} × ${divisor} + ${a} = ${q * divisor + a}`,
  };
}
