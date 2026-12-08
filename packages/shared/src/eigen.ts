/**
 * Eigenvalues and eigenvectors of a 2×2 or 3×3 real matrix: the characteristic equation from
 * the trace, principal minors and determinant, its roots, and an eigenvector for every real
 * eigenvalue. Deterministic, no AI.
 */
import { polyRoots } from './signals';

export const EIGEN_LIMITS = { maxValue: 1000 } as const;

/** "2 1; 1 2" or one row per line. Numbers are separated by spaces or commas. */
export function parseEigenMatrix(text: string): { m?: number[][]; error?: string } {
  const rows = text.replace(/[−–]/g, '-').split(/[\n;]+/).map((r) => r.trim()).filter(Boolean);
  if (rows.length !== 2 && rows.length !== 3) return { error: 'Type a 2×2 or 3×3 matrix, one row per line (or rows separated by semicolons).' };
  const m: number[][] = [];
  for (const row of rows) {
    const parts = row.split(/[\s,]+/).filter(Boolean);
    if (parts.length !== rows.length) return { error: `The matrix must be square: ${rows.length} rows need ${rows.length} numbers in every row.` };
    const bad = parts.find((p) => !/^-?(\d+\.?\d*|\.\d+)$/.test(p));
    if (bad !== undefined) return { error: `"${bad.slice(0, 12)}" is not a number.` };
    const nums = parts.map(Number);
    if (nums.some((v) => Math.abs(v) > EIGEN_LIMITS.maxValue)) return { error: `Keep the entries between −${EIGEN_LIMITS.maxValue} and ${EIGEN_LIMITS.maxValue}.` };
    m.push(nums);
  }
  return { m };
}

const r4 = (v: number) => {
  const x = Math.abs(v) < 5e-7 ? 0 : Number(v.toFixed(4));
  return Object.is(x, -0) ? 0 : x;
};
export const showNum = (v: number) => String(r4(v)).replace('-', '−');

export interface Eigenvalue {
  re: number;
  im: number;
  /** How many times the value is a root of the characteristic equation. */
  multiplicity: number;
  /** Independent eigenvectors found (none for a complex eigenvalue). */
  vectors: number[][];
  text: string;
}
export interface EigenResult {
  n: number;
  trace: number;
  det: number;
  /** Coefficients of the characteristic polynomial in λ, highest power first. */
  poly: number[];
  equation: string;
  values: Eigenvalue[];
  steps: string[];
  notes: string[];
  symmetric: boolean;
}

function det3(m: number[][]): number {
  const [a, b, c] = m as [number[], number[], number[]];
  return a[0]! * (b[1]! * c[2]! - b[2]! * c[1]!) - a[1]! * (b[0]! * c[2]! - b[2]! * c[0]!) + a[2]! * (b[0]! * c[1]! - b[1]! * c[0]!);
}

const cross = (u: number[], v: number[]) => [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!];
const norm = (v: number[]) => Math.hypot(...v);

/** Scales a vector to small whole numbers when it can, with the first non-zero entry positive. */
function neat(v: number[]): number[] {
  const big = Math.max(...v.map(Math.abs));
  const unit = v.map((x) => x / big);
  for (let k = 1; k <= 24; k++) {
    const scaled = unit.map((x) => x * k);
    if (scaled.every((x) => Math.abs(x - Math.round(x)) < 1e-4)) {
      const ints = scaled.map((x) => Math.round(x) + 0);
      const lead = ints.find((x) => x !== 0)!;
      return ints.map((x) => (lead < 0 ? -x : x) + 0);
    }
  }
  const lead = unit.find((x) => Math.abs(x) > 1e-9)!;
  return unit.map((x) => r4(lead < 0 ? -x : x));
}

/** Independent solutions of (A − λI)v = 0. */
function nullSpace(m: number[][], lambda: number): number[][] {
  const n = m.length;
  const b = m.map((row, i) => row.map((v, j) => v - (i === j ? lambda : 0)));
  const scale = Math.max(1, ...m.flat().map(Math.abs));
  const tol = 1e-4 * scale;
  if (n === 2) {
    const rows = b.filter((r) => norm(r) > tol);
    if (!rows.length) return [[1, 0], [0, 1]];
    const r = rows.sort((p, q) => norm(q) - norm(p))[0]!;
    return [neat([-r[1]!, r[0]!])];
  }
  const pairs = [cross(b[0]!, b[1]!), cross(b[0]!, b[2]!), cross(b[1]!, b[2]!)].sort((p, q) => norm(q) - norm(p));
  if (norm(pairs[0]!) > tol * scale) return [neat(pairs[0]!)];
  const rows = b.filter((r) => norm(r) > tol).sort((p, q) => norm(q) - norm(p));
  if (!rows.length) return [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  // Rank 1: every vector at right angles to the one independent row.
  const r = rows[0]!;
  const helper = Math.abs(r[0]!) <= Math.abs(r[1]!) && Math.abs(r[0]!) <= Math.abs(r[2]!) ? [1, 0, 0] : Math.abs(r[1]!) <= Math.abs(r[2]!) ? [0, 1, 0] : [0, 0, 1];
  const v1 = cross(r, helper);
  const v2 = cross(r, v1);
  return [neat(v1), neat(v2)];
}

export function eigen(m: number[][]): EigenResult {
  const n = m.length;
  const trace = m.reduce((s, row, i) => s + row[i]!, 0);
  const steps: string[] = [];
  let det: number;
  let poly: number[];
  if (n === 2) {
    det = m[0]![0]! * m[1]![1]! - m[0]![1]! * m[1]![0]!;
    poly = [1, -trace, det];
    steps.push(`Trace = ${showNum(m[0]![0]!)} + ${showNum(m[1]![1]!)} = ${showNum(trace)}; determinant = (${showNum(m[0]![0]!)})(${showNum(m[1]![1]!)}) − (${showNum(m[0]![1]!)})(${showNum(m[1]![0]!)}) = ${showNum(det)}.`);
    steps.push('For a 2×2 matrix, |A − λI| = 0 is λ² − (trace)λ + determinant = 0.');
  } else {
    det = det3(m);
    const minors = m[0]![0]! * m[1]![1]! - m[0]![1]! * m[1]![0]! + (m[0]![0]! * m[2]![2]! - m[0]![2]! * m[2]![0]!) + (m[1]![1]! * m[2]![2]! - m[1]![2]! * m[2]![1]!);
    poly = [1, -trace, minors, -det];
    steps.push(`Trace = ${showNum(trace)}; sum of the three 2×2 principal minors = ${showNum(minors)}; determinant = ${showNum(det)}.`);
    steps.push('For a 3×3 matrix, |A − λI| = 0 is λ³ − (trace)λ² + (sum of principal minors)λ − determinant = 0.');
  }
  const powers = n === 2 ? ['λ', ''] : ['λ²', 'λ', ''];
  const terms = poly.slice(1).flatMap((c, i) => {
    if (r4(c) === 0) return [];
    const size = Math.abs(r4(c));
    return [`${r4(c) < 0 ? '−' : '+'} ${size === 1 && powers[i] ? '' : showNum(size)}${powers[i]}`];
  });
  const equation = `λ${n === 2 ? '²' : '³'}${terms.length ? ` ${terms.join(' ')}` : ''} = 0`;
  steps.push(`Characteristic equation: ${equation}.`);

  // Roots: snap to a nearby "nice" value when it satisfies the equation.
  const value = (x: number) => poly.reduce((s, c) => s * x + c, 0);
  const scale = Math.max(1, ...poly.map(Math.abs));
  const raw = polyRoots(poly).map((z) => {
    if (Math.abs(z.im) > 1e-5 * scale) return z;
    const near = Math.round(z.re * 1e4) / 1e4;
    return { re: Math.abs(value(near)) < 1e-6 * scale ? near : z.re, im: 0 };
  });
  const values: Eigenvalue[] = [];
  for (const z of raw) {
    const same = values.find((v) => Math.abs(v.re - z.re) < 1e-4 && Math.abs(v.im - z.im) < 1e-4);
    if (same) same.multiplicity += 1;
    else values.push({ re: z.re, im: z.im, multiplicity: 1, vectors: [], text: '' });
  }
  for (const v of values) {
    v.text = v.im === 0 ? showNum(v.re) : `${showNum(v.re)} ${v.im < 0 ? '−' : '+'} ${r4(Math.abs(v.im)) === 1 ? '' : showNum(Math.abs(v.im))}i`.replace(/^0 \+ /, '').replace(/^0 − /, '−');
    if (v.im === 0) v.vectors = nullSpace(m, v.re);
  }
  steps.push(`Roots: λ = ${values.map((v) => `${v.text}${v.multiplicity > 1 ? ` (${v.multiplicity} times)` : ''}`).join(', ')}.`);
  for (const v of values) {
    if (v.im !== 0) continue;
    steps.push(`λ = ${v.text}: solve (A − ${v.text.startsWith('−') ? `(${v.text})` : v.text}I)v = 0, which gives v = ${v.vectors.map((x) => `(${x.map(showNum).join(', ')})`).join(' and ')}${v.vectors.length > 1 ? '' : ' or any multiple of it'}.`);
  }

  const notes: string[] = [];
  const sum = values.reduce((s, v) => s + v.re * v.multiplicity, 0);
  notes.push(`Check: the eigenvalues add up to ${showNum(sum)}, the trace, and multiply to ${showNum(det)}, the determinant.`);
  const symmetric = m.every((row, i) => row.every((x, j) => x === m[j]![i]));
  if (symmetric) notes.push('The matrix is symmetric, so every eigenvalue is real and eigenvectors of different eigenvalues are at right angles.');
  if (values.some((v) => v.im !== 0)) notes.push('Complex eigenvalues come in conjugate pairs; their eigenvectors are complex and are not shown here.');
  const defective = values.find((v) => v.im === 0 && v.vectors.length < v.multiplicity);
  if (defective) notes.push(`λ = ${defective.text} is repeated ${defective.multiplicity} times but has only ${defective.vectors.length} independent eigenvector${defective.vectors.length === 1 ? '' : 's'}, so the matrix cannot be diagonalised.`);
  if (Math.abs(det) < 1e-9) notes.push('The determinant is 0, so 0 is an eigenvalue and the matrix has no inverse.');
  return { n, trace, det, poly, equation, values, steps, notes, symmetric };
}
