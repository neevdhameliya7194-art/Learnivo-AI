/**
 * The Cayley–Hamilton theorem for a 2×2 or 3×3 matrix: every square matrix satisfies its own
 * characteristic equation.
 *   2×2: λ² − tr(A)·λ + det(A) = 0, so A² − tr(A)·A + det(A)·I = 0.
 *   3×3: λ³ − tr(A)·λ² + (sum of principal 2×2 minors)·λ − det(A) = 0.
 * From it: A⁻¹ = (A^(k−1) + a_(k−1)·A^(k−2) + … + a1·I) ÷ (−a0) when det ≠ 0, and any power Aⁿ is
 * r(A), where r(λ) is the remainder of λⁿ divided by the characteristic polynomial (degree < k).
 * Deterministic, no AI.
 */
import { parseEigenMatrix } from './eigen';

export const CAYLEY_LIMITS = { maxPower: 12 } as const;

export interface CayleyInput {
  m: number[][];
  /** The power n for Aⁿ. */
  n: number;
}

export interface CayleyResult {
  input: CayleyInput;
  /** Monic characteristic polynomial, highest power first: [1, a_(k−1), …, a0]. */
  poly: number[];
  det: number;
  /** A², (A³), and p(A) which must be the zero matrix. */
  powers: number[][][];
  pOfA: number[][];
  /** A⁻¹, or null when det = 0. */
  inverse: number[][] | null;
  /** (A^(k−1) + … + a1·I): A⁻¹ = this ÷ (−a0). */
  inverseNumerator: number[][] | null;
  /** Remainder of λⁿ mod p(λ), lowest power first. */
  remainder: number[];
  /** Aⁿ = r(A). */
  power: number[][];
  lines: string[];
  answer: string;
}

/** Whole numbers exactly, other values with 4 significant figures; "−" for negatives. */
export function showCayley(x: number): string {
  if (Math.abs(x) < 1e-9) return '0';
  const r = Math.round(x);
  const s = Math.abs(x - r) < 1e-9 * Math.max(1, Math.abs(x)) && Math.abs(r) < 1e15 ? String(r) : String(Number(x.toPrecision(4)));
  return s.replace('-', '−');
}

const mul = (a: number[][], b: number[][]) => a.map((row) => b[0]!.map((_, j) => row.reduce((acc, v, k) => acc + v * b[k]![j]!, 0)));
const eye = (k: number) => Array.from({ length: k }, (_, i) => Array.from({ length: k }, (_, j) => (i === j ? 1 : 0)));
const add = (a: number[][], b: number[][], s = 1) => a.map((row, i) => row.map((v, j) => v + s * b[i]![j]! + 0));
const scale = (a: number[][], s: number) => a.map((row) => row.map((v) => v * s));
export const showCayleyMatrix = (a: number[][]) => `[${a.map((row) => row.map(showCayley).join(' ')).join('; ')}]`;

/** "λ³ − 6λ² + 9λ − 4" from monic coefficients, highest first. */
export function showCharPoly(poly: number[], x = 'λ'): string {
  const k = poly.length - 1;
  const sup = ['', '', '²', '³'];
  let s = '';
  poly.forEach((c, i) => {
    const pow = k - i;
    if (Math.abs(c) < 1e-12) return;
    const body = pow === 0 ? showCayley(Math.abs(c)) : `${Math.abs(c) === 1 ? '' : showCayley(Math.abs(c))}${x}${sup[pow]}`;
    s += s ? ` ${c < 0 ? '−' : '+'} ${body}` : `${c < 0 ? '−' : ''}${body}`;
  });
  return s || '0';
}

export function parseCayley(matrixText: string, powerText: string): { values?: CayleyInput; error?: string } {
  const pm = parseEigenMatrix(matrixText);
  if (pm.error) return { error: pm.error };
  const n = Number(powerText.trim());
  if (!Number.isInteger(n) || n < 2 || n > CAYLEY_LIMITS.maxPower) return { error: `The power n must be a whole number from 2 to ${CAYLEY_LIMITS.maxPower}.` };
  return { values: { m: pm.m!, n } };
}

export function solveCayley(input: CayleyInput): CayleyResult {
  const { m: A, n } = input;
  const k = A.length;
  const tr = A.reduce((s, row, i) => s + row[i]!, 0);
  let poly: number[];
  let det: number;
  let minors = 0;
  if (k === 2) {
    det = A[0]![0]! * A[1]![1]! - A[0]![1]! * A[1]![0]!;
    poly = [1, -tr, det];
  } else {
    const m2 = (i: number, j: number) => A[i]![i]! * A[j]![j]! - A[i]![j]! * A[j]![i]!;
    minors = m2(0, 1) + m2(0, 2) + m2(1, 2);
    det =
      A[0]![0]! * (A[1]![1]! * A[2]![2]! - A[1]![2]! * A[2]![1]!) -
      A[0]![1]! * (A[1]![0]! * A[2]![2]! - A[1]![2]! * A[2]![0]!) +
      A[0]![2]! * (A[1]![0]! * A[2]![1]! - A[1]![1]! * A[2]![0]!);
    poly = [1, -tr, minors, -det];
  }
  // Powers A^0 … A^k.
  const pw: number[][][] = [eye(k), A];
  for (let p = 2; p <= k; p++) pw.push(mul(pw[p - 1]!, A));
  let pOfA = pw[k]!.map((r) => r.slice());
  for (let i = 1; i <= k; i++) pOfA = add(pOfA, pw[k - i]!, poly[i]!);
  // Inverse: A·(A^(k−1) + a_(k−1)A^(k−2) + … + a1 I) = −a0 I.
  const a0 = poly[k]!;
  let inverseNumerator: number[][] | null = null;
  let inverse: number[][] | null = null;
  if (Math.abs(det) > 1e-12) {
    let num = pw[k - 1]!.map((r) => r.slice());
    for (let i = 1; i < k; i++) num = add(num, pw[k - 1 - i]!, poly[i]!);
    inverseNumerator = num;
    inverse = scale(num, -1 / a0);
  }
  // λⁿ mod p(λ): keep coefficients of λ^0 … λ^(k−1).
  let rem: number[] = Array.from({ length: k }, (_, i) => (i === 0 ? 1 : 0));
  for (let p = 1; p <= n; p++) {
    const top = rem[k - 1]!;
    const shifted = [0, ...rem.slice(0, k - 1)];
    // λ^k ≡ −(a_(k−1)λ^(k−1) + … + a0).
    rem = shifted.map((v, i) => v - top * poly[k - i]!);
  }
  let power = scale(eye(k), 0);
  rem.forEach((c, i) => (power = add(power, pw[i]!, c)));
  const term = (c: number, i: number, first: boolean, names = ['I', 'A', 'A²']) => {
    if (Math.abs(c) < 1e-12) return '';
    const mag = Math.abs(c) === 1 ? '' : showCayley(Math.abs(c));
    const name = names[i]!;
    return `${first ? (c < 0 ? '−' : '') : c < 0 ? ' − ' : ' + '}${name === '' && !mag ? '1' : mag}${name}`;
  };
  const rPoly = (names?: string[]) => {
    let s = '';
    for (let i = k - 1; i >= 0; i--) s += term(rem[i]!, i, s === '', names);
    return s || '0';
  };
  const eq = `${showCharPoly(poly, 'A')}${Math.abs(poly[k]!) > 1e-12 ? 'I' : ''}`;
  const lines = [
    k === 2
      ? `Characteristic equation |A − λI| = λ² − (trace)λ + det = ${showCharPoly(poly)} = 0 (trace ${showCayley(tr)}, det ${showCayley(det)})`
      : `Characteristic equation |A − λI| = λ³ − (trace)λ² + (sum of principal minors)λ − det = ${showCharPoly(poly)} = 0 (trace ${showCayley(tr)}, minors ${showCayley(minors)}, det ${showCayley(det)})`,
    ...pw.slice(2).map((p, i) => `A${i === 0 ? '²' : '³'} = ${showCayleyMatrix(p)}`),
    `Cayley–Hamilton: ${eq} = ${showCayleyMatrix(pOfA)}, the zero matrix`,
    inverse
      ? `Multiply by A⁻¹: A⁻¹ = (${k === 2 ? `A${term(poly[1]!, 0, false)}` : `A²${term(poly[1]!, 1, false)}${term(poly[2]!, 0, false)}`}) ÷ ${showCayley(-a0)} = ${-a0 < 0 ? '−' : ''}(1/${showCayley(Math.abs(a0))}) ${showCayleyMatrix(inverseNumerator!)}`
      : 'det A = 0, so A has no inverse (the constant term of the equation is 0)',
    `λ^${n} ÷ (${showCharPoly(poly)}) leaves the remainder ${rPoly(['', 'λ', 'λ²'])}, so A^${n} = ${rPoly()} = ${showCayleyMatrix(power)}`,
  ];
  const answer = `${eq} = 0; ${inverse ? `A⁻¹ = ${showCayleyMatrix(inverse)}` : 'A is singular'}; A^${n} = ${showCayleyMatrix(power)}.`;
  return { input, poly, det: det + 0, powers: pw.slice(2), pOfA, inverse, inverseNumerator, remainder: rem, power, lines, answer };
}
