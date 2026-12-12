/**
 * Iterative solution of linear equations: Jacobi and Gauss–Seidel for 2 or 3 unknowns.
 * Every iteration with the largest change, the stopping rule, a diagonal dominance check and
 * the exact solution by elimination for comparison. Deterministic, no AI.
 */

export type IterMethod = 'jacobi' | 'seidel';
export const ITER_METHODS: { id: IterMethod; name: string }[] = [
  { id: 'jacobi', name: 'Jacobi' },
  { id: 'seidel', name: 'Gauss–Seidel' },
];
export const ITER_LIMITS = { maxIterations: 50, maxValue: 1e6, minTol: 1e-8, maxTol: 1 } as const;
const VARS = ['x', 'y', 'z'];

export interface IterInput {
  /** Coefficient rows, 2×2 or 3×3. */
  a: number[][];
  b: number[];
  tol: number;
}

export interface IterRun {
  /** Values after each iteration; rows[0] is the starting guess (all 0). */
  rows: number[][];
  /** Largest change |new − old| in each iteration (index 0 is unused). */
  change: number[];
  converged: boolean;
  diverged: boolean;
  iterations: number;
}

export interface IterResult {
  input: IterInput;
  n: number;
  dominant: boolean;
  /** Rows that are not strictly diagonally dominant (0-based). */
  weakRows: number[];
  jacobi: IterRun;
  seidel: IterRun;
  /** The exact solution by elimination, or undefined when the system is singular. */
  exact?: number[];
  /** The update formula for each unknown. */
  formulas: string[];
  answer: string;
}

/** Four significant figures, without trailing zeros, with a true minus sign. */
export const showIter = (x: number): string => {
  if (!Number.isFinite(x)) return '—';
  if (Math.abs(x) < 1e-12) return '0';
  return String(Number(x.toPrecision(4))).replace('-', '−');
};

function run(a: number[][], b: number[], tol: number, seidel: boolean): IterRun {
  const n = b.length;
  let x = new Array<number>(n).fill(0);
  const rows = [x.slice()];
  const change = [0];
  let converged = false;
  let diverged = false;
  for (let it = 1; it <= ITER_LIMITS.maxIterations; it++) {
    const next = x.slice();
    for (let i = 0; i < n; i++) {
      let s = b[i]!;
      for (let j = 0; j < n; j++) if (j !== i) s -= a[i]![j]! * (seidel ? next[j]! : x[j]!);
      next[i] = s / a[i]![i]!;
    }
    const d = Math.max(...next.map((v, i) => Math.abs(v - x[i]!)));
    rows.push(next);
    change.push(d);
    x = next;
    if (!next.every(Number.isFinite) || next.some((v) => Math.abs(v) > 1e12)) {
      diverged = true;
      break;
    }
    if (d < tol) {
      converged = true;
      break;
    }
  }
  return { rows, change, converged, diverged, iterations: rows.length - 1 };
}

/** Gaussian elimination with partial pivoting. */
function exactSolve(a: number[][], b: number[]): number[] | undefined {
  const n = b.length;
  const m = a.map((row, i) => [...row, b[i]!]);
  for (let col = 0; col < n; col++) {
    let p = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(m[r]![col]!) > Math.abs(m[p]![col]!)) p = r;
    if (Math.abs(m[p]![col]!) < 1e-12) return undefined;
    [m[col], m[p]] = [m[p]!, m[col]!];
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const f = m[r]![col]! / m[col]![col]!;
      for (let c = col; c <= n; c++) m[r]![c]! -= f * m[col]![c]!;
    }
  }
  return m.map((row, i) => row[n]! / row[i]!);
}

function formula(a: number[][], b: number[], i: number): string {
  const n = b.length;
  const terms = [showIter(b[i]!)];
  for (let j = 0; j < n; j++) {
    if (j === i || a[i]![j] === 0) continue;
    const c = a[i]![j]!;
    terms.push(`${c > 0 ? '−' : '+'} ${Math.abs(c) === 1 ? '' : showIter(Math.abs(c))}${VARS[j]}`);
  }
  return `${VARS[i]} = (${terms.join(' ')}) / ${showIter(a[i]![i]!)}`;
}

/** Rows like "10 1 1 12": the coefficients and then the right-hand side. An empty third row means 2 unknowns. */
export function parseIter(rowTexts: string[], tolText: string): { values?: IterInput; error?: string } {
  const texts = rowTexts.filter((t, i) => i < 2 || t.trim() !== '');
  const n = texts.length;
  const a: number[][] = [];
  const b: number[] = [];
  for (let i = 0; i < n; i++) {
    const parts = texts[i]!.split(/[\s,;|=]+/).filter(Boolean);
    if (parts.length === 0) return { error: `Equation ${i + 1} is empty. Type ${n + 1} numbers: ${n} coefficients and the right-hand side.` };
    const nums: number[] = [];
    for (const p of parts) {
      const t = p.replace(/−/g, '-');
      if (!/^-?(\d+\.?\d*|\.\d+)$/.test(t)) return { error: `Equation ${i + 1}: "${p}" is not a number.` };
      const v = Number(t);
      if (Math.abs(v) > ITER_LIMITS.maxValue) return { error: `Equation ${i + 1}: ${p} is too large.` };
      nums.push(v);
    }
    if (nums.length !== n + 1) return { error: `Equation ${i + 1} has ${nums.length} number${nums.length === 1 ? '' : 's'}; with ${n} unknowns type ${n + 1}: ${n} coefficients and the right-hand side.` };
    if (nums[i] === 0) return { error: `The coefficient of ${VARS[i]} in equation ${i + 1} is 0, so ${VARS[i]} cannot be found from it. Reorder the equations so every diagonal coefficient is non-zero.` };
    a.push(nums.slice(0, n));
    b.push(nums[n]!);
  }
  const tolT = tolText.trim();
  if (!/^(\d+\.?\d*|\.\d+)(e-?\d+)?$/i.test(tolT)) return { error: 'Type the tolerance as a small positive number, such as 0.001.' };
  const tol = Number(tolT);
  if (!(tol >= ITER_LIMITS.minTol && tol <= ITER_LIMITS.maxTol)) return { error: 'Use a tolerance between 0.00000001 and 1.' };
  return { values: { a, b, tol } };
}

export function solveIter(input: IterInput): IterResult {
  const { a, b, tol } = input;
  const n = b.length;
  const weakRows: number[] = [];
  for (let i = 0; i < n; i++) {
    const off = a[i]!.reduce((s, v, j) => (j === i ? s : s + Math.abs(v)), 0);
    if (Math.abs(a[i]![i]!) <= off) weakRows.push(i);
  }
  const jacobi = run(a, b, tol, false);
  const seidel = run(a, b, tol, true);
  const exact = exactSolve(a, b);
  const formulas = b.map((_, i) => formula(a, b, i));
  const vals = (row: number[]) => row.map((v, i) => `${VARS[i]} = ${showIter(v)}`).join(', ');
  const say = (name: string, r: IterRun) => (r.converged ? `${name} ${r.iterations} iteration${r.iterations === 1 ? '' : 's'}` : r.diverged ? `${name} diverges` : `${name} has not settled after ${r.iterations} iterations`);
  let answer: string;
  if (seidel.converged) answer = `${vals(seidel.rows.at(-1)!)} (${say('Gauss–Seidel', seidel)}, ${say('Jacobi', jacobi)})`;
  else if (jacobi.converged) answer = `${vals(jacobi.rows.at(-1)!)} (${say('Jacobi', jacobi)}, ${say('Gauss–Seidel', seidel)})`;
  else answer = `Neither method settles: ${say('Jacobi', jacobi)}, ${say('Gauss–Seidel', seidel)}`;
  return { input, n, dominant: weakRows.length === 0, weakRows, jacobi, seidel, exact, formulas, answer };
}
