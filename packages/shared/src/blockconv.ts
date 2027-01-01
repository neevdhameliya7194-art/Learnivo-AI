/**
 * Filtering a long signal in blocks with circular convolution of length N (in practice done by FFT).
 * h has M values, so each block gives L = N − M + 1 new results.
 * Overlap-add: L new input values, zeros behind them; the M − 1 results at the end are added to the
 * beginning of the next block. Overlap-save: the last M − 1 input values are used again in front of L
 * new ones; the first M − 1 results are wrong (they wrapped round) and are thrown away.
 * The circular convolutions are done directly, from their definition. Deterministic, no AI.
 */

export const BLOCK_LIMITS = { x: 24, h: 6, n: 16 } as const;

export type BlockConvMethod = 'add' | 'save';

export interface BlockConvInput {
  x: number[];
  h: number[];
  n: number;
  method: BlockConvMethod;
}

export interface BlockConvStep {
  /** Index in x of the first value of the block; negative when overlap-save starts with zeros. */
  start: number;
  block: number[];
  /** Circular convolution of the block with h. */
  out: number[];
  /** Index in y where out[0] belongs. */
  at: number;
  /** y after this block; null where nothing has been written. */
  y: (number | null)[];
  /** Results before this index are final. */
  ready: number;
  note: string;
}

export interface BlockConvResult {
  input: BlockConvInput;
  m: number;
  fresh: number;
  steps: BlockConvStep[];
  y: number[];
  answer: string;
}

export const showBlock = (v: number): string => String(Number(v.toFixed(3)) + 0).replace('-', '−');

export function circular(a: number[], h: number[]): number[] {
  const n = a.length;
  return a.map((_, k) => h.reduce((s, v, j) => s + v * a[(((k - j) % n) + n) % n]!, 0));
}

/** Real multiplications for each output value: directly, and with FFT blocks of N (N a power of two). */
export function blockCost(m: number, n: number): { direct: number; blocks: number } {
  return { direct: m, blocks: (4 * (n * Math.log2(n) + n)) / (n - m + 1) };
}

export function solveBlockConv(input: BlockConvInput): BlockConvResult {
  const { x, h, n, method } = input;
  const m = h.length;
  const fresh = n - m + 1;
  const total = x.length + m - 1;
  const steps: BlockConvStep[] = [];
  let y: (number | null)[] = Array(total).fill(null);
  const span = (a: number, b: number) => (a === b ? `y[${a}]` : `y[${a}] to y[${b}]`);
  // Overlap-save must go on until all results are out; overlap-add ends with the input.
  const count = Math.ceil((method === 'add' ? x.length : total) / fresh);
  for (let b = 0; b < count; b++) {
    const first = b * fresh;
    const start = method === 'add' ? first : first - (m - 1);
    const block = Array.from({ length: n }, (_, i) => (method === 'add' && i >= fresh ? 0 : (x[start + i] ?? 0)));
    const out = circular(block, h);
    y = y.slice();
    let note: string;
    if (method === 'add') {
      out.forEach((v, i) => {
        if (first + i < total) y[first + i] = (y[first + i] ?? 0) + v;
      });
      const lap = m > 1 && b > 0 ? ` ${span(first, Math.min(total, first + m - 1) - 1)} ${m === 2 ? 'gets' : 'get'} the end of block ${b} added.` : '';
      note = `Block ${b + 1}: ${fresh} new value${fresh === 1 ? '' : 's'} and ${m - 1} zero${m === 2 ? '' : 's'}.${lap} ${b === count - 1 ? 'All results are final.' : `${span(first, first + fresh - 1)} ${fresh === 1 ? 'is' : 'are'} final.`}`;
    } else {
      for (let i = m - 1; i < n; i++) if (start + i < total) y[start + i] = out[i]!;
      const old = m === 1 ? 'nothing is used again' : b === 0 ? `${m - 1} zero${m === 2 ? '' : 's'} in front` : `the last ${m === 2 ? 'value is' : `${m - 1} values are`} used again`;
      note = `Block ${b + 1}: ${old}, then ${fresh} new value${fresh === 1 ? '' : 's'}. ${m === 1 ? 'No result is thrown away' : m === 2 ? 'The first result is thrown away' : `The first ${m - 1} results are thrown away`}; the others are ${span(first, Math.min(total, first + fresh) - 1)}.`;
    }
    steps.push({ start, block, out, at: start, y, ready: b === count - 1 ? total : first + fresh, note });
  }
  const done = y.map((v) => v ?? 0);
  const answer = `${count} block${count === 1 ? '' : 's'} of ${n} give the ${total} results, ${fresh} new one${fresh === 1 ? '' : 's'} from each block.`;
  return { input, m, fresh, steps, y: done, answer };
}

function values(text: string, name: string, max: number): { v?: number[]; error?: string } {
  const parts = text.replaceAll('−', '-').split(/[\s,;]+/).filter(Boolean);
  if (!parts.length) return { error: `Type the values of ${name}.` };
  if (parts.length > max) return { error: `Use at most ${max} values for ${name}.` };
  const v = parts.map((p) => (/^-?\d*\.?\d+$/.test(p) ? Number(p) : NaN));
  const bad = v.findIndex((a) => !(Math.abs(a) <= 99));
  if (bad >= 0) return { error: `“${parts[bad]}” in ${name} is not a number from −99 to 99.` };
  return { v };
}

export function parseBlockConv(t: { x: string; h: string; n: string; method: BlockConvMethod }): { values?: BlockConvInput; error?: string } {
  const x = values(t.x, 'x', BLOCK_LIMITS.x);
  if (!x.v) return { error: x.error };
  const h = values(t.h, 'h', BLOCK_LIMITS.h);
  if (!h.v) return { error: h.error };
  const n = /^\d{1,3}$/.test(t.n.trim()) ? Number(t.n) : NaN;
  if (!(n >= 1 && n <= BLOCK_LIMITS.n)) return { error: `The block length N must be a whole number from 1 to ${BLOCK_LIMITS.n}.` };
  if (n < h.v.length) return { error: `N must be at least ${h.v.length}, the length of h. Otherwise no result is right.` };
  return { values: { x: x.v, h: h.v, n, method: t.method } };
}
