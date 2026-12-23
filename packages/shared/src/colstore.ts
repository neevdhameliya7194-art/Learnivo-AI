/**
 * Compression of one column in a column store. n values, each w bits wide when stored plainly
 * (whole numbers: 32 bits; text: 8 bits × the longest value).
 *   dictionary: d different values · w + n codes of ⌈log₂ d⌉ bits
 *   run-length: one (value, length) pair per run, w + 16 bits each
 *   frame of reference (numbers): the minimum in w bits + n offsets of ⌈log₂(max − min + 1)⌉ bits
 *   delta (numbers): the first value in w bits + n − 1 signed differences, all as wide as the widest
 * Deterministic, no AI.
 */

export const COL_LIMITS = { values: 60, text: 12, runBits: 16 } as const;

export type ColMethodId = 'plain' | 'dict' | 'rle' | 'for' | 'delta';

export interface ColInput {
  values: string[];
  numeric: boolean;
  sorted: boolean;
}

export interface ColMethod {
  id: ColMethodId;
  name: string;
  bits: number;
  /** What is really stored, in readable form. */
  stored: string;
  working: string;
}

export interface ColResult {
  input: ColInput;
  /** The column in the order in which it is stored. */
  column: string[];
  width: number;
  distinct: string[];
  runs: { value: string; length: number }[];
  methods: ColMethod[];
  /** Sizes with the column in the other order (typed or sorted). */
  other: Partial<Record<ColMethodId, number>>;
  best: ColMethod;
  answer: string;
}

/** Bits for `count` different codes, at least 1. */
export function codeBits(count: number): number {
  let b = 1;
  while (2 ** b < count) b++;
  return b;
}

/** Bits of a two's complement number that can hold every value given. */
export function signedBits(values: number[]): number {
  let b = 1;
  while (values.some((v) => v < -(2 ** (b - 1)) || v > 2 ** (b - 1) - 1)) b++;
  return b;
}

const minus = (v: number | string) => String(v).replace('-', '−');

export function parseColumn(text: string, sorted: boolean): { values?: ColInput; error?: string } {
  const values = text.split(/[\n,;]/).map((v) => v.trim().replace(/−/g, '-')).filter(Boolean);
  if (values.length < 2) return { error: 'Type at least 2 values with commas between them.' };
  if (values.length > COL_LIMITS.values) return { error: `Use at most ${COL_LIMITS.values} values.` };
  const numeric = values.every((v) => /^-?\d+$/.test(v));
  if (numeric) {
    const big = values.find((v) => Number(v) < -(2 ** 31) || Number(v) > 2 ** 31 - 1);
    if (big) return { error: `${minus(big)} does not fit into 32 bits.` };
    return { values: { values: values.map((v) => String(Number(v))), numeric, sorted } };
  }
  const odd = values.find((v) => !/^[\x20-\x7e]+$/.test(v) || v.length > COL_LIMITS.text);
  if (odd) return { error: `"${odd.slice(0, 20)}" is not usable: text values have 1 to ${COL_LIMITS.text} plain letters, digits or signs.` };
  return { values: { values, numeric, sorted } };
}

function encode(column: string[], numeric: boolean): Pick<ColResult, 'width' | 'distinct' | 'runs' | 'methods'> {
  const n = column.length;
  const width = numeric ? 32 : 8 * Math.max(...column.map((v) => v.length));
  const distinct = [...new Set(column)];
  const runs: { value: string; length: number }[] = [];
  for (const value of column) {
    const last = runs.at(-1);
    if (last?.value === value) last.length++;
    else runs.push({ value, length: 1 });
  }
  const d = distinct.length;
  const code = codeBits(d);
  const methods: ColMethod[] = [
    { id: 'plain', name: 'Plain', bits: n * width, stored: column.map(minus).join(', '), working: `${n} values × ${width} bits = ${n * width} bits.` },
    {
      id: 'dict',
      name: 'Dictionary',
      bits: d * width + n * code,
      stored: `Dictionary: ${distinct.map((v, i) => `${i} = ${minus(v)}`).join(', ')}\nCodes: ${column.map((v) => distinct.indexOf(v)).join(' ')}`,
      working: `${d} different value${d === 1 ? '' : 's'} need ${code} bit${code === 1 ? '' : 's'} per code: ${d} × ${width} + ${n} × ${code} = ${d * width + n * code} bits.`,
    },
    {
      id: 'rle',
      name: 'Run-length',
      bits: runs.length * (width + COL_LIMITS.runBits),
      stored: runs.map((r) => `(${minus(r.value)}, ${r.length})`).join(' '),
      working: `${runs.length} run${runs.length === 1 ? '' : 's'} × (${width} + ${COL_LIMITS.runBits}) bits = ${runs.length * (width + COL_LIMITS.runBits)} bits.`,
    },
  ];
  if (numeric) {
    const nums = column.map(Number);
    const min = Math.min(...nums);
    const range = Math.max(...nums) - min;
    const off = codeBits(range + 1);
    methods.push({
      id: 'for',
      name: 'Frame of reference',
      bits: width + n * off,
      stored: `Minimum: ${minus(min)}\nOffsets: ${nums.map((v) => v - min).join(' ')}`,
      working: `Offsets go from 0 to ${range}, so ${off} bit${off === 1 ? '' : 's'} each: ${width} + ${n} × ${off} = ${width + n * off} bits.`,
    });
    const deltas = nums.slice(1).map((v, i) => v - nums[i]!);
    const db = signedBits(deltas);
    methods.push({
      id: 'delta',
      name: 'Delta',
      bits: width + (n - 1) * db,
      stored: `First: ${minus(nums[0]!)}\nDifferences: ${deltas.map((v) => (v > 0 ? `+${v}` : minus(v))).join(' ')}`,
      working: `Differences from ${minus(Math.min(...deltas))} to ${minus(Math.max(...deltas))} need ${db} signed bit${db === 1 ? '' : 's'} each: ${width} + ${n - 1} × ${db} = ${width + (n - 1) * db} bits.`,
    });
  }
  return { width, distinct, runs, methods };
}

export function solveColumn(input: ColInput): ColResult {
  const inOrder = input.values.slice().sort(input.numeric ? (a, b) => Number(a) - Number(b) : (a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const column = input.sorted ? inOrder : input.values;
  const enc = encode(column, input.numeric);
  const other = Object.fromEntries(encode(input.sorted ? input.values : inOrder, input.numeric).methods.map((m) => [m.id, m.bits])) as ColResult['other'];
  const plain = enc.methods[0]!;
  const best = enc.methods.reduce((a, b) => (b.bits < a.bits ? b : a));
  const answer =
    best.id === 'plain'
      ? `Nothing is smaller than the plain column here: ${plain.bits} bits.`
      : `${best.name} is the smallest: ${best.bits} bits instead of ${plain.bits}, ${Number((plain.bits / best.bits).toPrecision(3))} times smaller.`;
  return { input, column, ...enc, other, best, answer };
}
