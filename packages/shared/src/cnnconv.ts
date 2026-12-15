/**
 * A convolution layer as in a CNN: slide a kernel over a zero-padded input with a stride, multiply and add
 * at each position (cross-correlation, the kernel is not flipped), optionally apply ReLU, then optionally
 * pool 2 × 2 windows with stride 2 (max or average).
 *   output size = ⌊(n + 2p − k) / s⌋ + 1 in each direction;  pooled size = ⌊m / 2⌋.
 * Also the trainable parameters of a layer of F such filters over C input channels: (k_h·k_w·C + 1)·F.
 * Deterministic, no AI.
 */

export const CNN_LIMITS = { maxIn: 8, maxK: 5, maxStride: 3, maxPad: 2, maxChannels: 1024 } as const;
export type CnnPool = 'none' | 'max' | 'avg';

export interface CnnInput {
  input: number[][];
  kernel: number[][];
  stride: number;
  pad: number;
  relu: boolean;
  pool: CnnPool;
  channels: number;
  filters: number;
}

export interface CnnCell {
  row: number;
  col: number;
  /** Top-left of the window in padded coordinates. */
  top: number;
  left: number;
  /** Products in window order, row by row. */
  products: number[];
  sum: number;
  /** After ReLU if it is on. */
  value: number;
}

export interface CnnResult {
  input: CnnInput;
  padded: number[][];
  outH: number;
  outW: number;
  cells: CnnCell[];
  map: number[][];
  pooled: number[][] | null;
  params: number;
  answer: string;
}

export function fmtCnn(v: number): string {
  const s = Number.isInteger(v) ? String(v) : String(Number(v.toPrecision(4)));
  return s.replace('-', '−');
}

function parseMatrix(text: string, what: string, max: number): number[][] | string {
  const rows = text
    .split(/[;\n]+/)
    .map((r) => r.trim())
    .filter(Boolean);
  if (!rows.length) return `Enter the ${what}, one row per line or rows separated by ;.`;
  if (rows.length > max) return `The ${what} has at most ${max} rows.`;
  const m: number[][] = [];
  for (const r of rows) {
    const cells = r.split(/[\s,]+/).filter(Boolean);
    const nums: number[] = [];
    for (const c of cells) {
      const t = c.replace('−', '-');
      if (!/^-?\d+(\.\d+)?$/.test(t)) return `“${c}” in the ${what} is not a number.`;
      nums.push(Number(t));
    }
    if (nums.length > max) return `The ${what} has at most ${max} columns.`;
    if (m.length && nums.length !== m[0]!.length) return `Every row of the ${what} needs ${m[0]!.length} numbers; one has ${nums.length}.`;
    m.push(nums);
  }
  return m;
}

export function parseCnn(input: string, kernel: string, stride: string, pad: string, relu: boolean, pool: CnnPool, channels: string, filters: string): { values?: CnnInput; error?: string } {
  const L = CNN_LIMITS;
  const a = parseMatrix(input, 'input', L.maxIn);
  if (typeof a === 'string') return { error: a };
  const k = parseMatrix(kernel, 'kernel', L.maxK);
  if (typeof k === 'string') return { error: k };
  const whole = (t: string, lo: number, hi: number, what: string): number | string => {
    const v = t.trim();
    return /^\d+$/.test(v) && Number(v) >= lo && Number(v) <= hi ? Number(v) : `${what} is a whole number from ${lo} to ${hi}.`;
  };
  const s = whole(stride, 1, L.maxStride, 'The stride');
  if (typeof s === 'string') return { error: s };
  const p = whole(pad, 0, L.maxPad, 'The padding');
  if (typeof p === 'string') return { error: p };
  const ch = whole(channels, 1, L.maxChannels, 'Input channels');
  if (typeof ch === 'string') return { error: ch };
  const f = whole(filters, 1, L.maxChannels, 'The number of filters');
  if (typeof f === 'string') return { error: f };
  const H = a.length + 2 * p;
  const W = a[0]!.length + 2 * p;
  if (k.length > H || k[0]!.length > W) return { error: `The ${k.length} × ${k[0]!.length} kernel does not fit in the ${H} × ${W} padded input.` };
  const oh = Math.floor((H - k.length) / s) + 1;
  const ow = Math.floor((W - k[0]!.length) / s) + 1;
  if (pool !== 'none' && (oh < 2 || ow < 2)) return { error: `The feature map is ${oh} × ${ow}, too small for 2 × 2 pooling.` };
  return { values: { input: a, kernel: k, stride: s, pad: p, relu, pool, channels: ch, filters: f } };
}

export function solveCnn(inp: CnnInput): CnnResult {
  const { input, kernel, stride, pad, relu, pool, channels, filters } = inp;
  const h = input.length;
  const w = input[0]!.length;
  const kh = kernel.length;
  const kw = kernel[0]!.length;
  const padded = Array.from({ length: h + 2 * pad }, (_, i) => Array.from({ length: w + 2 * pad }, (_, j) => (i >= pad && i < h + pad && j >= pad && j < w + pad ? input[i - pad]![j - pad]! : 0)));
  const outH = Math.floor((h + 2 * pad - kh) / stride) + 1;
  const outW = Math.floor((w + 2 * pad - kw) / stride) + 1;
  const cells: CnnCell[] = [];
  const map: number[][] = [];
  for (let r = 0; r < outH; r++) {
    const row: number[] = [];
    for (let c = 0; c < outW; c++) {
      const top = r * stride;
      const left = c * stride;
      const products: number[] = [];
      for (let i = 0; i < kh; i++) for (let j = 0; j < kw; j++) products.push(padded[top + i]![left + j]! * kernel[i]![j]!);
      const sum = Number(products.reduce((x, y) => x + y, 0).toPrecision(12));
      const value = relu ? Math.max(0, sum) : sum;
      cells.push({ row: r, col: c, top, left, products, sum, value });
      row.push(value);
    }
    map.push(row);
  }
  let pooled: number[][] | null = null;
  if (pool !== 'none') {
    pooled = [];
    for (let r = 0; r + 1 < outH; r += 2) {
      const row: number[] = [];
      for (let c = 0; c + 1 < outW; c += 2) {
        const win = [map[r]![c]!, map[r]![c + 1]!, map[r + 1]![c]!, map[r + 1]![c + 1]!];
        row.push(pool === 'max' ? Math.max(...win) : Number((win.reduce((x, y) => x + y, 0) / 4).toPrecision(12)));
      }
      pooled.push(row);
    }
  }
  const params = (kh * kw * channels + 1) * filters;
  const dims = (a: number, b: number) => `${a} × ${b}`;
  const formula = kh === kw && h === w ? ` (⌊(${h} + ${2 * pad} − ${kh}) / ${stride}⌋ + 1 = ${outH})` : '';
  const answer =
    `A ${dims(h, w)} input with a ${dims(kh, kw)} kernel, stride ${stride} and padding ${pad} gives a ${dims(outH, outW)} feature map${formula}` +
    (pooled ? `; 2 × 2 ${pool === 'max' ? 'max' : 'average'} pooling makes it ${dims(pooled.length, pooled[0]!.length)}` : '') +
    `. A layer of ${filters} such filter${filters === 1 ? '' : 's'} over ${channels} input channel${channels === 1 ? '' : 's'} has ${params} trainable parameters.`;
  return { input: inp, padded, outH, outW, cells, map, pooled, params, answer };
}
