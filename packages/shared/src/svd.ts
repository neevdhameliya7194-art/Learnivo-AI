/**
 * Singular value decomposition A = U Σ Vᵀ of a matrix with two rows or two columns (up to three
 * the other way), from the eigenvalues of the smaller of AᵀA and AAᵀ. Deterministic, no AI.
 */

export const SVD_LIMITS = { maxEntry: 100 } as const;

export interface SvdResult {
  /** Rows of A. */
  a: number[][];
  m: number;
  n: number;
  /** 'AᵀA' when A has two columns, otherwise 'AAᵀ'. */
  gramName: 'AᵀA' | 'AAᵀ';
  gram: [[number, number], [number, number]];
  trace: number;
  det: number;
  lambda: [number, number];
  sigma: [number, number];
  /** Columns u₁, u₂ and v₁, v₂. */
  u: [number[], number[]];
  v: [number[], number[]];
  rank: 1 | 2;
  /** σ₁/σ₂, or null when the rank is 1. */
  condition: number | null;
  /** σ₁u₁v₁ᵀ, the closest matrix of rank 1. */
  rank1: number[][];
  /** Share of the sum of squares that the rank-1 matrix keeps. */
  energy: number;
  lines: string[];
  answer: string;
}

export const showSvd = (x: number): string => {
  const v = Math.abs(x) < 1e-10 ? 0 : Number(x.toPrecision(4));
  return String(v).replace('-', '−');
};

export function parseSvd(text: string): { values?: number[][]; error?: string } {
  const lines = text.split(/[\n;]+/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return { error: 'Type the matrix, one row on each line, such as 3 0 and then 4 5.' };
  const rows: number[][] = [];
  for (const line of lines) {
    const row: number[] = [];
    for (const w of line.split(/[\s,]+/).filter(Boolean)) {
      const t = w.replace('−', '-');
      if (!/^-?(\d+\.?\d*|\.\d+)$/.test(t)) return { error: `"${w}" is not a number.` };
      if (Math.abs(Number(t)) > SVD_LIMITS.maxEntry) return { error: `Keep every number between −${SVD_LIMITS.maxEntry} and ${SVD_LIMITS.maxEntry}.` };
      row.push(Number(t) + 0);
    }
    rows.push(row);
  }
  const n = rows[0]!.length;
  if (rows.some((r) => r.length !== n)) return { error: 'Every row needs the same number of entries.' };
  const m = rows.length;
  if (!((m === 2 && (n === 2 || n === 3)) || (m === 3 && n === 2))) return { error: 'Use a 2 × 2, 2 × 3 or 3 × 2 matrix.' };
  if (rows.every((r) => r.every((v) => v === 0))) return { error: 'Every entry is 0, so there is no direction to find. Change at least one.' };
  return { values: rows };
}

const transpose = (a: number[][]) => a[0]!.map((_, j) => a.map((r) => r[j]!));
const times = (a: number[][], x: number[]) => a.map((r) => r.reduce((s, v, j) => s + v * x[j]!, 0));
const size = (x: number[]) => Math.hypot(...x);

/** A unit vector at right angles to the unit vector u. */
function perpendicular(u: number[]): number[] {
  if (u.length === 2) return [-u[1]!, u[0]!];
  const k = u.reduce((best, v, i) => (Math.abs(v) < Math.abs(u[best]!) ? i : best), 0);
  const w = u.map((v, i) => (i === k ? 1 : 0) - u[k]! * v);
  const s = size(w);
  return w.map((v) => v / s);
}

export function solveSvd(a: number[][]): SvdResult {
  const m = a.length;
  const n = a[0]!.length;
  const tall = n === 2;
  // B has two columns: A itself, or its transpose, whose U and V swap places.
  const b = tall ? a : transpose(a);
  const [c1, c2] = [b.map((r) => r[0]!), b.map((r) => r[1]!)];
  const dot = (x: number[], y: number[]) => x.reduce((s, v, i) => s + v * y[i]!, 0);
  const [p, q, s] = [dot(c1, c1), dot(c1, c2), dot(c2, c2)];
  // The sum of squared 2 × 2 minors equals ps − q² but is never negative.
  let det = 0;
  for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) det += (b[i]![0]! * b[j]![1]! - b[i]![1]! * b[j]![0]!) ** 2;
  const trace = p + s;
  const root = Math.hypot((p - s) / 2, q);
  const l1 = trace / 2 + root;
  const flat = det <= 1e-18 * l1 * l1;
  const l2 = flat ? 0 : det / l1;
  const equal = root <= 1e-12 * trace;
  let x: number[];
  if (equal) x = [1, 0];
  else if (Math.abs(q) <= 1e-14 * trace) x = p >= s ? [1, 0] : [0, 1];
  else x = p >= s ? [(p - s) / 2 + root, q] : [q, (s - p) / 2 + root];
  const len = size(x);
  x = x.map((t) => t / len);
  if (x[0]! < 0 || (x[0] === 0 && x[1]! < 0)) x = x.map((t) => -t);
  let y = [-x[1]!, x[0]!];
  if (y[0]! < 0 || (y[0] === 0 && y[1]! < 0)) y = y.map((t) => -t);
  y = y.map((t) => t + 0);
  const sigma: [number, number] = [Math.sqrt(l1), Math.sqrt(l2)];
  const w1 = times(b, x).map((t) => t / sigma[0]);
  const w2 = flat ? perpendicular(w1) : times(b, y).map((t) => t / sigma[1]);
  const u: [number[], number[]] = tall ? [w1, w2] : [x, y];
  const v: [number[], number[]] = tall ? [x, y] : [w1, w2];
  const rank1 = u[0].map((ui) => v[0].map((vj) => sigma[0] * ui * vj));
  const energy = l1 / trace;
  const gramName = tall ? 'AᵀA' : 'AAᵀ';
  const f = showSvd;
  const vec = (t: number[]) => `(${t.map(f).join(', ')})`;
  const [first, second] = tall ? ['v', 'u'] : ['u', 'v'];
  const map = tall ? 'Av' : 'Aᵀu';
  return {
    a,
    m,
    n,
    gramName,
    gram: [[p, q], [q, s]],
    trace,
    det,
    lambda: [l1, l2],
    sigma,
    u,
    v,
    rank: flat ? 1 : 2,
    condition: flat ? null : sigma[0] / sigma[1],
    rank1,
    energy,
    lines: [
      `${gramName} = [${f(p)} ${f(q)}; ${f(q)} ${f(s)}], with trace ${f(trace)} and determinant ${f(det)}.`,
      `λ² − ${f(trace)}λ + ${f(det)} = 0 gives λ₁ = ${f(l1)} and λ₂ = ${f(l2)}.`,
      `The singular values are the square roots: σ₁ = ${f(sigma[0])} and σ₂ = ${f(sigma[1])}.`,
      equal ? `Both eigenvalues are equal, so any two unit vectors at right angles will do. This page takes ${first}₁ = ${vec(x)} and ${first}₂ = ${vec(y)}.` : `Unit eigenvectors: ${first}₁ = ${vec(x)} and ${first}₂ = ${vec(y)}.`,
      `${second}₁ = ${map}₁/σ₁ = ${vec(w1)}.`,
      flat ? `σ₂ = 0, so ${second}₂ is any unit vector at right angles to ${second}₁, such as ${vec(w2)}.` : `${second}₂ = ${map}₂/σ₂ = ${vec(w2)}.`,
    ],
    answer: flat
      ? `σ₁ = ${f(sigma[0])} and σ₂ = 0. The matrix has rank 1, so it is exactly σ₁u₁v₁ᵀ.`
      : `σ₁ = ${f(sigma[0])} and σ₂ = ${f(sigma[1])}. The rank is 2 and the condition number σ₁/σ₂ is ${f(sigma[0] / sigma[1])}.`,
  };
}
