/**
 * Memory layout: C struct padding with natural alignment, and the byte order of a multi-byte value.
 *   Struct: each field starts at the next multiple of its alignment (its element size on a typical 64-bit
 *   machine: char 1, short 2, int and float 4, long, double and pointers 8); the struct's alignment is the
 *   largest field alignment and its size is rounded up to it. Ordering fields from the largest alignment
 *   down gives the smallest size.
 *   Byte order: little endian stores the least significant byte at the lowest address, big endian the most
 *   significant.
 * Deterministic, no AI.
 */

export const MEMLAYOUT_LIMITS = { maxFields: 10, maxArray: 64, maxHexDigits: 16 } as const;

export interface MemField {
  name: string;
  /** Type as typed, normalised (e.g. "int", "char[5]", "int*"). */
  type: string;
  /** Size of one element in bytes, which is also its alignment. */
  elem: number;
  count: number;
}

export interface MemLayoutInput {
  fields: MemField[];
  /** Value bytes, most significant first. */
  bytes: number[];
  base: number;
}

export interface MemPlaced {
  field: number;
  offset: number;
  size: number;
  /** Padding bytes inserted before this field. */
  padBefore: number;
}

export interface MemLayoutResult {
  input: MemLayoutInput;
  placed: MemPlaced[];
  /** Padding after the last field so the size is a multiple of the alignment. */
  tail: number;
  align: number;
  size: number;
  data: number;
  padding: number;
  /** Field indices largest alignment first (stable), and the size in that order. */
  bestOrder: number[];
  bestSize: number;
  /** Bytes at base, base + 1, … for each byte order. */
  little: number[];
  big: number[];
  answer: string;
}

const SIZES: Record<string, number> = { char: 1, bool: 1, short: 2, int: 4, float: 4, long: 8, double: 8 };

export const hex2 = (b: number) => b.toString(16).toUpperCase().padStart(2, '0');
export const hexAddr = (a: number) => `0x${a.toString(16).toUpperCase()}`;

export function parseMemLayout(fields: string, value: string, base: string): { values?: MemLayoutInput; error?: string } {
  const L = MEMLAYOUT_LIMITS;
  const decls = fields
    .split(/[;\n]+/)
    .map((d) => d.trim())
    .filter(Boolean);
  if (!decls.length) return { error: 'Enter the struct fields, such as char a; int b; short c.' };
  if (decls.length > L.maxFields) return { error: `Use at most ${L.maxFields} fields.` };
  const out: MemField[] = [];
  for (const d of decls) {
    const m = d.match(/^((?:unsigned\s+|signed\s+)?(?:long\s+long|long\s+double|[a-z]+))(?:\s*(\*)\s*|\s+)([A-Za-z_]\w*)\s*(?:\[\s*(\d+)\s*\])?$/);
    if (!m) return { error: `“${d}” is not a field: write a type and a name, such as int b or char name[8].` };
    let base0 = m[1]!.replace(/^(unsigned|signed)\s+/, '').replace(/\s+/g, ' ');
    if (base0 === 'long long') base0 = 'long';
    if (base0 === 'long double') return { error: 'long double differs between compilers; use double.' };
    const ptr = m[2] === '*';
    if (!ptr && !(base0 in SIZES)) return { error: `“${base0}” is not a known type: use char, short, int, long, float, double or a pointer such as int*.` };
    if (ptr && !(base0 in SIZES) && base0 !== 'void') return { error: `“${base0}” is not a known type: use char, short, int, long, float, double or a pointer such as int*.` };
    const count = m[4] === undefined ? 1 : Number(m[4]);
    if (count < 1 || count > L.maxArray) return { error: `An array has 1 to ${L.maxArray} elements; ${m[3]} has ${count}.` };
    const name = m[3]!;
    if (out.some((f) => f.name === name)) return { error: `The field ${name} appears twice.` };
    const elem = ptr ? 8 : SIZES[base0]!;
    out.push({ name, type: `${base0}${ptr ? '*' : ''}${m[4] === undefined ? '' : `[${count}]`}`, elem, count });
  }
  const v = value.trim().replace(/^0x/i, '');
  if (!/^[0-9a-fA-F]+$/.test(v) || v.length > L.maxHexDigits) return { error: `The value is a hexadecimal number of up to ${L.maxHexDigits} digits, such as 0x12345678.` };
  const width = v.length <= 2 ? 1 : v.length <= 4 ? 2 : v.length <= 8 ? 4 : 8;
  const padded = v.padStart(width * 2, '0');
  const bytes = Array.from({ length: width }, (_, i) => parseInt(padded.slice(2 * i, 2 * i + 2), 16));
  const b = base.trim().replace(/^0x/i, '');
  if (!/^[0-9a-fA-F]{1,8}$/.test(b)) return { error: 'The start address is a hexadecimal number of up to 8 digits, such as 0x1000.' };
  return { values: { fields: out, bytes, base: parseInt(b, 16) } };
}

function layout(fields: MemField[], order: number[]): { placed: MemPlaced[]; tail: number; align: number; size: number } {
  let off = 0;
  const placed: MemPlaced[] = [];
  for (const i of order) {
    const f = fields[i]!;
    const start = Math.ceil(off / f.elem) * f.elem;
    placed.push({ field: i, offset: start, size: f.elem * f.count, padBefore: start - off });
    off = start + f.elem * f.count;
  }
  const align = Math.max(...fields.map((f) => f.elem));
  const size = Math.ceil(off / align) * align;
  return { placed, tail: size - off, align, size };
}

export function solveMemLayout(input: MemLayoutInput): MemLayoutResult {
  const { fields, bytes, base } = input;
  const order = fields.map((_, i) => i);
  const { placed, tail, align, size } = layout(fields, order);
  const data = fields.reduce((s, f) => s + f.elem * f.count, 0);
  const bestOrder = [...order].sort((a, b) => fields[b]!.elem - fields[a]!.elem || a - b);
  const bestSize = layout(fields, bestOrder).size;
  const big = [...bytes];
  const little = [...bytes].reverse();
  const valueHex = `0x${bytes.map(hex2).join('')}`;
  const padding = size - data;
  const sameOrder = bestOrder.every((v, i) => v === i);
  const answer =
    `The struct takes ${size} bytes (${data} of data and ${padding} of padding), aligned to ${align}; ` +
    (bestSize < size ? `ordered largest first it would take ${bestSize}. ` : sameOrder ? 'its fields are already largest first. ' : `reordering cannot make it smaller. `) +
    `${valueHex} at ${hexAddr(base)} is stored ${little.map(hex2).join(' ')} in little endian and ${big.map(hex2).join(' ')} in big endian.`;
  return { input, placed, tail, align, size, data, padding, bestOrder, bestSize, little, big, answer };
}
