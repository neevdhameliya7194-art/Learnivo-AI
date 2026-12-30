/**
 * Z-order (Morton) index: two numbers become one key by taking their bits in turn, y first:
 *   x = x₂x₁x₀, y = y₂y₁y₀  →  z = y₂x₂y₁x₁y₀x₀
 * An ordinary B+ tree on z then keeps cells that are close on the map mostly close on disk.
 * A window search reads one or more runs of consecutive keys. Deterministic, no AI.
 */

export const ZORDER_LIMITS = { minBits: 1, maxBits: 4, pageCells: 4 } as const;

export interface ZorderInput {
  bits: number;
  /** The cell to encode. */
  x: number;
  y: number;
  /** The window, both ends included. */
  x1: number;
  x2: number;
  y1: number;
  y2: number;
}

export interface ZorderResult {
  input: ZorderInput;
  side: number;
  xBits: string;
  yBits: string;
  zBits: string;
  z: number;
  /** Cells in the window. */
  cells: number;
  zMin: number;
  zMax: number;
  /** Keys between zMin and zMax that lie outside the window. */
  extra: number;
  /** Runs of consecutive keys that make up the window exactly. */
  runs: [number, number][];
  rowRuns: [number, number][];
  zPages: number;
  rowPages: number;
  answer: string;
}

export const ZORDER_EXAMPLES = [
  { label: 'Lined-up square', bits: 3, cell: '5 3', xs: '4 7', ys: '0 3' },
  { label: 'Awkward square', bits: 3, cell: '3 5', xs: '2 5', ys: '2 5' },
  { label: 'One long row', bits: 3, cell: '6 2', xs: '0 7', ys: '2 2' },
  { label: 'City block, 16 × 16', bits: 4, cell: '10 6', xs: '8 11', ys: '4 7' },
] as const;

/** Bits of y and x in turn, y first. */
export function mortonKey(x: number, y: number, bits: number): number {
  let z = 0;
  for (let i = bits - 1; i >= 0; i--) z = z * 4 + ((y >> i) & 1) * 2 + ((x >> i) & 1);
  return z;
}

export function mortonCell(z: number, bits: number): { x: number; y: number } {
  let [x, y] = [0, 0];
  for (let i = bits - 1; i >= 0; i--) {
    x = x * 2 + ((z >> (2 * i)) & 1);
    y = y * 2 + ((z >> (2 * i + 1)) & 1);
  }
  return { x, y };
}

export function parseZorder(bits: number, t: { cell: string; xs: string; ys: string }): { values?: ZorderInput; error?: string } {
  const side = 2 ** bits;
  const two = (s: string) => {
    const v = s.trim().split(/[\s,]+/).filter(Boolean);
    return v.length === 2 && v.every((x) => /^\d+$/.test(x) && Number(x) < side) ? (v.map(Number) as [number, number]) : null;
  };
  const cell = two(t.cell);
  if (!cell) return { error: `The cell is two whole numbers, x then y, from 0 to ${side - 1}.` };
  const [xs, ys] = [two(t.xs), two(t.ys)];
  if (!xs || !ys) return { error: `Each side of the window is two whole numbers from 0 to ${side - 1}, such as 1 ${Math.min(3, side - 1)}.` };
  if (xs[0] > xs[1] || ys[0] > ys[1]) return { error: 'Give the smaller number of the window first.' };
  return { values: { bits, x: cell[0], y: cell[1], x1: xs[0], x2: xs[1], y1: ys[0], y2: ys[1] } };
}

const runsOf = (keys: number[]): [number, number][] => {
  const out: [number, number][] = [];
  for (const k of keys.slice().sort((a, b) => a - b)) {
    const last = out[out.length - 1];
    if (last && last[1] === k - 1) last[1] = k;
    else out.push([k, k]);
  }
  return out;
};

export function solveZorder(input: ZorderInput): ZorderResult {
  const { bits, x, y, x1, x2, y1, y2 } = input;
  const side = 2 ** bits;
  const bin = (v: number, n: number) => v.toString(2).padStart(n, '0');
  const zKeys: number[] = [];
  const rowKeys: number[] = [];
  for (let j = y1; j <= y2; j++)
    for (let i = x1; i <= x2; i++) {
      zKeys.push(mortonKey(i, j, bits));
      rowKeys.push(j * side + i);
    }
  const pages = (keys: number[]) => new Set(keys.map((k) => Math.floor(k / ZORDER_LIMITS.pageCells))).size;
  const z = mortonKey(x, y, bits);
  const zMin = mortonKey(x1, y1, bits);
  const zMax = mortonKey(x2, y2, bits);
  const runs = runsOf(zKeys);
  const cells = zKeys.length;
  const extra = zMax - zMin + 1 - cells;
  const answer = `Cell (${x}, ${y}) has key ${z}. The window’s ${cells} cell${cells === 1 ? '' : 's'} form${cells === 1 ? 's' : ''} ${runs.length} run${runs.length === 1 ? '' : 's'} of keys between ${zMin} and ${zMax}.`;
  return { input, side, xBits: bin(x, bits), yBits: bin(y, bits), zBits: bin(z, 2 * bits), z, cells, zMin, zMax, extra, runs, rowRuns: runsOf(rowKeys), zPages: pages(zKeys), rowPages: pages(rowKeys), answer };
}
