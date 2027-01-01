/**
 * LSD radix sort: sort whole numbers one digit at a time, least significant digit first, using a
 * stable counting sort on each digit.
 *   pass p (p = 0 is the units digit): digit = floor(key / base^p) mod base
 *   count[d] = number of keys with digit d; start[d] = count[0] + … + count[d − 1]
 *   each key, taken left to right, goes to position start[digit]++ (so equal digits keep their order)
 * Passes = number of digits of the largest key in the chosen base. Work = passes × (n + base).
 * Deterministic, no AI.
 */

export const RADIXSORT_LIMITS = { maxKeys: 12, maxKey: 9999, minBase: 2, maxBase: 10 } as const;

export interface RadixSortInput {
  keys: number[];
  base: number;
}

export interface RadixSortPass {
  /** 1-based pass number. */
  pass: number;
  /** Place value of the digit used: base^(pass − 1). */
  place: number;
  before: number[];
  digits: number[];
  /** count[d] for d = 0 … base − 1. */
  counts: number[];
  /** First output index (0-based) of each digit. */
  starts: number[];
  /** Keys in each bucket, in arrival order. */
  buckets: number[][];
  after: number[];
  /** Keys that changed position in this pass. */
  moved: number;
  note: string;
}

export interface RadixSortResult {
  input: RadixSortInput;
  passes: RadixSortPass[];
  sorted: number[];
  max: number;
  /** passes × (n + base): keys read plus counters swept, over all passes. */
  work: number;
  answer: string;
}

export function radixPlaceName(pass: number, base: number): string {
  if (base === 10) return ['units', 'tens', 'hundreds', 'thousands'][pass - 1] ?? `${base}^${pass - 1}`;
  return pass === 1 ? 'last' : `${base}^${pass - 1}`;
}

export function parseRadixSort(keysText: string, baseText: string): { values?: RadixSortInput; error?: string } {
  const L = RADIXSORT_LIMITS;
  const base = Number(baseText.trim());
  if (!Number.isInteger(base) || base < L.minBase || base > L.maxBase) return { error: `The base is a whole number from ${L.minBase} to ${L.maxBase}.` };
  const parts = keysText
    .split(/[\s,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length < 2) return { error: 'Type at least two whole numbers to sort, such as 170 45 75 90.' };
  if (parts.length > L.maxKeys) return { error: `Use at most ${L.maxKeys} numbers.` };
  const keys: number[] = [];
  for (const p of parts) {
    if (!/^\d+$/.test(p)) return { error: `"${p}" is not a whole number of 0 or more. Radix sort here takes non-negative whole numbers.` };
    const v = Number(p);
    if (v > L.maxKey) return { error: `Keep every number at ${L.maxKey} or less.` };
    keys.push(v);
  }
  return { values: { keys, base } };
}

export function solveRadixSort(input: RadixSortInput): RadixSortResult {
  const { keys, base } = input;
  const n = keys.length;
  const max = Math.max(...keys);
  const passes: RadixSortPass[] = [];
  let cur = keys.slice();
  let place = 1;
  let pass = 1;
  do {
    const digits = cur.map((k) => Math.floor(k / place) % base);
    const counts = Array.from({ length: base }, () => 0);
    for (const d of digits) counts[d]!++;
    const starts: number[] = [];
    let run = 0;
    for (let d = 0; d < base; d++) {
      starts.push(run);
      run += counts[d]!;
    }
    const buckets: number[][] = Array.from({ length: base }, () => []);
    cur.forEach((k, i) => buckets[digits[i]!]!.push(k));
    const after = buckets.flat();
    const moved = after.filter((k, i) => k !== cur[i]).length;
    const name = radixPlaceName(pass, base);
    const used = counts.map((cnt, d) => (cnt ? `${d}: ${buckets[d]!.join(' ')}` : '')).filter(Boolean);
    const note = `Pass ${pass} sorts by the ${name} digit${base === 10 ? '' : ` (base ${base})`}. Buckets ${used.join(' | ')}. Read the buckets from 0 upwards: ${after.join(' ')}.`;
    passes.push({ pass, place, before: cur, digits, counts, starts, buckets, after, moved, note });
    cur = after;
    place *= base;
    pass++;
  } while (place <= max);
  const work = passes.length * (n + base);
  const answer = `Sorted in ${passes.length} pass${passes.length === 1 ? '' : 'es'}: ${cur.join(' ')}. The largest key, ${max}, has ${passes.length} digit${passes.length === 1 ? '' : 's'} in base ${base}; work = ${passes.length} × (${n} + ${base}) = ${work} steps.`;
  return { input, passes, sorted: cur, max, work, answer };
}
