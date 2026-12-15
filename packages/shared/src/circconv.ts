/**
 * N-point circular convolution of two finite sequences that start at n = 0.
 *   Both are padded with zeros to N samples; y[n] = Σₖ x[k]·h[(n − k) mod N] for n = 0 … N − 1,
 *   which is the circulant matrix of h times the column x.
 *   The linear convolution has L + M − 1 samples; the circular result is the linear one with every
 *   sample at n ≥ N wrapped back onto n mod N (time aliasing), so the two agree when N ≥ L + M − 1.
 * Deterministic, no AI.
 */

export const CIRCCONV_LIMITS = { maxLength: 12, maxN: 24, maxAbs: 1000 } as const;

export interface CircConvInput {
  x: number[];
  h: number[];
  N: number;
}

export interface CircConvWrap {
  /** Index in the linear result (n ≥ N). */
  from: number;
  /** Where it lands in the circular result (from mod N). */
  to: number;
  value: number;
}

export interface CircConvResult {
  input: CircConvInput;
  /** x padded to N. */
  xp: number[];
  /** h padded to N. */
  hp: number[];
  /** Circulant matrix: row n is h[(n − k) mod N] for k = 0 … N − 1. */
  matrix: number[][];
  /** Circular convolution, N samples. */
  y: number[];
  /** Linear convolution, L + M − 1 samples. */
  linear: number[];
  /** L + M − 1. */
  linearLength: number;
  /** True when N ≥ L + M − 1, so y equals the linear result padded with zeros. */
  equal: boolean;
  wraps: CircConvWrap[];
  /** The product terms for each output sample, as text. */
  terms: string[];
  answer: string;
}

export function fmtCircConv(v: number): string {
  if (v === 0 || Object.is(v, -0)) return '0';
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

const list = (v: number[]) => `{${v.map(fmtCircConv).join(', ')}}`;

function parseSeq(text: string, name: string): { values?: number[]; error?: string } {
  const L = CIRCCONV_LIMITS;
  const parts = text
    .replace(/[{}[\]]/g, ' ')
    .replace(/−/g, '-')
    .split(/[\s,]+/)
    .filter(Boolean);
  const bad = `Type ${name} as 1 to ${L.maxLength} numbers separated by spaces or commas, each between −${L.maxAbs} and ${L.maxAbs}.`;
  if (parts.length === 0 || parts.length > L.maxLength) return { error: bad };
  const values: number[] = [];
  for (const p of parts) {
    if (!/^-?(\d+(\.\d*)?|\.\d+)$/.test(p)) return { error: bad };
    const v = Number(p);
    if (Math.abs(v) > L.maxAbs) return { error: bad };
    values.push(v === 0 ? 0 : v);
  }
  return { values };
}

export function parseCircConv(xText: string, hText: string, nText: string): { values?: CircConvInput; error?: string } {
  const px = parseSeq(xText, 'x[n]');
  if (!px.values) return { error: px.error };
  const ph = parseSeq(hText, 'h[n]');
  if (!ph.values) return { error: ph.error };
  const x = px.values;
  const h = ph.values;
  const least = Math.max(x.length, h.length);
  const t = nText.trim();
  if (!/^\d+$/.test(t) || Number(t) < least || Number(t) > CIRCCONV_LIMITS.maxN) {
    return { error: `N is a whole number from ${least} (the longer sequence) to ${CIRCCONV_LIMITS.maxN}.` };
  }
  return { values: { x, h, N: Number(t) } };
}

export function linearConvolution(x: number[], h: number[]): number[] {
  const y = new Array<number>(x.length + h.length - 1).fill(0);
  x.forEach((a, i) => h.forEach((b, j) => (y[i + j] = y[i + j]! + a * b)));
  return y;
}

export function solveCircConv(input: CircConvInput): CircConvResult {
  const { x, h, N } = input;
  const f = fmtCircConv;
  const pad = (v: number[]) => Array.from({ length: N }, (_, k) => v[k] ?? 0);
  const xp = pad(x);
  const hp = pad(h);
  const mod = (a: number) => ((a % N) + N) % N;
  const matrix = Array.from({ length: N }, (_, n) => Array.from({ length: N }, (_, k) => hp[mod(n - k)]!));
  const y = matrix.map((row) => row.reduce((s, v, k) => s + v * xp[k]!, 0));
  const terms = matrix.map((row, n) => {
    const g = (v: number) => (v < 0 ? `(${f(v)})` : f(v));
    const parts = row.map((v, k) => (v !== 0 && xp[k] !== 0 ? `${g(xp[k]!)}×${g(v)}` : '')).filter(Boolean);
    return parts.length ? `y[${n}] = ${parts.join(' + ')} = ${f(y[n]!)}` : `y[${n}] = 0`;
  });
  const linear = linearConvolution(x, h);
  const linearLength = linear.length;
  const equal = N >= linearLength;
  const wraps: CircConvWrap[] = [];
  linear.forEach((v, n) => {
    if (n >= N) wraps.push({ from: n, to: n % N, value: v });
  });
  const head = `N = ${N}: y = x ⊛ h = ${list(y)}.`;
  const lin = `The linear convolution has L + M − 1 = ${x.length} + ${h.length} − 1 = ${linearLength} samples, ${list(linear)}`;
  const answer = equal
    ? `${head} ${lin}; since N ≥ ${linearLength}, the circular result is the linear result${N > linearLength ? ' followed by zeros' : ''}: no time aliasing.`
    : `${head} ${lin}; with N = ${N} < ${linearLength}, ${linearLength - N === 1 ? 'the last sample wraps round and adds to y[0]' : `the last ${linearLength - N} samples wrap round and add to the first ${linearLength - N}`} (time aliasing). Use N ≥ ${linearLength} to get the linear result.`;
  return { input, xp, hp, matrix, y, linear, linearLength, equal, wraps, terms, answer };
}
