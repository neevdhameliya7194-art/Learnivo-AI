/**
 * Binomial coefficients modulo a prime p by Lucas' theorem: write n and k in base p and multiply
 * the small binomials of the digits,  C(n, k) ≡ Π C(ni, ki) (mod p).  One digit of k larger than
 * the digit of n above it makes the whole product 0. Kummer's theorem gives the power of p that
 * divides C(n, k): the number of carries when k and n − k are added in base p.
 * Deterministic, no AI.
 */

export const LUCAS_LIMITS = { n: 1e9, p: 97 } as const;

export interface LucasInput {
  n: number;
  k: number;
  p: number;
}

export interface LucasDigit {
  /** Power of p this digit stands for. */
  place: number;
  n: number;
  k: number;
  /** C(n digit, k digit), as it is and modulo p. */
  choose: number;
  mod: number;
  /** Carry out of this place when k and n − k are added in base p. */
  carry: 0 | 1;
}

export interface LucasResult {
  input: LucasInput;
  /** Highest place first. */
  digits: LucasDigit[];
  value: number;
  /** p to this power divides C(n, k), and no higher power does. */
  power: number;
  /** How many of the n + 1 entries in row n are not divisible by p. */
  rowNonzero: number;
  answer: string;
}

export interface LucasFields {
  n: string;
  k: string;
  p: string;
}

export const LUCAS_EXAMPLES: { label: string; fields: LucasFields }[] = [
  { label: 'C(100, 30) mod 7', fields: { n: '100', k: '30', p: '7' } },
  { label: 'Odd or even', fields: { n: '21', k: '5', p: '2' } },
  { label: 'A zero digit', fields: { n: '25', k: '8', p: '3' } },
  { label: 'Huge numbers', fields: { n: '1000000', k: '1000', p: '13' } },
];

export function parseLucas(f: LucasFields): { values?: LucasInput; error?: string } {
  const read = (s: string) => (/^\d{1,12}$/.test(s.replace(/[\s,]/g, '')) ? Number(s.replace(/[\s,]/g, '')) : NaN);
  const [n, k, p] = [read(f.n), read(f.k), read(f.p)];
  if (Number.isNaN(n) || n > LUCAS_LIMITS.n) return { error: 'n is a whole number from 0 to 1000000000.' };
  if (Number.isNaN(k) || k > n) return { error: `k is a whole number from 0 to n = ${n}.` };
  if (Number.isNaN(p) || p < 2 || p > LUCAS_LIMITS.p) return { error: `p is a prime from 2 to ${LUCAS_LIMITS.p}.` };
  for (let d = 2; d * d <= p; d++) if (p % d === 0) return { error: `${p} = ${d} × ${p / d} is not a prime, and the theorem needs one.` };
  return { values: { n, k, p } };
}

/** C(n, k) mod p for 0 ≤ n < p, one row of Pascal's triangle after another. */
function smallChoose(n: number, k: number, p: number): number {
  if (k > n) return 0;
  const row = [1];
  for (let i = 1; i <= n; i++) for (let j = i; j >= 1; j--) row[j] = ((row[j] ?? 0) + row[j - 1]!) % p;
  return row[k]!;
}

/** C(n, k) exactly while it fits a double, for showing small digits. */
function exactChoose(n: number, k: number): number {
  if (k > n) return 0;
  let v = 1;
  for (let i = 1; i <= Math.min(k, n - k); i++) v = (v * (n - i + 1)) / i;
  return Math.round(v);
}

export function lucasMod(n: number, k: number, p: number): number {
  let value = 1 % p;
  for (let [a, b] = [n, k]; a > 0 || b > 0; a = Math.floor(a / p), b = Math.floor(b / p)) value = (value * smallChoose(a % p, b % p, p)) % p;
  return value;
}

export function solveLucas(input: LucasInput): LucasResult {
  const { n, k, p } = input;
  const digits: LucasDigit[] = [];
  let [a, b, c] = [n, k, n - k];
  let place = 1;
  let carry: 0 | 1 = 0;
  do {
    const [nd, kd] = [a % p, b % p];
    carry = kd + (c % p) + carry >= p ? 1 : 0;
    digits.unshift({ place, n: nd, k: kd, choose: exactChoose(nd, kd), mod: smallChoose(nd, kd, p), carry });
    [a, b, c] = [Math.floor(a / p), Math.floor(b / p), Math.floor(c / p)];
    place *= p;
  } while (a > 0);
  const value = digits.reduce((v, d) => (v * d.mod) % p, 1);
  const power = digits.filter((d) => d.carry).length;
  const bad = digits.find((d) => d.k > d.n);
  const answer = bad ? `C(${n}, ${k}) mod ${p} = 0, because the digit ${bad.k} of k is larger than the digit ${bad.n} of n above it.` : `C(${n}, ${k}) mod ${p} = ${value}.`;
  return { input, digits, value, power, rowNonzero: digits.reduce((v, d) => v * (d.n + 1), 1), answer };
}
