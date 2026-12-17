/**
 * Wallace tree multiplier lab: the n partial products of two unsigned n-bit numbers reduced by
 * carry-save adders, three rows to two, stage by stage, until two rows are left for one final
 * carry-propagate adder. Counts full and half adders per stage, compares the number of stages with
 * a carry-save array (n − 2 levels), and gives the stage count for wider multipliers.
 * Deterministic, no AI.
 */

export interface WallaceInput {
  bits: number;
  a: number;
  b: number;
}

export interface WallaceParse {
  values?: WallaceInput;
  error?: string;
}

export type WallaceRowKind = 'pp' | 'sum' | 'carry' | 'pass';

export interface WallaceRow {
  value: number;
  /** Lowest and highest column (bit position) the row's wires cover. */
  lo: number;
  hi: number;
  kind: WallaceRowKind;
  label: string;
}

export interface WallaceStage {
  /** Rows after this stage (stage 0: the partial products). */
  rows: WallaceRow[];
  fullAdders: number;
  halfAdders: number;
  note: string;
}

export interface WallaceResult {
  input: WallaceInput;
  product: number;
  stages: WallaceStage[];
  /** Carry-save stages (stages.length − 1). */
  levels: number;
  fullAdders: number;
  halfAdders: number;
  answer: string;
  lines: string[];
}

export const WALLACE_MIN_BITS = 3;
export const WALLACE_MAX_BITS = 8;

/** Most rows that k carry-save stages reduce to two: 2, 3, 4, 6, 9, 13, 19, 28, 42, 63, … */
export function wallaceCapacity(k: number): number {
  let h = 2;
  for (let i = 0; i < k; i++) h = Math.floor((3 * h) / 2);
  return h;
}

/** Carry-save stages needed to reduce `rows` partial products to two. */
export function wallaceLevels(rows: number): number {
  let k = 0;
  while (wallaceCapacity(k) < rows) k++;
  return k;
}

function readNumber(text: string, what: string, bits: number): { v?: number; error?: string } {
  const t = text.trim().replace(/_/g, '');
  if (!t) return { error: `Enter ${what}.` };
  let v: number;
  if (/^0b[01]+$/i.test(t)) v = parseInt(t.slice(2), 2);
  else if (/^\d+$/.test(t)) v = Number(t);
  else return { error: `"${text.trim()}" is not a whole number. Enter ${what} in decimal, or in binary starting 0b.` };
  const max = 2 ** bits - 1;
  if (v > max) return { error: `${what[0]!.toUpperCase()}${what.slice(1)} = ${v} does not fit in ${bits} bits. Use 0 to ${max}.` };
  return { v };
}

export function parseWallace(bitsText: string, aText: string, bText: string): WallaceParse {
  const bt = bitsText.trim();
  if (!bt) return { error: `Enter the width n in bits (${WALLACE_MIN_BITS} to ${WALLACE_MAX_BITS}).` };
  if (!/^\d+$/.test(bt)) return { error: `"${bt}" is not a whole number of bits.` };
  const bits = Number(bt);
  if (bits < WALLACE_MIN_BITS || bits > WALLACE_MAX_BITS) return { error: `Use a width from ${WALLACE_MIN_BITS} to ${WALLACE_MAX_BITS} bits, not ${bits}.` };
  const a = readNumber(aText, 'the multiplicand A', bits);
  if (a.error) return { error: a.error };
  const b = readNumber(bText, 'the multiplier B', bits);
  if (b.error) return { error: b.error };
  return { values: { bits, a: a.v!, b: b.v! } };
}

export function wallaceBin(v: number, lo: number, hi: number): string {
  let s = '';
  for (let col = hi; col >= lo; col--) s += (v >> col) & 1 ? '1' : '0';
  return s;
}

export function solveWallace(input: WallaceInput): WallaceResult {
  const { bits: n, a, b } = input;
  const top = 2 * n - 1;
  let rows: WallaceRow[] = [];
  for (let i = 0; i < n; i++) {
    const bit = (b >> i) & 1;
    rows.push({ value: bit ? a << i : 0, lo: i, hi: i + n - 1, kind: 'pp', label: `PP${i}: A × b${i} (b${i} = ${bit})` });
  }
  const stages: WallaceStage[] = [
    {
      rows,
      fullAdders: 0,
      halfAdders: 0,
      note: `${n} partial products: row i is A shifted left i places when bit i of B is 1, else zeros. ${n * n} AND gates make all ${n * n} bits at once.`,
    },
  ];
  let totalFa = 0;
  let totalHa = 0;
  let s = 0;
  while (rows.length > 2) {
    s++;
    const next: WallaceRow[] = [];
    let fa = 0;
    let ha = 0;
    const groups = Math.floor(rows.length / 3);
    for (let g = 0; g < groups; g++) {
      const [x, y, z] = [rows[3 * g]!, rows[3 * g + 1]!, rows[3 * g + 2]!];
      const lo = Math.min(x.lo, y.lo, z.lo);
      const hi = Math.max(x.hi, y.hi, z.hi);
      let lo2 = -1;
      let hi2 = -1;
      for (let col = lo; col <= hi; col++) {
        const cover = [x, y, z].filter((r) => r.lo <= col && col <= r.hi).length;
        if (cover === 3) fa++;
        if (cover === 2) ha++;
        if (cover >= 2) {
          if (lo2 < 0) lo2 = col;
          hi2 = col;
        }
      }
      const sum = x.value ^ y.value ^ z.value;
      const carry = ((x.value & y.value) | (y.value & z.value) | (x.value & z.value)) << 1;
      next.push({ value: sum, lo, hi, kind: 'sum', label: `S${s}.${g + 1}: sum bits (XOR of three rows)` });
      next.push({ value: carry, lo: lo2 + 1, hi: Math.min(hi2 + 1, top), kind: 'carry', label: `C${s}.${g + 1}: carry bits, one column left` });
    }
    for (let k = 3 * groups; k < rows.length; k++) next.push({ ...rows[k]!, kind: 'pass', label: `${rows[k]!.label.split(':')[0]}: passed down unchanged` });
    const passed = rows.length - 3 * groups;
    totalFa += fa;
    totalHa += ha;
    stages.push({
      rows: next,
      fullAdders: fa,
      halfAdders: ha,
      note: `Stage ${s}: ${rows.length} rows in ${groups} group${groups === 1 ? '' : 's'} of three${passed ? `, ${passed} passed down` : ''}. ${fa} full adder${fa === 1 ? '' : 's'} (columns with three bits) and ${ha} half adder${ha === 1 ? '' : 's'} (columns with two) work in parallel: ${rows.length} rows → ${next.length}.`,
    });
    rows = next;
  }
  const product = a * b;
  const levels = s;
  const [r1, r2] = [rows[0]!, rows[1]!];
  const lines: string[] = [];
  lines.push(`A = ${a} = ${wallaceBin(a, 0, n - 1)}, B = ${b} = ${wallaceBin(b, 0, n - 1)}: ${n} partial products of ${n} bits each, ${n * n} bits in all.`);
  lines.push(
    `Carry-save stages: ${n} rows need ${levels} (k stages handle up to 2, 3, 4, 6, 9, 13, 19, … rows; each stage keeps about two thirds of the rows). ${totalFa} full and ${totalHa} half adders in all.`,
  );
  lines.push(`Final carry-propagate adder: ${wallaceBin(r1.value, 0, top)} + ${wallaceBin(r2.value, 0, top)} = ${wallaceBin(product, 0, top)} = ${product}.`);
  lines.push(`A carry-save array adds one partial product per level, so it needs n − 2 = ${n - 2} level${n - 2 === 1 ? '' : 's'}; the Wallace tree needs ${levels}. Both end with the same ${2 * n}-bit adder.`);
  lines.push(`Stages for wider multipliers: ${[8, 16, 24, 32, 53, 64].map((w) => `${w} bits → ${wallaceLevels(w)}`).join(', ')}. They grow like log₁.₅ n, not like n.`);
  return {
    input,
    product,
    stages,
    levels,
    fullAdders: totalFa,
    halfAdders: totalHa,
    answer: `${a} × ${b} = ${product}: ${n} partial products reduced to two in ${levels} carry-save stage${levels === 1 ? '' : 's'} (${totalFa} full and ${totalHa} half adders), then one ${2 * n}-bit adder.`,
    lines,
  };
}
