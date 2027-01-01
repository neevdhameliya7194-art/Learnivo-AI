/**
 * An n-bit magnitude comparator (1 to 16 bits) for unsigned or two's-complement numbers.
 *  - xᵢ = AᵢBᵢ + Aᵢ′Bᵢ′ (XNOR) is 1 when bit i of A and B agree;
 *  - (A = B) = x₍ₙ₋₁₎ … x₁x₀;
 *  - (A > B) = Aₙ₋₁Bₙ₋₁′ + xₙ₋₁Aₙ₋₂Bₙ₋₂′ + … + xₙ₋₁…x₁A₀B₀′, and (A < B) likewise with A′B;
 *  - signed: the sign bits have the opposite weight, so the top term swaps (Aₙ₋₁′Bₙ₋₁ for A > B).
 * For more than 4 bits it also shows a cascade of 4-bit comparators (7485 style), least
 * significant chip first, each chip's three outputs feeding the next chip's cascade inputs.
 * Deterministic, no AI.
 */

export const MAGCOMP_LIMITS = { maxBits: 16 } as const;

export interface MagCompInput {
  a: string;
  b: string;
  signed: boolean;
}

export interface MagCompTerm {
  /** The bit whose AᵢBᵢ′ (or Aᵢ′Bᵢ) factor ends the term. */
  bit: number;
  text: string;
  value: 0 | 1;
}

export interface MagCompStage {
  /** Bits covered, high to low. */
  hi: number;
  lo: number;
  a: string;
  b: string;
  /** Outputs of this chip: A > B, A = B, A < B for all bits from hi down to 0. */
  g: 0 | 1;
  e: 0 | 1;
  l: 0 | 1;
  note: string;
}

export interface MagCompResult {
  input: MagCompInput;
  n: number;
  /** xᵢ by bit index (0 = least significant). */
  x: (0 | 1)[];
  greater: MagCompTerm[];
  less: MagCompTerm[];
  g: 0 | 1;
  e: 0 | 1;
  l: 0 | 1;
  /** Bit that decides, or −1 when A = B. */
  decider: number;
  aValue: number;
  bValue: number;
  stages: MagCompStage[];
  answer: string;
}

const SUB = '₀₁₂₃₄₅₆₇₈₉';
const sub = (i: number) =>
  String(i)
    .split('')
    .map((d) => SUB[Number(d)])
    .join('');

const minus = (v: number) => String(v).replace('-', '−');

export function magValue(bits: string, signed: boolean): number {
  const u = parseInt(bits, 2);
  return signed && bits[0] === '1' ? u - 2 ** bits.length : u;
}

export function parseMagComp(aText: string, bText: string, signed: boolean): { values?: MagCompInput; error?: string } {
  const a = aText.replace(/\s+/g, '');
  const b = bText.replace(/\s+/g, '');
  if (!a || !b) return { error: 'Type both A and B in binary, such as 1011.' };
  if (!/^[01]+$/.test(a)) return { error: 'A must be binary: only 0s and 1s.' };
  if (!/^[01]+$/.test(b)) return { error: 'B must be binary: only 0s and 1s.' };
  if (a.length !== b.length) return { error: `A has ${a.length} bits and B has ${b.length}. Give both the same number of bits.` };
  if (a.length > MAGCOMP_LIMITS.maxBits) return { error: `Use at most ${MAGCOMP_LIMITS.maxBits} bits.` };
  if (signed && a.length < 2) return { error: 'A signed number needs at least 2 bits: a sign bit and a value bit.' };
  return { values: { a, b, signed } };
}

function compare(a: string, b: string, signed: boolean): { g: 0 | 1; e: 0 | 1; l: 0 | 1; decider: number } {
  const n = a.length;
  for (let k = 0; k < n; k++) {
    if (a[k] !== b[k]) {
      let aBig = a[k] === '1';
      if (signed && k === 0) aBig = !aBig;
      return { g: aBig ? 1 : 0, e: 0, l: aBig ? 0 : 1, decider: n - 1 - k };
    }
  }
  return { g: 0, e: 1, l: 0, decider: -1 };
}

export function solveMagComp(input: MagCompInput): MagCompResult {
  const { a, b, signed } = input;
  const n = a.length;
  const A = (i: number) => Number(a[n - 1 - i]);
  const B = (i: number) => Number(b[n - 1 - i]);
  const x = Array.from({ length: n }, (_, i) => (A(i) === B(i) ? 1 : 0) as 0 | 1);
  const greater: MagCompTerm[] = [];
  const less: MagCompTerm[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const prefix = Array.from({ length: n - 1 - i }, (_, j) => n - 1 - j);
    const px = prefix.map((j) => `x${sub(j)}`).join('');
    const allEq = prefix.every((j) => x[j] === 1);
    const flip = signed && i === n - 1;
    const gText = flip ? `A${sub(i)}′B${sub(i)}` : `A${sub(i)}B${sub(i)}′`;
    const lText = flip ? `A${sub(i)}B${sub(i)}′` : `A${sub(i)}′B${sub(i)}`;
    const gBit = flip ? !A(i) && B(i) : A(i) && !B(i);
    const lBit = flip ? A(i) && !B(i) : !A(i) && B(i);
    greater.push({ bit: i, text: px + gText, value: allEq && gBit ? 1 : 0 });
    less.push({ bit: i, text: px + lText, value: allEq && lBit ? 1 : 0 });
  }
  const g = greater.some((t) => t.value) ? 1 : 0;
  const l = less.some((t) => t.value) ? 1 : 0;
  const e = x.every((v) => v === 1) ? 1 : 0;
  const { decider } = compare(a, b, signed);
  const aValue = magValue(a, signed);
  const bValue = magValue(b, signed);
  // Cascade of 4-bit chips, least significant first; the first chip's cascade inputs are (0, 1, 0).
  const stages: MagCompStage[] = [];
  if (n > 4) {
    let cg: 0 | 1 = 0;
    let ce: 0 | 1 = 1;
    let cl: 0 | 1 = 0;
    for (let lo = 0; lo < n; lo += 4) {
      const hi = Math.min(n - 1, lo + 3);
      const sa = a.slice(n - 1 - hi, n - lo);
      const sb = b.slice(n - 1 - hi, n - lo);
      const top = hi === n - 1;
      const c = compare(sa, sb, signed && top);
      const inputs = `cascade in (A>B, A=B, A<B) = (${cg}, ${ce}, ${cl})`;
      let note: string;
      if (c.e) note = `Bits ${hi}–${lo} are equal (${sa} = ${sb}), so the chip passes on its ${inputs}.`;
      else note = `Bits ${hi}–${lo} differ (${sa} vs ${sb}${signed && top ? ', top bit is the sign' : ''}): this chip decides A ${c.g ? '>' : '<'} B and ignores its ${inputs}.`;
      if (!c.e) [cg, ce, cl] = [c.g, 0, c.l];
      stages.push({ hi, lo, a: sa, b: sb, g: cg, e: ce, l: cl, note });
    }
  }
  const rel = g ? '>' : l ? '<' : '=';
  const kind = signed ? 'signed' : 'unsigned';
  const answer =
    decider < 0
      ? `A = B: every bit agrees, so all ${n} of x${sub(n - 1)}…x${sub(0)} are 1 (both ${minus(aValue)} ${kind}).`
      : `A ${rel} B (${minus(aValue)} ${rel} ${minus(bValue)} ${kind}): the first difference from the left is bit ${decider}, where A has ${A(decider)} and B has ${B(decider)}${signed && decider === n - 1 ? ', and in the sign bit 1 means negative' : ''}.`;
  return { input, n, x, greater, less, g, e, l, decider, aValue, bValue, stages, answer };
}
