/**
 * Cubic spline interpolation: one cubic between each pair of points, joined so that the slope and
 * the second derivative are continuous. Natural ends (M = 0) or clamped ends (given slopes).
 * Deterministic, no AI.
 */

export const SPLINE_LIMITS = { min: 3, max: 8, maxValue: 1e4 } as const;

export type SplineEnds = 'natural' | 'clamped';

export interface SplineInput {
  points: { x: number; y: number }[];
  ends: SplineEnds;
  /** End slopes, used only when the ends are clamped. */
  slopes: [number, number];
  /** Where to read the curve. */
  at: number;
}

/** S(x) = a + b·t + c·t² + d·t³ with t = x − x0, on [x0, x1]. */
export interface SplinePiece {
  x0: number;
  x1: number;
  a: number;
  b: number;
  c: number;
  d: number;
}

export interface SplineEquation {
  /** Coefficients of M0 … Mn. */
  row: number[];
  rhs: number;
  text: string;
}

export interface SplineResult {
  input: SplineInput;
  /** Widths of the intervals. */
  h: number[];
  /** Second derivatives at the points. */
  m: number[];
  equations: SplineEquation[];
  pieces: SplinePiece[];
  /** Index of the piece that contains `at`. */
  piece: number;
  value: number;
  slope: number;
  /** The single polynomial through every point, at the same x. */
  polynomial: number;
  lines: string[];
  answer: string;
}

export const showSpline = (x: number): string => {
  const v = Number(x.toPrecision(4));
  return (Math.abs(x) < 1e-9 ? '0' : String(v)).replace('-', '−');
};

const SUB = '₀₁₂₃₄₅₆₇₈₉';
const sub = (i: number) => SUB[i]!;
const num = (s: string) => (s.trim() === '' ? NaN : Number(s.trim().replace(/−/g, '-')));

export function parseSpline(f: { points: string; ends: SplineEnds; left: string; right: string; at: string }): { values?: SplineInput; error?: string } {
  const L = SPLINE_LIMITS;
  const rows = f.points.split('\n').map((l) => l.trim()).filter(Boolean);
  if (rows.length < L.min || rows.length > L.max) return { error: `Type ${L.min} to ${L.max} points, one "x y" pair on each line.` };
  const points: { x: number; y: number }[] = [];
  for (let i = 0; i < rows.length; i++) {
    const words = rows[i]!.split(/[\s,]+/).filter(Boolean).map(num);
    if (words.length !== 2 || words.some((w) => !Number.isFinite(w) || Math.abs(w) > L.maxValue)) return { error: `Line ${i + 1} must be two numbers, x then y.` };
    points.push({ x: words[0]!, y: words[1]! });
  }
  const wrong = points.findIndex((p, i) => i > 0 && p.x <= points[i - 1]!.x);
  if (wrong >= 0) return { error: `The x values must increase: line ${wrong + 1} does not come after line ${wrong}.` };
  let slopes: [number, number] = [0, 0];
  if (f.ends === 'clamped') {
    slopes = [num(f.left), num(f.right)];
    if (slopes.some((s) => !Number.isFinite(s) || Math.abs(s) > L.maxValue)) return { error: 'Clamped ends need a slope at each end.' };
  }
  const at = num(f.at);
  const lo = points[0]!.x;
  const hi = points[points.length - 1]!.x;
  if (!Number.isFinite(at) || at < lo || at > hi) return { error: `The x to read must lie from ${showSpline(lo)} to ${showSpline(hi)}: a spline is not meant for going outside the points.` };
  return { values: { points, ends: f.ends, slopes, at } };
}

export function splineAt(pieces: readonly SplinePiece[], x: number): { index: number; value: number; slope: number; second: number } {
  let index = pieces.findIndex((p) => x <= p.x1);
  if (index < 0) index = pieces.length - 1;
  const p = pieces[index]!;
  const t = x - p.x0;
  return { index, value: p.a + t * (p.b + t * (p.c + t * p.d)), slope: p.b + t * (2 * p.c + 3 * p.d * t), second: 2 * p.c + 6 * p.d * t };
}

/** The one polynomial through all the points (Lagrange form). */
export function splinePolynomial(points: readonly { x: number; y: number }[], x: number): number {
  return points.reduce((sum, p, i) => sum + points.reduce((prod, q, j) => (i === j ? prod : (prod * (x - q.x)) / (p.x - q.x)), p.y), 0);
}

export function solveSpline(input: SplineInput): SplineResult {
  const { points, ends, slopes, at } = input;
  const n = points.length - 1;
  const s = showSpline;
  const h = Array.from({ length: n }, (_, i) => points[i + 1]!.x - points[i]!.x);
  const dd = h.map((w, i) => (points[i + 1]!.y - points[i]!.y) / w);

  const equations: SplineEquation[] = [];
  const add = (cells: [number, number][], rhs: number) => {
    const row = Array.from({ length: n + 1 }, () => 0);
    for (const [j, v] of cells) row[j] = v;
    equations.push({ row, rhs, text: `${cells.map(([j, v]) => `${v === 1 ? '' : s(v)}M${sub(j)}`).join(' + ')} = ${s(rhs)}` });
  };
  if (ends === 'natural') add([[0, 1]], 0);
  else add([[0, 2 * h[0]!], [1, h[0]!]], 6 * (dd[0]! - slopes[0]));
  for (let i = 1; i < n; i++) add([[i - 1, h[i - 1]!], [i, 2 * (h[i - 1]! + h[i]!)], [i + 1, h[i]!]], 6 * (dd[i]! - dd[i - 1]!));
  if (ends === 'natural') add([[n, 1]], 0);
  else add([[n - 1, h[n - 1]!], [n, 2 * h[n - 1]!]], 6 * (slopes[1] - dd[n - 1]!));

  // Thomas algorithm: the matrix is tridiagonal and diagonally dominant, so no pivoting is needed.
  const diag = equations.map((e, i) => e.row[i]!);
  const rhs = equations.map((e) => e.rhs);
  for (let i = 1; i <= n; i++) {
    const w = equations[i]!.row[i - 1]! / diag[i - 1]!;
    diag[i] = diag[i]! - w * equations[i - 1]!.row[i]!;
    rhs[i] = rhs[i]! - w * rhs[i - 1]!;
  }
  const m = Array.from({ length: n + 1 }, () => 0);
  for (let i = n; i >= 0; i--) m[i] = (rhs[i]! - (i < n ? equations[i]!.row[i + 1]! * m[i + 1]! : 0)) / diag[i]!;

  const pieces = h.map((w, i): SplinePiece => ({
    x0: points[i]!.x,
    x1: points[i + 1]!.x,
    a: points[i]!.y,
    b: dd[i]! - (w * (2 * m[i]! + m[i + 1]!)) / 6,
    c: m[i]! / 2,
    d: (m[i + 1]! - m[i]!) / (6 * w),
  }));
  const here = splineAt(pieces, at);
  const p = pieces[here.index]!;
  const polynomial = splinePolynomial(points, at);
  const t = at - p.x0;
  return {
    input,
    h,
    m,
    equations,
    pieces,
    piece: here.index,
    value: here.value,
    slope: here.slope,
    polynomial,
    lines: [
      `Second derivatives at the points: ${m.map((v, i) => `M${sub(i)} = ${s(v)}`).join(', ')}.`,
      `x = ${s(at)} lies in piece ${here.index + 1}, from ${s(p.x0)} to ${s(p.x1)}, so t = ${s(at)} − ${s(p.x0).startsWith('−') ? `(${s(p.x0)})` : s(p.x0)} = ${s(t)}.`,
      `Slope there: S′(${s(at)}) = ${s(here.slope)}.`,
      `One degree-${n} polynomial through all ${n + 1} points would give ${s(polynomial)}.`,
    ],
    answer: `S(${s(at)}) = ${s(here.value)} on the ${ends} cubic spline.`,
  };
}

/** A piece written out, such as "1 + 0.5t − 2t³". */
export function splinePieceText(p: SplinePiece): string {
  const parts = ([[p.a, ''], [p.b, 't'], [p.c, 't²'], [p.d, 't³']] as const).filter(([v]) => Math.abs(v) >= 1e-9);
  if (!parts.length) return '0';
  return parts
    .map(([v, unit], i) => {
      const size = showSpline(Math.abs(v));
      const body = unit && size === '1' ? unit : `${size}${unit}`;
      return i === 0 ? (v < 0 ? `−${body}` : body) : ` ${v < 0 ? '−' : '+'} ${body}`;
    })
    .join('');
}
