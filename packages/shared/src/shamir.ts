/**
 * Shamir's secret sharing over the whole numbers modulo a prime p.
 *   f(x) = s + a₁x + … + a₍k−1₎x^(k−1) mod p. Share number x is the point (x, f(x)); f(0) = s stays secret.
 * Any k shares give s by Lagrange interpolation at 0:
 *   s = Σ yᵢ·Lᵢ, Lᵢ = Π xⱼ/(xⱼ − xᵢ) over the other shares j, all mod p.
 * With fewer than k shares every secret fits equally many polynomials. Deterministic, no AI: the
 * coefficients, which must be random in real use, are typed.
 */

export const SHAMIR_LIMITS = { prime: 997, threshold: 6, shares: 12 } as const;

export interface ShamirInput {
  p: number;
  secret: number;
  /** a₁ … a₍k−1₎. */
  coefs: number[];
  n: number;
  /** Numbers of the shares that come together. */
  use: number[];
}

export interface ShamirTerm {
  x: number;
  y: number;
  top: number;
  bottom: number;
  inverse: number;
  weight: number;
  part: number;
  note: string;
}

export interface ShamirResult {
  input: ShamirInput;
  /** Shares needed. */
  k: number;
  shares: { x: number; y: number }[];
  enough: boolean;
  terms: ShamirTerm[];
  /** Secret that the used shares give; null when they are too few. */
  recovered: number | null;
  formula: string;
  answer: string;
}

const mod = (v: number, p: number) => ((v % p) + p) % p;
const SUP = '⁰¹²³⁴⁵';
const list = (a: (string | number)[]) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);

/** Inverse of a modulo a prime, by the extended Euclidean algorithm. */
export function shamirInverse(a: number, p: number): number {
  let [r0, r1, t0, t1] = [p, mod(a, p), 0, 1];
  while (r1) {
    const q = Math.floor(r0 / r1);
    [r0, r1, t0, t1] = [r1, r0 - q * r1, t1, t0 - q * t1];
  }
  return mod(t0, p);
}

export function shamirShare(secret: number, coefs: number[], p: number, x: number): number {
  return [secret, ...coefs].reduceRight((y, a) => (y * x + a) % p, 0);
}

export function solveShamir(input: ShamirInput): ShamirResult {
  const { p, secret, coefs, n, use } = input;
  const k = coefs.length + 1;
  const shares = Array.from({ length: n }, (_, i) => ({ x: i + 1, y: shamirShare(secret, coefs, p, i + 1) }));
  const formula = `f(x) = ${[String(secret), ...coefs.map((a, i) => `${a}x${i ? SUP[i + 1] : ''}`)].join(' + ')} mod ${p}`;
  const enough = use.length >= k;
  let sum = 0;
  const terms = enough
    ? use.map((x): ShamirTerm => {
        const y = shares[x - 1]!.y;
        const others = use.filter((o) => o !== x);
        const top = others.reduce((v, o) => (v * o) % p, 1);
        const bottom = others.reduce((v, o) => mod(v * (o - x), p), 1);
        const inverse = shamirInverse(bottom, p);
        const weight = (top * inverse) % p;
        const part = (y * weight) % p;
        sum = (sum + part) % p;
        const tops = others.length ? others.join('·') : '1';
        const bottoms = others.length ? others.map((o) => `(${o} − ${x})`).join('·') : '1';
        return { x, y, top, bottom, inverse, weight, part, note: `Share ${x}: L = ${tops} / ${bottoms} = ${top} / ${bottom}. The inverse of ${bottom} is ${inverse}, so L = ${weight}. ${y} × ${weight} = ${part} mod ${p}. Sum so far: ${sum}.` };
      })
    : [];
  const recovered = enough ? sum : null;
  const who = `Share${use.length === 1 ? '' : 's'} ${list(use)}`;
  const answer = enough
    ? `${who} give${use.length === 1 ? 's' : ''} the secret ${recovered}.`
    : `${who} ${use.length === 1 ? 'is' : 'are'} too few: ${k} are needed. Every secret from 0 to ${p - 1} is still equally possible.`;
  return { input, k, shares, enough, terms, recovered, formula, answer };
}

const prime = (p: number) => {
  if (p < 2) return false;
  for (let d = 2; d * d <= p; d++) if (p % d === 0) return false;
  return true;
};

export function parseShamir(t: { p: string; secret: string; coefs: string; n: string; use: string }): { values?: ShamirInput; error?: string } {
  const num = (s: string) => (/^\d{1,6}$/.test(s.trim()) ? Number(s) : NaN);
  const many = (s: string) => s.split(/[\s,;]+/).filter(Boolean).map(num);
  const L = SHAMIR_LIMITS;
  const p = num(t.p);
  if (!(p >= 5 && p <= L.prime) || !prime(p)) return { error: `The modulus p must be a prime number from 5 to ${L.prime}.` };
  const secret = num(t.secret);
  if (!(secret < p)) return { error: `The secret must be a whole number from 0 to ${p - 1}.` };
  const coefs = many(t.coefs);
  if (!coefs.length || coefs.length > L.threshold - 1) return { error: `Type 1 to ${L.threshold - 1} random numbers; with one of them 2 shares are needed.` };
  if (coefs.some((a) => !(a < p))) return { error: `The random numbers must be whole numbers from 0 to ${p - 1}.` };
  const n = num(t.n);
  const most = Math.min(L.shares, p - 1);
  if (!(n >= coefs.length + 1 && n <= most)) return { error: `Make ${coefs.length + 1} to ${most} shares.` };
  const use = many(t.use);
  if (!use.length) return { error: 'Type which shares come together, such as 1 3 4.' };
  if (use.some((x) => !(x >= 1 && x <= n))) return { error: `The shares have the numbers 1 to ${n}.` };
  if (new Set(use).size < use.length) return { error: 'The same share is typed twice; it counts only once.' };
  return { values: { p, secret, coefs, n, use } };
}
