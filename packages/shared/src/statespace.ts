/**
 * State-space models ẋ = Ax + Bu, y = Cx with one input and one output (order 2 or 3):
 * Kalman's controllability and observability tests, the characteristic polynomial and transfer
 * function G(s) = C(sI − A)⁻¹B by the Faddeev–LeVerrier method, poles, zeros and stability.
 * Deterministic, no AI.
 */
import { polyRoots, showPoly } from './signals';
import { sig4 } from './thermo';

export interface StateSpaceInput {
  A: number[][];
  B: number[];
  C: number[];
}

export interface StateSpaceRoot {
  re: number;
  im: number;
}

export interface StateSpaceResult {
  input: StateSpaceInput;
  n: number;
  /** Columns B, AB, A²B laid out as an n × n matrix. */
  qc: number[][];
  /** Rows C, CA, CA². */
  qo: number[][];
  rankC: number;
  rankO: number;
  controllable: boolean;
  observable: boolean;
  /** det(sI − A), highest power first (leading 1). */
  charPoly: number[];
  /** Numerator of G(s), highest power first (length n). */
  num: number[];
  poles: StateSpaceRoot[];
  zeros: StateSpaceRoot[];
  stability: 'stable' | 'unstable' | 'marginal';
  /** Poles that a zero cancels (to 4 decimal places). */
  cancelled: StateSpaceRoot[];
  gText: string;
  steps: string[];
  answer: string;
}

const num = (s: string) => Number(s.trim().replace(/−/g, '-'));

function readRow(text: string): number[] | null {
  const parts = text.trim().split(/[\s,]+/).filter(Boolean);
  const v = parts.map(num);
  return parts.length && v.every(Number.isFinite) ? v : null;
}

export function parseStateSpace(aText: string, bText: string, cText: string): { values?: StateSpaceInput; error?: string } {
  const rows = aText.split(/[;\n]+/).map((r) => r.trim()).filter(Boolean);
  if (rows.length < 2 || rows.length > 3) return { error: 'A must have 2 or 3 rows, separated by semicolons, such as 0 1; −2 −3.' };
  const A: number[][] = [];
  for (const r of rows) {
    const v = readRow(r);
    if (!v) return { error: `"${r}" in A is not a row of numbers.` };
    A.push(v);
  }
  const n = A.length;
  if (A.some((r) => r.length !== n)) return { error: `A must be square: ${n} rows of ${n} numbers each.` };
  const B = readRow(bText.replace(/;/g, ' '));
  if (!B || B.length !== n) return { error: `B must be a column of ${n} numbers, such as ${n === 2 ? '0; 1' : '0; 0; 1'}.` };
  const C = readRow(cText.replace(/;/g, ' '));
  if (!C || C.length !== n) return { error: `C must be a row of ${n} numbers, such as ${n === 2 ? '1 0' : '1 0 0'}.` };
  if ([...A.flat(), ...B, ...C].some((x) => Math.abs(x) > 1000)) return { error: 'Keep every entry between −1000 and 1000.' };
  return { values: { A, B, C } };
}

const matVec = (A: number[][], x: number[]) => A.map((r) => r.reduce((s, a, j) => s + a * x[j]!, 0));
const vecMat = (x: number[], A: number[][]) => A[0]!.map((_, j) => x.reduce((s, xi, i) => s + xi * A[i]![j]!, 0));
const matMul = (X: number[][], Y: number[][]) => X.map((r) => Y[0]!.map((_, j) => r.reduce((s, a, k) => s + a * Y[k]![j]!, 0)));

/** Rank by Gaussian elimination with partial pivoting and a relative tolerance. */
export function matrixRank(M: number[][]): number {
  const m = M.map((r) => r.slice());
  const rows = m.length;
  const cols = m[0]!.length;
  const scale = Math.max(1, ...m.flat().map(Math.abs));
  let rank = 0;
  for (let col = 0; col < cols && rank < rows; col++) {
    let p = rank;
    for (let i = rank + 1; i < rows; i++) if (Math.abs(m[i]![col]!) > Math.abs(m[p]![col]!)) p = i;
    if (Math.abs(m[p]![col]!) <= 1e-9 * scale) continue;
    [m[rank], m[p]] = [m[p]!, m[rank]!];
    for (let i = rank + 1; i < rows; i++) {
      const f = m[i]![col]! / m[rank]![col]!;
      for (let j = col; j < cols; j++) m[i]![j]! -= f * m[rank]![j]!;
    }
    rank++;
  }
  return rank;
}

const clean = (v: number) => (Math.abs(v) < 1e-9 ? 0 : v);
const rootText = (z: StateSpaceRoot) => (Math.abs(z.im) < 1e-6 ? sig4(z.re) : `${sig4(z.re)} ${z.im < 0 ? '−' : '+'} ${sig4(Math.abs(z.im))}j`);
const list = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);

function roots(poly: number[]): StateSpaceRoot[] {
  let p = poly.slice();
  while (p.length && Math.abs(p[0]!) < 1e-9) p = p.slice(1);
  if (p.length < 2) return [];
  return polyRoots(p)
    .map((z) => ({ re: clean(Math.round(z.re * 1e6) / 1e6), im: clean(Math.round(z.im * 1e6) / 1e6) }))
    .sort((a, b) => b.re - a.re || b.im - a.im);
}

export function solveStateSpace(input: StateSpaceInput): StateSpaceResult {
  const { A, B, C } = input;
  const n = A.length;
  // Controllability: columns B, AB, A²B. Observability: rows C, CA, CA².
  const cols: number[][] = [B];
  const orows: number[][] = [C];
  for (let k = 1; k < n; k++) {
    cols.push(matVec(A, cols[k - 1]!));
    orows.push(vecMat(orows[k - 1]!, A));
  }
  const qc = A.map((_, i) => cols.map((c) => clean(c[i]!)));
  const qo = orows.map((r) => r.map(clean));
  const rankC = matrixRank(qc);
  const rankO = matrixRank(qo);

  // Faddeev–LeVerrier: adj(sI − A) = Σ M_k s^(n−k), det(sI − A) = Σ c_k s^(n−k).
  const I = A.map((r, i) => r.map((_, j) => (i === j ? 1 : 0)));
  const charPoly = [1];
  const Ms: number[][][] = [I];
  for (let k = 1; k <= n; k++) {
    const AM = matMul(A, Ms[k - 1]!);
    const ck = -AM.reduce((s, r, i) => s + r[i]!, 0) / k;
    charPoly.push(clean(ck));
    if (k < n) Ms.push(AM.map((r, i) => r.map((v, j) => v + (i === j ? ck : 0))));
  }
  const numPoly = Ms.map((M) => clean(vecMat(C, M).reduce((s, v, j) => s + v * B[j]!, 0)));
  const poles = roots(charPoly);
  const zeros = roots(numPoly);
  const maxRe = Math.max(...poles.map((p) => p.re));
  const stability = maxRe < -1e-6 ? 'stable' : maxRe > 1e-6 ? 'unstable' : 'marginal';
  const near = (a: StateSpaceRoot, b: StateSpaceRoot) => Math.abs(a.re - b.re) < 1e-4 && Math.abs(a.im - b.im) < 1e-4;
  const cancelled = poles.filter((p) => zeros.some((z) => near(p, z)));
  const top = showPoly(numPoly);
  const gText = top === '0' ? 'G(s) = 0' : `G(s) = (${top}) ÷ (${showPoly(charPoly)})`;

  const mat = (M: number[][]) => `[${M.map((r) => r.map(sig4).join(' ')).join('; ')}]`;
  const controllable = rankC === n;
  const observable = rankO === n;
  const steps = [
    `Qc = [B ${n === 2 ? 'AB' : 'AB A²B'}] = ${mat(qc)}, rank ${rankC} of ${n}: ${controllable ? 'controllable' : 'not controllable'}.`,
    `Qo = [C; CA${n === 3 ? '; CA²' : ''}] = ${mat(qo)}, rank ${rankO} of ${n}: ${observable ? 'observable' : 'not observable'}.`,
    `det(sI − A) = ${showPoly(charPoly)}, so the poles (eigenvalues of A) are ${list(poles.map(rootText))}.`,
    `${gText}${zeros.length ? `, with zero${zeros.length === 1 ? '' : 's'} at ${list(zeros.map(rootText))}` : ''}.`,
  ];
  if (cancelled.length) {
    steps.push(
      `The zero at ${list(cancelled.map(rootText))} cancels the pole there: that mode is ${!controllable && !observable ? 'uncontrollable or unobservable' : !controllable ? 'uncontrollable' : 'unobservable'}, so it never shows in G(s), which has lower order than A.`,
    );
  }
  steps.push(
    stability === 'stable'
      ? 'Every pole has a negative real part, so the system is asymptotically stable.'
      : stability === 'unstable'
        ? 'A pole has a positive real part, so the system is unstable.'
        : 'The rightmost poles lie on the imaginary axis: not asymptotically stable (at best marginally stable).',
  );
  const answer = `${controllable ? 'Controllable' : 'Not controllable'} (rank Qc = ${rankC} of ${n}) and ${observable ? 'observable' : 'not observable'} (rank Qo = ${rankO} of ${n}); the system is ${stability === 'marginal' ? 'marginally stable at best' : stability}.`;
  return { input, n, qc, qo, rankC, rankO, controllable, observable, charPoly, num: numPoly, poles, zeros, stability, cancelled, gText, steps, answer };
}
