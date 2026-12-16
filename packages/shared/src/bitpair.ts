/**
 * Bit-pair recoding of the multiplier (radix-4, or modified, Booth). The n-bit two's complement
 * multiplier Q (n even) is read in overlapping groups (q₂ᵢ₊₁, q₂ᵢ, q₂ᵢ₋₁) with q₋₁ = 0; each group
 * gives one digit dᵢ = −2·q₂ᵢ₊₁ + q₂ᵢ + q₂ᵢ₋₁ in {−2, −1, 0, 1, 2}, and Q = Σ dᵢ·4ⁱ. The product
 * is the sum of n/2 partial products dᵢ·M·4ⁱ, each sign-extended to 2n bits, so at most n/2
 * additions instead of up to n. Radix-2 Booth digits (q₋₁ − q₀, …) are given to compare.
 * Deterministic, no AI.
 */

export const BITPAIR_LIMITS = { minBits: 4, maxBits: 16 } as const;

export interface BitPairInput {
  m: number;
  q: number;
  bits: number;
}

export interface BitPairRow {
  i: number;
  /** The three multiplier bits of the group, high to low. */
  group: string;
  digit: number;
  /** "+M", "−2M", "0" … */
  action: string;
  /** dᵢ·M·4ⁱ */
  value: number;
  /** The partial product as a 2n-bit two's complement pattern. */
  binary: string;
  note: string;
}

export interface BitPairResult {
  input: BitPairInput;
  qBits: string;
  mBits: string;
  rows: BitPairRow[];
  /** Radix-2 Booth digits, least significant first. */
  booth2: number[];
  product: number;
  productBits: string;
  nonzero: number;
  nonzeroBooth2: number;
  answer: string;
}

export const showBitPair = (v: number) => (v < 0 ? `−${Math.abs(v)}` : String(v));

/** Two's complement pattern of v in w bits. */
export function bitPairPattern(v: number, w: number): string {
  const mod = 2 ** w;
  return (((v % mod) + mod) % mod).toString(2).padStart(w, '0');
}

export function parseBitPair(mText: string, qText: string, bitsText: string): { values?: BitPairInput; error?: string } {
  const bits = Number(bitsText.trim());
  if (!Number.isInteger(bits) || bits < BITPAIR_LIMITS.minBits || bits > BITPAIR_LIMITS.maxBits || bits % 2) return { error: `Use an even number of bits from ${BITPAIR_LIMITS.minBits} to ${BITPAIR_LIMITS.maxBits}.` };
  const lo = -(2 ** (bits - 1));
  const hi = 2 ** (bits - 1) - 1;
  const read = (t: string, name: string): { v?: number; error?: string } => {
    const s = t.trim().replace(/[−–]/g, '-');
    if (!s) return { error: `Type the ${name}.` };
    if (!/^-?\d+$/.test(s)) return { error: `The ${name} must be a whole number, such as 13 or −6.` };
    const v = Number(s);
    if (v < lo || v > hi) return { error: `With ${bits} bits the ${name} must be from ${showBitPair(lo)} to ${hi}.` };
    return { v };
  };
  const m = read(mText, 'multiplicand');
  if (m.error) return { error: m.error };
  const q = read(qText, 'multiplier');
  if (q.error) return { error: q.error };
  return { values: { m: m.v!, q: q.v!, bits } };
}

const ACTION: Record<number, string> = { [-2]: '−2M', [-1]: '−M', 0: '0', 1: '+M', 2: '+2M' };

export function solveBitPair(input: BitPairInput): BitPairResult {
  const { m, q, bits } = input;
  const qBits = bitPairPattern(q, bits);
  const bit = (k: number) => (k < 0 ? 0 : Number(qBits[bits - 1 - k]));
  const w = 2 * bits;
  const rows: BitPairRow[] = [];
  for (let i = 0; i < bits / 2; i++) {
    const hi = bit(2 * i + 1);
    const mid = bit(2 * i);
    const lo = bit(2 * i - 1);
    const digit = -2 * hi + mid + lo;
    const value = digit * m * 4 ** i;
    const group = `${hi}${mid}${lo}`;
    rows.push({
      i,
      group,
      digit,
      action: ACTION[digit]!,
      value,
      binary: bitPairPattern(value, w),
      note: `Bits q${2 * i + 1} q${2 * i} q${2 * i - 1 < 0 ? '₋₁' : 2 * i - 1} = ${group}: digit −2·${hi} + ${mid} + ${lo} = ${showBitPair(digit)}, so add ${ACTION[digit]}${i === 0 ? '' : ` shifted ${2 * i} places left`} = ${showBitPair(value)}.`,
    });
  }
  const booth2 = Array.from({ length: bits }, (_, k) => bit(k - 1) - bit(k));
  const product = m * q;
  const nonzero = rows.filter((r) => r.digit !== 0).length;
  const nonzeroBooth2 = booth2.filter((d) => d !== 0).length;
  const digits = [...rows].reverse().map((r) => showBitPair(r.digit)).join(', ');
  return {
    input,
    qBits,
    mBits: bitPairPattern(m, bits),
    rows,
    booth2,
    product,
    productBits: bitPairPattern(product, w),
    nonzero,
    nonzeroBooth2,
    answer: `${showBitPair(m)} × ${showBitPair(q)} = ${showBitPair(product)}. The multiplier recodes to the digits ${digits} (most significant first): ${nonzero} nonzero partial product${nonzero === 1 ? '' : 's'}, against ${nonzeroBooth2} in radix-2 Booth.`,
  };
}
