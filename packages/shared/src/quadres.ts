/**
 * Quadratic residues: does x² ≡ a (mod n) have a solution, for odd n?
 *   Jacobi symbol (a/n) by the rules of quadratic reciprocity:
 *     (a/n) depends only on a mod n
 *     (2/n) = +1 if n mod 8 is 1 or 7, −1 if it is 3 or 5
 *     (m/n) = (n/m) for odd m, n without common factor; the sign turns only if both are 3 mod 4
 *   n prime: +1 = residue, −1 = no residue. n composite: −1 = no residue, +1 proves nothing.
 * The solutions are also found by trying every x. Deterministic, no AI.
 */

export const QRES_LIMITS = { n: 9999, a: 99999, grid: 101 } as const;

export interface QresInput {
  a: number;
  n: number;
}

export interface QresStep {
  /** Symbol before the step. */
  top: number;
  bottom: number;
  /** Sign in front, after the step. */
  sign: 1 | -1;
  note: string;
}

export interface QresResult {
  input: QresInput;
  reduced: number;
  prime: boolean;
  steps: QresStep[];
  symbol: -1 | 0 | 1;
  /** Every x from 0 to n − 1 with x² ≡ a. */
  roots: number[];
  /** Nonzero values that are squares of numbers without a common factor with n, sorted. */
  residues: number[];
  /** a^((n − 1)/2) mod n for prime n. */
  euler: number | null;
  answer: string;
}

const gcdQres = (a: number, b: number): number => (b ? gcdQres(b, a % b) : a);
const mn = (v: number) => String(v).replace('-', '−');

export function parseQres(aText: string, nText: string): { values?: QresInput; error?: string } {
  const at = aText.trim().replace('−', '-');
  const a = /^-?\d{1,5}$/.test(at) ? Number(at) : NaN;
  if (!Number.isFinite(a)) return { error: `The number a must be whole, from −${QRES_LIMITS.a} to ${QRES_LIMITS.a}.` };
  const n = /^\d{1,5}$/.test(nText.trim()) ? Number(nText) : NaN;
  if (!(n >= 3 && n <= QRES_LIMITS.n) || n % 2 === 0) return { error: `The modulus n must be an odd number from 3 to ${QRES_LIMITS.n}.` };
  return { values: { a: a === 0 ? 0 : a, n } };
}

export function jacobiSteps(a0: number, n0: number): { steps: QresStep[]; symbol: -1 | 0 | 1 } {
  let [a, n] = [a0, n0];
  let sign: 1 | -1 = 1;
  const steps: QresStep[] = [];
  const show = (x: number, y: number) => `(${mn(x)}/${y})`;
  const front = () => (sign === 1 ? '' : '−');
  if (a < 0 || a >= n) {
    const r = ((a % n) + n) % n;
    steps.push({ top: a, bottom: n, sign, note: `Only the remainder counts: ${mn(a)} mod ${n} = ${r}, so ${show(a, n)} = ${show(r, n)}.` });
    a = r;
  }
  while (a !== 0 && a !== 1) {
    let k = 0;
    let odd = a;
    while (odd % 2 === 0) (odd /= 2), k++;
    if (k) {
      const two = n % 8 === 1 || n % 8 === 7 ? 1 : -1;
      const flip = k % 2 === 1 && two === -1;
      if (flip) sign = sign === 1 ? -1 : 1;
      steps.push({ top: a, bottom: n, sign, note: `${a} = 2${k > 1 ? `^${k}` : ''} × ${odd}. ${n} mod 8 = ${n % 8}, so (2/${n}) = ${two === 1 ? '+1' : '−1'}${k > 1 ? `, and ${k} of them give ${flip ? '−1' : '+1'}` : ''}. Now ${front()}${show(odd, n)}.` });
      a = odd;
      continue;
    }
    const both = a % 4 === 3 && n % 4 === 3;
    if (both) sign = sign === 1 ? -1 : 1;
    steps.push({ top: a, bottom: n, sign, note: `Turn it over: ${a} mod 4 = ${a % 4} and ${n} mod 4 = ${n % 4}, so the sign ${both ? 'changes, because both are 3' : 'stays'}. Then ${n} mod ${a} = ${n % a}. Now ${front()}${show(n % a, a)}.` });
    [a, n] = [n % a, a];
  }
  const symbol = a === 0 ? 0 : sign;
  steps.push({ top: a, bottom: n, sign, note: a === 0 ? `The top is 0: the two numbers have the common factor ${n}, so the symbol is 0.` : `(1/${n}) = 1${sign === 1 ? '' : ', with a minus in front'}, so the symbol is ${sign === 1 ? '+1' : '−1'}.` });
  return { steps, symbol };
}

export function solveQres(input: QresInput): QresResult {
  const { a, n } = input;
  const reduced = ((a % n) + n) % n;
  let prime = true;
  for (let d = 3; d * d <= n; d += 2) if (n % d === 0) prime = false;
  const { steps, symbol } = jacobiSteps(a, n);
  const roots: number[] = [];
  const squares = new Set<number>();
  for (let x = 0; x < n; x++) {
    const q = (x * x) % n;
    if (q === reduced) roots.push(x);
    if (gcdQres(x, n) === 1) squares.add(q);
  }
  let euler: number | null = null;
  if (prime) {
    euler = 1;
    for (let k = (n - 1) / 2, b = reduced; k > 0; k = Math.floor(k / 2), b = (b * b) % n) if (k % 2) euler = (euler * b) % n;
  }
  const eq = `x² ≡ ${mn(a)} (mod ${n})`;
  const list = roots.length <= 8 ? roots.map((x) => `x = ${x}`).join(' or ') : `${roots.length} values of x, the first is ${roots[0]}`;
  const sym = symbol === 0 ? '0' : symbol === 1 ? '+1' : '−1';
  const shown = `(${mn(a)}/${n})`;
  let answer: string;
  if (roots.length) answer = `${eq} is solvable: ${list}. The symbol ${shown} is ${sym}.`;
  else if (symbol === -1) answer = `${eq} has no solution, because the symbol ${shown} is −1.`;
  else answer = `${eq} has no solution, although the symbol ${shown} is ${sym}: ${n} is not prime, so ${sym} proves nothing.`;
  return { input, reduced, prime, steps, symbol, roots, residues: [...squares].sort((x, y) => x - y), euler, answer };
}
