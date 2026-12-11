/**
 * Cost of the join algorithms of a query processor, counted in block transfers: nested-loop,
 * block nested-loop, indexed nested-loop, sort-merge and hash join of r ⋈ s, with r as the
 * outer (probe) relation and s as the inner (build) relation, for a given number of memory
 * buffer blocks M. Follows the usual textbook formulas; seeks, writing the result and
 * partially filled blocks are not counted. Deterministic, no AI.
 */

export type JcAlgo = 'nlj' | 'bnlj' | 'inlj' | 'smj' | 'hj';
export const JC_ALGOS: { id: JcAlgo; name: string }[] = [
  { id: 'nlj', name: 'Nested-loop join' },
  { id: 'bnlj', name: 'Block nested-loop join' },
  { id: 'inlj', name: 'Indexed nested-loop join' },
  { id: 'smj', name: 'Sort-merge join' },
  { id: 'hj', name: 'Hash join' },
];
export const JC_LIMITS = { maxTuples: 1e9, maxBlocks: 1e8, maxBuffers: 1e7, maxHeight: 10 } as const;

export interface JcInput {
  /** Tuples and blocks of the outer relation r. */
  nr: number;
  br: number;
  /** Tuples and blocks of the inner relation s. */
  ns: number;
  bs: number;
  /** Memory buffer blocks available. */
  m: number;
  /** Height of the B+-tree index on the join attribute of s. */
  h: number;
}

export interface JcRow {
  id: JcAlgo;
  name: string;
  cost: number;
  formula: string;
}

export interface JcResult {
  input: JcInput;
  rows: JcRow[];
  best: JcAlgo;
  /** Nested-loop and block nested-loop with the roles of r and s swapped. */
  swapped: { nlj: number; bnlj: number };
  /** Hash join details. */
  partitions: number;
  recursive: boolean;
  /** Sort-merge details: merge passes needed to sort r and s. */
  passesR: number;
  passesS: number;
  answer: string;
  lines: string[];
}

export const showJc = (x: number): string => (Number.isFinite(x) ? x.toLocaleString('en-US') : '—');

const num = (text: string) => {
  const t = text.trim().replace(/,/g, '').replace(/_/g, '');
  return /^\d+$/.test(t) ? Number(t) : NaN;
};

export function parseJoinCost(nr: string, br: string, ns: string, bs: string, m: string, h: string): { values?: JcInput; error?: string } {
  const fields: [string, string, number, number][] = [
    [nr, 'the tuples of r', 1, JC_LIMITS.maxTuples],
    [br, 'the blocks of r', 1, JC_LIMITS.maxBlocks],
    [ns, 'the tuples of s', 1, JC_LIMITS.maxTuples],
    [bs, 'the blocks of s', 1, JC_LIMITS.maxBlocks],
    [m, 'the memory buffer blocks M', 3, JC_LIMITS.maxBuffers],
    [h, 'the index height', 1, JC_LIMITS.maxHeight],
  ];
  const v: number[] = [];
  for (const [text, what, lo, hi] of fields) {
    if (text.trim() === '') return { error: `Type ${what}.` };
    const x = num(text);
    if (Number.isNaN(x)) return { error: `"${text.trim()}" is not a whole number (${what}).` };
    if (x < lo) return { error: lo === 3 ? 'A join needs at least 3 buffer blocks: one for r, one for s and one for the output.' : `${what[0]!.toUpperCase()}${what.slice(1)} must be at least ${lo}.` };
    if (x > hi) return { error: `Use at most ${showJc(hi)} for ${what}.` };
    v.push(x);
  }
  const [nrV, brV, nsV, bsV, mV, hV] = v as [number, number, number, number, number, number];
  if (brV > nrV) return { error: 'r has more blocks than tuples; every block holds at least one tuple.' };
  if (bsV > nsV) return { error: 's has more blocks than tuples; every block holds at least one tuple.' };
  return { values: { nr: nrV, br: brV, ns: nsV, bs: bsV, m: mV, h: hV } };
}

/** ⌈log_base(x)⌉ for x ≥ 1, computed exactly by repeated multiplication. */
function ceilLog(base: number, x: number): number {
  let k = 0;
  let p = 1;
  while (p < x) {
    p *= base;
    k++;
  }
  return k;
}

/** External sort-merge passes over the runs of a relation of b blocks with M buffers. */
export function mergePasses(b: number, m: number): number {
  return ceilLog(m - 1, Math.ceil(b / m));
}

function nlj(nOuter: number, bOuter: number, bInner: number) {
  return nOuter * bInner + bOuter;
}
function bnlj(bOuter: number, bInner: number, m: number) {
  return Math.min(bOuter, bInner) <= m - 2 ? bOuter + bInner : Math.ceil(bOuter / (m - 2)) * bInner + bOuter;
}

export function solveJoinCost(input: JcInput): JcResult {
  const { nr, br, ns, bs, m, h } = input;
  const s = showJc;
  const rows: JcRow[] = [];
  rows.push({ id: 'nlj', name: 'Nested-loop join', cost: nlj(nr, br, bs), formula: `n_r × b_s + b_r = ${s(nr)} × ${s(bs)} + ${s(br)}` });
  const fits = Math.min(br, bs) <= m - 2;
  const chunks = Math.ceil(br / (m - 2));
  rows.push({
    id: 'bnlj',
    name: 'Block nested-loop join',
    cost: bnlj(br, bs, m),
    formula: fits ? `the smaller relation fits in M − 2 = ${s(m - 2)} blocks, so b_r + b_s = ${s(br)} + ${s(bs)}` : `⌈b_r/(M − 2)⌉ × b_s + b_r = ⌈${s(br)}/${s(m - 2)}⌉ × ${s(bs)} + ${s(br)} = ${s(chunks)} × ${s(bs)} + ${s(br)}`,
  });
  rows.push({ id: 'inlj', name: 'Indexed nested-loop join', cost: br + nr * (h + 1), formula: `b_r + n_r × (h + 1) = ${s(br)} + ${s(nr)} × ${h + 1}` });
  const passesR = mergePasses(br, m);
  const passesS = mergePasses(bs, m);
  const sortR = br * (2 * passesR + 1);
  const sortS = bs * (2 * passesS + 1);
  rows.push({
    id: 'smj',
    name: 'Sort-merge join',
    cost: sortR + sortS + br + bs,
    formula: `sort r: b_r(2⌈log_(M−1)(b_r/M)⌉ + 1) = ${s(br)} × ${2 * passesR + 1} = ${s(sortR)}; sort s: ${s(bs)} × ${2 * passesS + 1} = ${s(sortS)}; the merge reads b_r + b_s = ${s(br + bs)}; total ${s(sortR)} + ${s(sortS)} + ${s(br + bs)}`,
  });
  const partitions = Math.ceil(bs / m);
  const inMemory = bs <= m - 2;
  const recursive = !inMemory && partitions > m - 1;
  const levels = recursive ? Math.max(1, Math.ceil(Math.log(bs) / Math.log(m - 1) - 1 - 1e-12)) : 1;
  const hj = inMemory ? br + bs : recursive ? 2 * (br + bs) * levels + br + bs : 3 * (br + bs);
  rows.push({
    id: 'hj',
    name: 'Hash join',
    cost: hj,
    formula: inMemory
      ? `s fits in M − 2 = ${s(m - 2)} blocks, so build one in-memory hash table: b_r + b_s = ${s(br)} + ${s(bs)}`
      : recursive
        ? `n_h = ⌈b_s/M⌉ = ${s(partitions)} partitions is more than M − 1 = ${s(m - 1)}, so partition recursively: 2(b_r + b_s)⌈log_(M−1)(b_s) − 1⌉ + b_r + b_s = 2 × ${s(br + bs)} × ${levels} + ${s(br + bs)}`
        : `n_h = ⌈b_s/M⌉ = ${s(partitions)} partitions (at most M − 1 = ${s(m - 1)}): 3(b_r + b_s) = 3 × ${s(br + bs)}`,
  });
  const best = rows.reduce((a, b) => (b.cost < a.cost ? b : a));
  const swapped = { nlj: nlj(ns, bs, br), bnlj: bnlj(bs, br, m) };
  const lines = [
    `r (outer, probe): n_r = ${s(nr)} tuples in b_r = ${s(br)} blocks. s (inner, build): n_s = ${s(ns)} tuples in b_s = ${s(bs)} blocks. M = ${s(m)} buffer blocks; B+-tree on s of height ${h}.`,
    ...rows.map((r) => `${r.name}: ${r.formula} = ${s(r.cost)} block transfers`),
    `With s as the outer relation instead: nested-loop ${s(swapped.nlj)}, block nested-loop ${s(swapped.bnlj)}. ${swapped.bnlj < rows[1]!.cost ? 'Block nested-loop is cheaper with the smaller relation outside.' : swapped.bnlj > rows[1]!.cost ? 'Keeping r outside is cheaper for block nested-loop.' : 'Block nested-loop costs the same either way.'}`,
  ];
  return {
    input,
    rows,
    best: best.id,
    swapped,
    partitions,
    recursive,
    passesR,
    passesS,
    answer: `Cheapest: ${best.name.toLowerCase()}, ${s(best.cost)} block transfers`,
    lines,
  };
}
