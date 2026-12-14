/**
 * The power method for the dominant eigenvalue of a 2×2 or 3×3 matrix: y = A·x, the estimate λ is
 * the component of y largest in size (with its sign), x = y / λ, repeated until λ changes by less
 * than the tolerance and no component of x changes by more than it. Also the Rayleigh quotient of the last vector. Deterministic, no AI.
 */
import { parseEigenMatrix } from './eigen';
import { sig4 } from './thermo';

export const POWER_LIMITS = { maxIterations: 50 } as const;

export interface PowerInput {
  m: number[][];
  start: number[];
  tol: number;
  maxIter: number;
}

export interface PowerRow {
  k: number;
  /** A·x of the previous vector. */
  y: number[];
  lambda: number;
  /** The new vector, scaled so its largest component is 1. */
  x: number[];
  /** |λk − λk−1|, null on the first iteration. */
  change: number | null;
  /** The largest change in any component of x, null on the first iteration. */
  vecChange: number | null;
}

export interface PowerResult {
  input: PowerInput;
  rows: PowerRow[];
  converged: boolean;
  /** A·x was the zero vector. */
  zero: boolean;
  lambda: number | null;
  vector: number[] | null;
  rayleigh: number | null;
  answer: string;
}

const NUM = /^-?(\d+\.?\d*|\.\d+)$/;

/** A vector as "(1, 0.5, −0.25)". */
export const powerVec = (v: number[]) => `(${v.map(sig4).join(', ')})`;

export function parsePowerMethod(matrixText: string, startText: string, tolText: string, maxText: string): { values?: PowerInput; error?: string } {
  const pm = parseEigenMatrix(matrixText);
  if (!pm.m) return { error: pm.error };
  const n = pm.m.length;
  let start = Array.from({ length: n }, () => 1);
  const st = startText.replace(/[−–]/g, '-').trim();
  if (st) {
    const parts = st.replace(/[()]/g, ' ').split(/[\s,]+/).filter(Boolean);
    if (parts.length !== n || parts.some((p) => !NUM.test(p))) return { error: `The starting vector needs ${n} numbers, such as ${Array(n).fill('1').join(' ')}.` };
    start = parts.map(Number);
    if (start.every((v) => v === 0)) return { error: 'The starting vector cannot be all zeros.' };
  }
  const tol = Number(tolText.trim());
  if (!tolText.trim() || !Number.isFinite(tol) || tol <= 0 || tol > 1) return { error: 'The tolerance must be a positive number up to 1, such as 0.001.' };
  const maxIter = Number(maxText.trim());
  if (!Number.isInteger(maxIter) || maxIter < 1 || maxIter > POWER_LIMITS.maxIterations) return { error: `Use 1 to ${POWER_LIMITS.maxIterations} iterations.` };
  return { values: { m: pm.m, start, tol, maxIter } };
}

const mul = (m: number[][], x: number[]) => m.map((row) => row.reduce((s, a, j) => s + a * x[j]!, 0));

export function solvePowerMethod(input: PowerInput): PowerResult {
  const { m, start, tol, maxIter } = input;
  let x = start.slice();
  let prev: number | null = null;
  const rows: PowerRow[] = [];
  let converged = false;
  let zero = false;
  for (let k = 1; k <= maxIter; k++) {
    const y = mul(m, x);
    let big = 0;
    for (const v of y) if (Math.abs(v) > Math.abs(big) + 1e-12) big = v;
    if (Math.abs(big) < 1e-12) {
      zero = true;
      break;
    }
    const nx = y.map((v) => v / big);
    const change = prev === null ? null : Math.abs(big - prev);
    const vecChange = prev === null ? null : Math.max(...nx.map((v, i) => Math.abs(v - x[i]!)));
    x = nx;
    rows.push({ k, y, lambda: big, x: x.slice(), change, vecChange });
    prev = big;
    if (change !== null && vecChange !== null && change < tol && vecChange < tol) {
      converged = true;
      break;
    }
  }
  const last = rows.at(-1);
  const lambda = last ? last.lambda : null;
  const vector = last ? last.x : null;
  let rayleigh: number | null = null;
  if (vector) {
    const ax = mul(m, vector);
    rayleigh = ax.reduce((s, v, i) => s + v * vector[i]!, 0) / vector.reduce((s, v) => s + v * v, 0);
  }
  let answer: string;
  if (zero && !last) answer = 'A·x is the zero vector at once: the starting vector is in the null space of A. Try another starting vector.';
  else if (zero) answer = `A·x became the zero vector after ${rows.length} iteration${rows.length === 1 ? '' : 's'}, so the method cannot continue. Try another starting vector.`;
  else if (converged) answer = `Dominant eigenvalue ≈ ${sig4(lambda!)} after ${rows.length} iterations, eigenvector ≈ ${powerVec(vector!)}.`;
  else
    answer = `Not settled after ${rows.length} iteration${rows.length === 1 ? '' : 's'}: the last estimate is ${sig4(lambda!)}${last!.change === null ? '' : ` (change ${sig4(last!.change)})`}. Allow more iterations; if the vector keeps flipping, the two largest eigenvalues are equal in size.`;
  return { input, rows, converged, zero, lambda, vector, rayleigh, answer };
}
