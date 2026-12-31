/**
 * Residue number system: a number is kept as its remainders by pairwise coprime moduli, so each
 * small channel adds, subtracts or multiplies on its own with no carry between channels. The
 * Chinese remainder theorem turns the remainders back into a number from 0 to M − 1.
 * Deterministic, no AI.
 */

export type ResNumOp = '+' | '−' | '×';

export interface ResNumInput {
  moduli: number[];
  a: number;
  b: number;
  op: ResNumOp;
}

export interface ResNumChannel {
  m: number;
  /** Bits needed for a remainder 0 to m − 1. */
  bits: number;
  ra: number;
  rb: number;
  rc: number;
  /** M ÷ m, its inverse modulo m, and rc × both. */
  part: number;
  inverse: number;
  term: number;
}

export interface ResNumResult {
  input: ResNumInput;
  range: number;
  channels: ResNumChannel[];
  /** Sum of the CRT terms, and the number read back. */
  sum: number;
  back: number;
  /** The ordinary result, and whether it fits in 0 to M − 1. */
  exact: number;
  fits: boolean;
  answer: string;
}

export const RESNUM_EXAMPLES: { label: string; moduli: string; a: string; b: string; op: ResNumOp }[] = [
  { label: 'Multiply', moduli: '3 5 7', a: '8', b: '12', op: '×' },
  { label: 'Add', moduli: '7 8 9', a: '123', b: '200', op: '+' },
  { label: 'Too big for the range', moduli: '3 5 7', a: '11', b: '13', op: '×' },
];

export function resnumGcd(a: number, b: number): number {
  return b === 0 ? a : resnumGcd(b, a % b);
}

export function parseResNum(moduliText: string, aText: string, bText: string, op: ResNumOp): { values?: ResNumInput; error?: string } {
  const parts = moduliText.split(/[\s,]+/).filter(Boolean);
  const moduli = parts.map((p) => (/^\d+$/.test(p) ? Number(p) : NaN));
  if (moduli.length < 2 || moduli.length > 5) return { error: 'Type 2 to 5 moduli, such as 3 5 7.' };
  if (moduli.some((m) => !(m >= 2 && m <= 64))) return { error: 'Each modulus is a whole number from 2 to 64.' };
  for (let i = 0; i < moduli.length; i++)
    for (let j = i + 1; j < moduli.length; j++) {
      const g = resnumGcd(moduli[i]!, moduli[j]!);
      if (g > 1) return { error: `${moduli[i]} and ${moduli[j]} share the factor ${g}. No two moduli may have a common factor.` };
    }
  const range = moduli.reduce((p, m) => p * m, 1);
  const whole = (s: string) => (/^\d{1,10}$/.test(s.trim()) ? Number(s) : NaN);
  const a = whole(aText);
  const b = whole(bText);
  if (!(a < range)) return { error: `A is a whole number from 0 to ${range - 1}, the range of these moduli.` };
  if (!(b < range)) return { error: `B is a whole number from 0 to ${range - 1}, the range of these moduli.` };
  return { values: { moduli, a, b, op } };
}

export function solveResNum(input: ResNumInput): ResNumResult {
  const { moduli, a, b, op } = input;
  const range = moduli.reduce((p, m) => p * m, 1);
  const apply = (x: number, y: number) => (op === '+' ? x + y : op === '−' ? x - y : x * y);
  const channels = moduli.map((m): ResNumChannel => {
    const ra = a % m;
    const rb = b % m;
    const rc = ((apply(ra, rb) % m) + m) % m;
    const part = range / m;
    let inverse = 1;
    while ((part * inverse) % m !== 1) inverse++;
    return { m, bits: Math.ceil(Math.log2(m)), ra, rb, rc, part, inverse, term: rc * part * inverse };
  });
  const sum = channels.reduce((s, c) => s + c.term, 0);
  const back = sum % range;
  const exact = apply(a, b);
  const fits = exact >= 0 && exact < range;
  const show = String(exact).replace('-', '−');
  const digits = `(${channels.map((c) => c.rc).join(', ')})`;
  const answer = fits
    ? `${a} ${op} ${b} has the remainders ${digits}, which read back as ${back}.`
    : `Wrong answer: ${a} ${op} ${b} = ${show} is outside 0 to ${range - 1}, so the remainders ${digits} read back as ${back}.`;
  return { input, range, channels, sum, back, exact, fits, answer };
}
