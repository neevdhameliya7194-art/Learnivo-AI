/**
 * Pole placement by state feedback u = −Kx for ẋ = Ax + Bu with one input (order 2 or 3):
 *  - controllability matrix Co = [B AB A²B] and its rank;
 *  - the desired characteristic polynomial from the wanted closed-loop poles;
 *  - Ackermann's formula K = [0 … 0 1]·Co⁻¹·φ(A), with φ(A) the desired polynomial evaluated at A;
 *  - a check: the characteristic polynomial and eigenvalues of A − BK.
 * Deterministic, no AI.
 */
import { polyRoots, showPoly } from './signals';
import { matrixRank } from './statespace';
import { sig4 } from './thermo';

export interface PolePlaceRoot {
  re: number;
  im: number;
}

export interface PolePlaceInput {
  A: number[][];
  B: number[];
  poles: PolePlaceRoot[];
}

export interface PolePlaceResult {
  input: PolePlaceInput;
  n: number;
  co: number[][];
  rank: number;
  controllable: boolean;
  /** det(sI − A), highest power first. */
  openPoly: number[];
  openPoles: PolePlaceRoot[];
  /** The wanted characteristic polynomial, highest power first. */
  desiredPoly: number[];
  coInv: number[][] | null;
  phiA: number[][] | null;
  K: number[] | null;
  /** A − BK and its characteristic polynomial (when controllable). */
  acl: number[][] | null;
  closedPoly: number[] | null;
  closedPoles: PolePlaceRoot[];
  steps: string[];
  answer: string;
}

export const POLEPLACE_EXAMPLES = [
  { label: 'Double integrator, −2 ± 2j', A: '0 1; 0 0', B: '0; 1', poles: '−2 + 2j, −2 − 2j' },
  { label: 'Faster: −5, −5', A: '0 1; −2 −3', B: '0; 1', poles: '−5, −5' },
  { label: 'Third order (Ogata)', A: '0 1 0; 0 0 1; −1 −5 −6', B: '0; 0; 1', poles: '−2 ± 4j, −10' },
  { label: 'Not companion form', A: '1 2; 3 4', B: '1; 0', poles: '−1, −2' },
  { label: 'Not controllable', A: '−1 0; 0 −2', B: '1; 0', poles: '−3, −4' },
] as const;

const num = (s: string) => Number(s.trim().replace(/−/g, '-'));

function readRow(text: string): number[] | null {
  const parts = text.trim().split(/[\s,]+/).filter(Boolean);
  const v = parts.map(num);
  return parts.length && v.every(Number.isFinite) ? v : null;
}

const NUM = String.raw`(?:\d+\.?\d*|\.\d+)`;
const COMPLEX = new RegExp(String.raw`^([+-]?${NUM})?(?:([+-]|±)(?:j(${NUM})?|(${NUM})?j))?$`);

/** One pole token: −3, −2+4j, −2−j4, 3j, or −2±4j for a conjugate pair. */
function readPoles(token: string): PolePlaceRoot[] | null {
  const t = token.replace(/\s+/g, '').replace(/−/g, '-').replace(/\+-|-\+/g, '-');
  if (!t) return null;
  const pure = t.match(new RegExp(String.raw`^([+-]?)(?:j(${NUM})?|(${NUM})?j)$`));
  if (pure) {
    const mag = Number(pure[2] ?? pure[3] ?? '1');
    return [{ re: 0, im: pure[1] === '-' ? -mag : mag }];
  }
  const m = t.match(COMPLEX);
  if (!m || m[1] === undefined) return null;
  const re = Number(m[1]);
  if (!m[2]) return [{ re, im: 0 }];
  const mag = Number(m[3] ?? m[4] ?? '1');
  if (m[2] === '±') return [
    { re, im: mag },
    { re, im: -mag },
  ];
  return [{ re, im: m[2] === '-' ? -mag : mag }];
}

export function parsePolePlace(aText: string, bText: string, polesText: string): { values?: PolePlaceInput; error?: string } {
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
  if ([...A.flat(), ...B].some((x) => Math.abs(x) > 1000)) return { error: 'Keep every entry of A and B between −1000 and 1000.' };
  const poles: PolePlaceRoot[] = [];
  for (const token of polesText.split(/[,;]+/).map((x) => x.trim()).filter(Boolean)) {
    const p = readPoles(token);
    if (!p) return { error: `"${token}" is not a pole: write a real number such as −3 or a complex one such as −2 + 4j.` };
    poles.push(...p);
  }
  if (poles.length !== n) return { error: `Give exactly ${n} desired poles, one for each state (you gave ${poles.length}).` };
  if (poles.some((p) => Math.abs(p.re) > 100 || Math.abs(p.im) > 100)) return { error: 'Keep every pole within 100 of the origin.' };
  const left = poles.filter((p) => p.im !== 0);
  for (const p of left) {
    const want = left.filter((q) => q.re === p.re && q.im === -p.im).length;
    const have = left.filter((q) => q.re === p.re && q.im === p.im).length;
    if (want !== have) return { error: 'Complex poles must come in conjugate pairs, such as −2 + 4j, −2 − 4j (or −2 ± 4j).' };
  }
  return { values: { A, B, poles } };
}

const clean = (v: number) => (Math.abs(v) < 1e-9 ? 0 : v);
const matVec = (A: number[][], x: number[]) => A.map((r) => r.reduce((s, a, j) => s + a * x[j]!, 0));
const matMul = (X: number[][], Y: number[][]) => X.map((r) => Y[0]!.map((_, j) => r.reduce((s, a, k) => s + a * Y[k]![j]!, 0)));
const eye = (n: number): number[][] => Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));

/** det(sI − M) by the Faddeev–LeVerrier method, highest power first. */
export function polePlaceCharPoly(M: number[][]): number[] {
  const n = M.length;
  const out = [1];
  let Mk = eye(n);
  for (let k = 1; k <= n; k++) {
    const AM = matMul(M, Mk);
    const ck = -AM.reduce((s, r, i) => s + r[i]!, 0) / k;
    out.push(clean(ck));
    Mk = AM.map((r, i) => r.map((v, j) => v + (i === j ? ck : 0)));
  }
  return out;
}

/** Inverse by Gauss–Jordan elimination with partial pivoting; null when singular. */
function inverse(M: number[][]): number[][] | null {
  const n = M.length;
  const a = M.map((r, i) => [...r, ...eye(n)[i]!]);
  const scale = Math.max(1, ...M.flat().map(Math.abs));
  for (let col = 0; col < n; col++) {
    let p = col;
    for (let i = col + 1; i < n; i++) if (Math.abs(a[i]![col]!) > Math.abs(a[p]![col]!)) p = i;
    if (Math.abs(a[p]![col]!) <= 1e-9 * scale) return null;
    [a[col], a[p]] = [a[p]!, a[col]!];
    const d = a[col]![col]!;
    a[col] = a[col]!.map((v) => v / d);
    for (let i = 0; i < n; i++)
      if (i !== col) {
        const f = a[i]![col]!;
        a[i] = a[i]!.map((v, j) => v - f * a[col]![j]!);
      }
  }
  return a.map((r) => r.slice(n).map(clean));
}

function roots(poly: number[]): PolePlaceRoot[] {
  return polyRoots(poly)
    .map((z) => ({ re: clean(Math.round(z.re * 1e6) / 1e6), im: clean(Math.round(z.im * 1e6) / 1e6) }))
    .sort((a, b) => b.re - a.re || b.im - a.im);
}

export const polePlaceRootText = (z: PolePlaceRoot) => (Math.abs(z.im) < 1e-6 ? sig4(z.re) : `${sig4(z.re)} ${z.im < 0 ? '−' : '+'} ${sig4(Math.abs(z.im))}j`);
const list = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);
export const polePlaceMatrix = (M: number[][]) => `[${M.map((r) => r.map(sig4).join(' ')).join('; ')}]`;

export function solvePolePlace(input: PolePlaceInput): PolePlaceResult {
  const { A, B, poles } = input;
  const n = A.length;
  const cols: number[][] = [B];
  for (let k = 1; k < n; k++) cols.push(matVec(A, cols[k - 1]!));
  const co = A.map((_, i) => cols.map((c) => clean(c[i]!)));
  const rank = matrixRank(co);
  const controllable = rank === n;
  const openPoly = polePlaceCharPoly(A);
  const openPoles = roots(openPoly);

  // Desired polynomial: multiply out (s − p) with complex arithmetic and keep the real parts.
  let dp: PolePlaceRoot[] = [{ re: 1, im: 0 }];
  for (const p of poles) {
    const next: PolePlaceRoot[] = [...dp.map((c) => ({ ...c })), { re: 0, im: 0 }];
    for (let i = 0; i < dp.length; i++) {
      next[i + 1]!.re -= dp[i]!.re * p.re - dp[i]!.im * p.im;
      next[i + 1]!.im -= dp[i]!.re * p.im + dp[i]!.im * p.re;
    }
    dp = next;
  }
  const desiredPoly = dp.map((c) => clean(Math.round(c.re * 1e9) / 1e9));

  const colNames = n === 2 ? 'B AB' : 'B AB A²B';
  const steps = [
    `Open loop: det(sI − A) = ${showPoly(openPoly)}, poles ${list(openPoles.map(polePlaceRootText))}.`,
    `Co = [${colNames}] = ${polePlaceMatrix(co)}, rank ${rank} of ${n}: ${controllable ? 'controllable, so every pole can be placed' : 'not controllable'}.`,
    `Wanted: ${poles.map((p) => `(s − (${polePlaceRootText(p)}))`).join('')} = ${showPoly(desiredPoly)}.`,
  ];

  if (!controllable) {
    return {
      input, n, co, rank, controllable, openPoly, openPoles, desiredPoly,
      coInv: null, phiA: null, K: null, acl: null, closedPoly: null, closedPoles: [],
      steps: [...steps, 'Co is singular, so Ackermann’s formula cannot be used. Feedback cannot move an uncontrollable mode: its eigenvalue stays a pole of A − BK whatever K is.'],
      answer: `Not controllable (rank Co = ${rank} of ${n}): no state feedback can place ${n === 2 ? 'both' : 'all 3'} poles, because an uncontrollable mode keeps its open-loop pole.`,
    };
  }

  const coInv = inverse(co)!;
  // φ(A) = Aⁿ + α1·Aⁿ⁻¹ + … + αn·I, by Horner's rule on matrices.
  let phi = eye(n).map((r) => r.map((v) => v * desiredPoly[0]!));
  for (let k = 1; k <= n; k++) phi = matMul(phi, A).map((r, i) => r.map((v, j) => v + (i === j ? desiredPoly[k]! : 0)));
  const phiA = phi.map((r) => r.map(clean));
  const lastRow = coInv[n - 1]!;
  const K = phiA[0]!.map((_, j) => clean(Math.round(lastRow.reduce((s, v, i) => s + v * phiA[i]![j]!, 0) * 1e9) / 1e9));
  const acl = A.map((r, i) => r.map((v, j) => clean(v - B[i]! * K[j]!)));
  const closedPoly = polePlaceCharPoly(acl).map((c) => clean(Math.round(c * 1e6) / 1e6));
  const closedPoles = roots(closedPoly);
  const kText = `[${K.map(sig4).join(' ')}]`;
  steps.push(
    `Co⁻¹ = ${polePlaceMatrix(coInv)}; its last row is [${lastRow.map(sig4).join(' ')}].`,
    `φ(A) = ${n === 2 ? 'A² + α1·A + α2·I' : 'A³ + α1·A² + α2·A + α3·I'} with α = ${desiredPoly.slice(1).map(sig4).join(', ')}: ${polePlaceMatrix(phiA)}.`,
    `Ackermann: K = [${n === 2 ? '0 1' : '0 0 1'}]·Co⁻¹·φ(A) = ${kText}.`,
    `Check: A − BK = ${polePlaceMatrix(acl)}, det(sI − (A − BK)) = ${showPoly(closedPoly)}, poles ${list(closedPoles.map(polePlaceRootText))}.`,
  );
  const answer = `K = ${kText} places the closed-loop poles at ${list(poles.map(polePlaceRootText))}: det(sI − (A − BK)) = ${showPoly(desiredPoly)}.`;
  return { input, n, co, rank, controllable, openPoly, openPoles, desiredPoly, coInv, phiA, K, acl, closedPoly, closedPoles, steps, answer };
}
