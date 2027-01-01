/**
 * Runge's phenomenon: the polynomial of degree n − 1 through n points of f on [−1, 1].
 *   equal spacing:     xj = −1 + 2j/(n − 1)
 *   Chebyshev points:  xj = cos((2j + 1)π/(2n))
 * The polynomial is evaluated with the barycentric formula, whose weights are known exactly for
 * both kinds of points. The largest error is searched on a fine grid. The Lebesgue constant
 * max Σ|Lj(x)| says how much an error in the values can be magnified. Deterministic, no AI.
 */

export const RUNGEPHEN_LIMITS = { least: 3, most: 21, grid: 4000 } as const;

export type RungePhenNodes = 'equal' | 'cheb';
export type RungePhenCurve = 'runge' | 'abs' | 'exp' | 'wave';

export const RUNGEPHEN_CURVES: { id: RungePhenCurve; label: string; f: (x: number) => number }[] = [
  { id: 'runge', label: '1/(1 + 25x²)', f: (x) => 1 / (1 + 25 * x * x) },
  { id: 'abs', label: '|x|', f: Math.abs },
  { id: 'exp', label: 'eˣ', f: Math.exp },
  { id: 'wave', label: 'sin 4x', f: (x) => Math.sin(4 * x) },
];

export interface RungePhenInput {
  curve: RungePhenCurve;
  n: number;
}

export interface RungePhenFit {
  nodes: { x: number; y: number }[];
  /** Largest error on [−1, 1] and where it is. */
  error: number;
  at: number;
  lebesgue: number;
  /** Points of the polynomial for drawing. */
  plot: { x: number; y: number }[];
}

export interface RungePhenResult {
  input: RungePhenInput;
  equal: RungePhenFit;
  cheb: RungePhenFit;
  /** Largest errors for growing numbers of points. */
  table: { n: number; equal: number; cheb: number }[];
  answer: string;
}

export interface RungePhenFields {
  curve: RungePhenCurve;
  n: string;
}

export const RUNGEPHEN_EXAMPLES: { label: string; fields: RungePhenFields }[] = [
  { label: 'Runge’s curve', fields: { curve: 'runge', n: '11' } },
  { label: 'A corner', fields: { curve: 'abs', n: '13' } },
  { label: 'A gentle curve', fields: { curve: 'exp', n: '6' } },
  { label: 'Too few points', fields: { curve: 'wave', n: '4' } },
];

const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';

/** Four significant figures; small values as 1.234×10⁻⁶; rounding noise as "under 10⁻¹⁰". */
export function fmtRungePhen(v: number): string {
  const a = Math.abs(v);
  if (a !== 0 && a < 1e-10) return 'under 10⁻¹⁰';
  if (a !== 0 && a < 1e-3) {
    const [m, e] = v.toExponential(3).split('e');
    return `${Number(m)}×10⁻${[...String(Math.abs(Number(e)))].map((d) => SUP[Number(d)]).join('')}`.replace('-', '−');
  }
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

/** The points, from left to right. */
export function rungePhenNodes(n: number, kind: RungePhenNodes): number[] {
  return Array.from({ length: n }, (_, j) => (kind === 'equal' ? -1 + (2 * j) / (n - 1) : -Math.cos(((2 * j + 1) * Math.PI) / (2 * n))));
}

/** The polynomial through (x, y), and the sum of |Lj|, at one place. */
export function rungePhenEval(xs: readonly number[], ys: readonly number[], w: readonly number[], x: number): { p: number; sum: number } {
  let [top, bottom, size] = [0, 0, 0];
  for (let j = 0; j < xs.length; j++) {
    const d = x - xs[j]!;
    if (d === 0) return { p: ys[j]!, sum: 1 };
    const q = w[j]! / d;
    top += q * ys[j]!;
    bottom += q;
    size += Math.abs(q);
  }
  return { p: top / bottom, sum: size / Math.abs(bottom) };
}

export function rungePhenFit(f: (x: number) => number, n: number, kind: RungePhenNodes): RungePhenFit {
  const xs = rungePhenNodes(n, kind);
  const ys = xs.map(f);
  let choose = 1;
  const w = xs.map((_, j) => {
    if (j) choose = (choose * (n - j)) / j;
    return (j % 2 ? -1 : 1) * (kind === 'equal' ? choose : Math.sin(((2 * j + 1) * Math.PI) / (2 * n)));
  });
  const { grid } = RUNGEPHEN_LIMITS;
  let [error, at, lebesgue] = [0, 0, 1];
  const plot: { x: number; y: number }[] = [];
  for (let i = 0; i <= grid; i++) {
    const x = -1 + (2 * i) / grid;
    const { p, sum } = rungePhenEval(xs, ys, w, x);
    const e = Math.abs(p - f(x));
    if (e > error) [error, at] = [e, x];
    lebesgue = Math.max(lebesgue, sum);
    if (i % 16 === 0) plot.push({ x, y: p });
  }
  return { nodes: xs.map((x, j) => ({ x, y: ys[j]! })), error, at, lebesgue, plot };
}

export function parseRungePhen(f: RungePhenFields): { values?: RungePhenInput; error?: string } {
  const n = Number(f.n.trim() || NaN);
  const { least, most } = RUNGEPHEN_LIMITS;
  if (!Number.isInteger(n) || n < least || n > most) return { error: `Use a whole number of points from ${least} to ${most}.` };
  return { values: { curve: f.curve, n } };
}

export function solveRungePhen(input: RungePhenInput): RungePhenResult {
  const { f } = RUNGEPHEN_CURVES.find((q) => q.id === input.curve)!;
  const equal = rungePhenFit(f, input.n, 'equal');
  const cheb = rungePhenFit(f, input.n, 'cheb');
  const table = [3, 5, 9, 13, 17, 21].map((n) => ({ n, equal: rungePhenFit(f, n, 'equal').error, cheb: rungePhenFit(f, n, 'cheb').error }));
  const answer = `${input.n} equally spaced points: the largest error is ${fmtRungePhen(equal.error)}. ${input.n} Chebyshev points: ${fmtRungePhen(cheb.error)}.`;
  return { input, equal, cheb, table, answer };
}
