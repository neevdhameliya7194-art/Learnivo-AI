/**
 * External merge sort of a file too big for memory, as taught in database courses.
 * With B buffer pages and a file of N pages:
 *  - pass 0 reads B pages at a time, sorts them in memory and writes ⌈N / B⌉ sorted runs;
 *  - every later pass merges up to B − 1 runs at a time (one input buffer per run, one output
 *    buffer), so the number of runs shrinks by a factor of B − 1 each pass.
 * Passes = 1 + ⌈log_{B−1} ⌈N / B⌉⌉ and, since every pass reads and writes every page, the cost is
 * 2N × passes page I/Os. Two modes: "keys" sorts the student's own keys (records per page given)
 * so every run can be seen; "file" works out the counts for a large file. Deterministic, no AI.
 */

export const EXTSORT_LIMITS = { maxKeys: 48, maxRecordsPerPage: 4, maxBuffers: 1000, maxPages: 1_000_000_000 } as const;

export type ExtSortMode = 'keys' | 'file';

export interface ExtSortInput {
  mode: ExtSortMode;
  buffers: number;
  /** File size in pages (derived from the keys in "keys" mode). */
  pages: number;
  keys: number[];
  perPage: number;
}

export interface ExtSortPass {
  pass: number;
  /** Runs after this pass. */
  runs: number;
  /** Pages in each run (all but the last are equal in pass 0). Only listed for small files. */
  runPages: number[];
  /** "keys" mode: every run as pages of keys. */
  runKeys: number[][][];
  /** How many runs each merge in this pass takes (pass 0: pages per run). */
  fanIn: number;
  note: string;
}

export interface ExtSortResult {
  input: ExtSortInput;
  passes: ExtSortPass[];
  passCount: number;
  formulaPasses: number;
  io: number;
  /** The largest file (pages) this many buffers can sort in two passes: B(B − 1). */
  twoPassLimit: number;
  sorted: number[];
  steps: string[];
  answer: string;
}

export const EXTSORT_EXAMPLES = [
  { label: 'My keys (B = 3)', mode: 'keys' as ExtSortMode, buffers: '3', pages: '', keys: '44 12 7 89 23 5 61 38 17 70 2 55 94 31 66 9 48 20', perPage: '2' },
  { label: '108 pages, B = 5', mode: 'file' as ExtSortMode, buffers: '5', pages: '108', keys: '', perPage: '2' },
  { label: '1,000,000 pages, B = 1000', mode: 'file' as ExtSortMode, buffers: '1000', pages: '1000000', keys: '', perPage: '2' },
];

const whole = (t: string) => (/^\d+$/.test(t.trim().replace(/[,_\s]/g, '')) ? Number(t.trim().replace(/[,_\s]/g, '')) : NaN);

export function parseExtSort(mode: string, buffersText: string, pagesText: string, keysText: string, perPageText: string): { values?: ExtSortInput; error?: string } {
  if (mode !== 'keys' && mode !== 'file') return { error: 'Choose "my keys" or "big file".' };
  const buffers = whole(buffersText);
  if (!Number.isInteger(buffers) || buffers < 3 || buffers > EXTSORT_LIMITS.maxBuffers) return { error: `Buffer pages B must be a whole number from 3 to ${EXTSORT_LIMITS.maxBuffers} (a merge needs at least two input buffers and one output buffer).` };
  if (mode === 'file') {
    const pages = whole(pagesText);
    if (!Number.isInteger(pages) || pages < 1 || pages > EXTSORT_LIMITS.maxPages) return { error: 'The file size N must be a whole number of pages from 1 to 1,000,000,000.' };
    return { values: { mode, buffers, pages, keys: [], perPage: 1 } };
  }
  const perPage = whole(perPageText);
  if (!Number.isInteger(perPage) || perPage < 1 || perPage > EXTSORT_LIMITS.maxRecordsPerPage) return { error: `Records per page must be a whole number from 1 to ${EXTSORT_LIMITS.maxRecordsPerPage}.` };
  const tokens = keysText.split(/[\s,;]+/).filter(Boolean);
  if (!tokens.length) return { error: 'Type some keys to sort, such as 44 12 7 89.' };
  if (tokens.length > EXTSORT_LIMITS.maxKeys) return { error: `Use at most ${EXTSORT_LIMITS.maxKeys} keys.` };
  const keys: number[] = [];
  for (const t of tokens) {
    const v = /^[-−]?\d{1,4}$/.test(t) ? Number(t.replace('−', '-')) : NaN;
    if (!Number.isInteger(v)) return { error: `"${t}" is not a whole number from −9999 to 9999.` };
    keys.push(v);
  }
  return { values: { mode, buffers, pages: Math.ceil(keys.length / perPage), keys, perPage } };
}

const pagesOf = (keys: number[], per: number) => Array.from({ length: Math.ceil(keys.length / per) }, (_, i) => keys.slice(i * per, i * per + per));

/** Merge sorted runs (k-way): the smallest front key goes out first. */
function mergeRuns(runs: number[][]): number[] {
  const at = runs.map(() => 0);
  const out: number[] = [];
  for (;;) {
    let best = -1;
    for (let r = 0; r < runs.length; r++) if (at[r]! < runs[r]!.length && (best < 0 || runs[r]![at[r]!]! < runs[best]![at[best]!]!)) best = r;
    if (best < 0) return out;
    out.push(runs[best]![at[best]!]!);
    at[best]! += 1;
  }
}

/** 1 + ⌈log_{B−1} ⌈N / B⌉⌉, by repeated division (no floating-point logarithms). */
export function extSortPassFormula(pages: number, buffers: number): number {
  let runs = Math.ceil(pages / buffers);
  let passes = 1;
  while (runs > 1) {
    runs = Math.ceil(runs / (buffers - 1));
    passes += 1;
  }
  return passes;
}

const fmt = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const sub = (n: number) => String(n).replace(/\d/g, (d) => String.fromCharCode(0x2080 + Number(d)));

/** A key as shown, with a proper minus sign. */
export function showExtKey(k: number): string {
  return k < 0 ? `−${-k}` : String(k);
}
const s = (n: number, one: string, many: string) => `${fmt(n)} ${n === 1 ? one : many}`;

export function solveExtSort(input: ExtSortInput): ExtSortResult {
  const { buffers: B, pages: N, mode } = input;
  const listRuns = N <= 200;
  const passes: ExtSortPass[] = [];
  // Pass 0.
  let runs = Math.ceil(N / B);
  let runPages = listRuns ? Array.from({ length: runs }, (_, i) => Math.min(B, N - i * B)) : [];
  let runKeys: number[][][] = [];
  let flat: number[][] = [];
  if (mode === 'keys') {
    const per = input.perPage * B;
    flat = Array.from({ length: runs }, (_, i) => [...input.keys.slice(i * per, i * per + per)].sort((a, b) => a - b));
    runKeys = flat.map((r) => pagesOf(r, input.perPage));
  }
  passes.push({
    pass: 0,
    runs,
    runPages,
    runKeys,
    fanIn: B,
    note: `Pass 0: read ${fmt(B)} pages at a time, sort them in memory and write ${s(runs, 'sorted run', 'sorted runs')}${runs > 1 && N % B ? ` (${fmt(runs - 1)} of ${fmt(B)} pages and 1 of ${N % B})` : runs > 1 ? ` of ${fmt(B)} pages each` : ''}: ⌈${fmt(N)} / ${fmt(B)}⌉ = ${fmt(runs)}.`,
  });
  while (runs > 1) {
    const k = B - 1;
    const next = Math.ceil(runs / k);
    if (listRuns) {
      const merged: number[] = [];
      for (let i = 0; i < next; i++) merged.push(runPages.slice(i * k, i * k + k).reduce((a, b) => a + b, 0));
      runPages = merged;
    }
    if (mode === 'keys') {
      const merged: number[][] = [];
      for (let i = 0; i < next; i++) merged.push(mergeRuns(flat.slice(i * k, i * k + k)));
      flat = merged;
      runKeys = flat.map((r) => pagesOf(r, input.perPage));
    }
    const p = passes.length;
    const lastGroup = runs - (next - 1) * k;
    passes.push({
      pass: p,
      runs: next,
      runPages: listRuns ? [...runPages] : [],
      runKeys: mode === 'keys' ? runKeys : [],
      fanIn: Math.min(k, runs),
      note: `Pass ${p}: merge up to ${fmt(k)} runs at a time (${fmt(k)} input buffers and 1 output buffer): ${fmt(runs)} runs → ${s(next, 'run', 'runs')}: ⌈${fmt(runs)} / ${fmt(k)}⌉ = ${fmt(next)}${next > 1 && lastGroup < k ? `; the last merge takes only ${lastGroup}` : ''}.`,
    });
    runs = next;
  }
  const passCount = passes.length;
  const formulaPasses = extSortPassFormula(N, B);
  const io = 2 * N * passCount;
  const twoPassLimit = B * (B - 1);
  const sorted = mode === 'keys' ? [...input.keys].sort((a, b) => a - b) : [];
  const steps = [
    ...passes.map((p) => p.note),
    `Passes = 1 + ⌈log${sub(B - 1)} ⌈N / B⌉⌉ = 1 + ${passCount - 1} = ${passCount}.`,
    `Every pass reads and writes all ${fmt(N)} pages: cost = 2 × ${fmt(N)} × ${passCount} = ${fmt(io)} page I/Os.`,
    `With ${fmt(B)} buffer pages, files of up to B(B − 1) = ${fmt(twoPassLimit)} pages sort in two passes.`,
  ];
  const answer = `${s(N, 'page', 'pages')} with ${fmt(B)} buffer pages: ${s(Math.ceil(N / B), 'run', 'runs')} after pass 0, ${s(passCount, 'pass', 'passes')} in all, ${fmt(io)} page I/Os.`;
  return { input, passes, passCount, formulaPasses, io, twoPassLimit, sorted, steps, answer };
}
