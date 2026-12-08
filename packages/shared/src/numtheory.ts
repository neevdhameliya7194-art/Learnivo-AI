/**
 * Number theory by hand: the Euclidean algorithm with every division, the extended form that
 * gives Bézout's coefficients, prime factorisation with the divisor count, divisor sum and
 * Euler's totient, and the Chinese remainder theorem. Deterministic, exact, no AI.
 */

export const NT_LIMITS = { max: 1_000_000_000, maxCongruences: 4, maxModulus: 10_000 } as const;

const group = (v: number | bigint) => v.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');

export function parseWhole(text: string, label: string, max: number = NT_LIMITS.max): { value?: number; error?: string } {
  const t = text.trim().replace(/,/g, '');
  if (!t) return { error: `Type ${label}, a whole number.` };
  if (!/^\d+$/.test(t)) return { error: `${label} must be a positive whole number, like 252.` };
  const value = Number(t);
  if (value < 1) return { error: `${label} must be at least 1.` };
  if (value > max) return { error: `${label} must be at most ${group(max)}.` };
  return { value };
}

export interface EuclidStep {
  /** dividend = quotient × divisor + remainder */
  dividend: number;
  divisor: number;
  quotient: number;
  remainder: number;
}
export interface EuclidResult {
  a: number;
  b: number;
  steps: EuclidStep[];
  gcd: number;
  lcm: bigint;
  /** a·x + b·y = gcd */
  x: bigint;
  y: bigint;
  coprime: boolean;
  lines: string[];
  bezout: string;
  lcmLine: string;
}

export function euclid(a: number, b: number): EuclidResult {
  const steps: EuclidStep[] = [];
  // Divide the larger by the smaller first, as in a textbook; the coefficients are swapped back below.
  const swapped = a < b;
  let [r0, r1] = swapped ? [b, a] : [a, b];
  let [s0, s1] = [1n, 0n];
  let [t0, t1] = [0n, 1n];
  while (r1 !== 0) {
    const q = Math.floor(r0 / r1);
    steps.push({ dividend: r0, divisor: r1, quotient: q, remainder: r0 - q * r1 });
    [r0, r1] = [r1, r0 - q * r1];
    [s0, s1] = [s1, s0 - BigInt(q) * s1];
    [t0, t1] = [t1, t0 - BigInt(q) * t1];
  }
  const g = r0;
  if (swapped) [s0, t0] = [t0, s0];
  const lcm = (BigInt(a) / BigInt(g)) * BigInt(b);
  const sign = (v: bigint) => (v < 0n ? `(${v})` : `${v}`);
  return {
    a,
    b,
    steps,
    gcd: g,
    lcm,
    x: s0,
    y: t0,
    coprime: g === 1,
    lines: steps.map((s) => `${group(s.dividend)} = ${group(s.quotient)} × ${group(s.divisor)} + ${group(s.remainder)}`),
    bezout: `${a} × ${sign(s0)} + ${b} × ${sign(t0)} = ${g}`,
    lcmLine: `lcm = a × b / gcd = ${group(a)} × ${group(b)} / ${group(g)} = ${group(lcm)}`,
  };
}

export interface PrimePower {
  p: number;
  e: number;
}
export interface FactorResult {
  n: number;
  factors: PrimePower[];
  prime: boolean;
  /** "360 = 2^3 × 3^2 × 5" */
  text: string;
  divisorCount: number;
  divisorCountLine: string;
  divisorSum: bigint;
  divisorSumLine: string;
  phi: number;
  phiLine: string;
  /** The divisors themselves when there are at most 48. */
  divisors: number[] | null;
}

export function factorise(n: number): FactorResult {
  const factors: PrimePower[] = [];
  let m = n;
  for (let p = 2; p * p <= m; p += p === 2 ? 1 : 2) {
    if (m % p) continue;
    let e = 0;
    while (m % p === 0) {
      m /= p;
      e++;
    }
    factors.push({ p, e });
  }
  if (m > 1) factors.push({ p: m, e: 1 });
  const prime = factors.length === 1 && factors[0]!.e === 1;
  const text = n === 1 ? '1 has no prime factors' : `${group(n)} = ${factors.map((f) => (f.e > 1 ? `${f.p}^${f.e}` : `${f.p}`)).join(' × ')}`;
  const divisorCount = factors.reduce((acc, f) => acc * (f.e + 1), 1);
  let divisorSum = 1n;
  for (const f of factors) divisorSum *= (BigInt(f.p) ** BigInt(f.e + 1) - 1n) / BigInt(f.p - 1);
  let phi = n;
  for (const f of factors) phi = (phi / f.p) * (f.p - 1);
  let divisors: number[] | null = null;
  if (divisorCount <= 48) {
    divisors = [1];
    for (const f of factors) {
      const base = [...divisors];
      let pw = 1;
      for (let i = 1; i <= f.e; i++) {
        pw *= f.p;
        divisors.push(...base.map((d) => d * pw));
      }
    }
    divisors.sort((x, y) => x - y);
  }
  return {
    n,
    factors,
    prime,
    text,
    divisorCount,
    divisorCountLine: factors.length ? `Number of divisors = ${factors.map((f) => `(${f.e} + 1)`).join(' × ')} = ${divisorCount}` : 'Number of divisors = 1',
    divisorSum,
    divisorSumLine: factors.length
      ? `Sum of divisors = ${factors.map((f) => (f.e === 1 ? `(1 + ${f.p})` : `(1 + ${f.p} + … + ${f.p}^${f.e})`)).join(' × ')} = ${group(divisorSum)}`
      : 'Sum of divisors = 1',
    phi,
    phiLine: factors.length ? `φ(${group(n)}) = ${group(n)} × ${factors.map((f) => `(1 − 1/${f.p})`).join(' × ')} = ${group(phi)}` : 'φ(1) = 1',
    divisors,
  };
}

export interface Congruence {
  remainder: number;
  modulus: number;
}
export interface CrtTerm {
  remainder: number;
  modulus: number;
  /** M / modulus */
  partial: bigint;
  /** Inverse of partial modulo modulus. */
  inverse: number;
  product: bigint;
}
export interface CrtResult {
  congruences: Congruence[];
  bigModulus: bigint;
  terms: CrtTerm[];
  sum: bigint;
  x: bigint;
  lines: string[];
  answer: string;
  checks: string[];
}

/** "2 mod 3, 3 mod 5, 2 mod 7" or one per line; also "x ≡ 2 (mod 3)". */
export function parseCongruences(text: string): { congruences?: Congruence[]; error?: string } {
  const parts = text.split(/[,;\n]+/).map((x) => x.trim()).filter(Boolean);
  if (parts.length < 2) return { error: 'Type at least two congruences, like 2 mod 3, 3 mod 5.' };
  if (parts.length > NT_LIMITS.maxCongruences) return { error: `Use at most ${NT_LIMITS.maxCongruences} congruences.` };
  const congruences: Congruence[] = [];
  for (const part of parts) {
    const m = /^(?:x\s*(?:≡|=|==)\s*)?(-?\d+)\s*\(?\s*mod\s*(\d+)\s*\)?$/i.exec(part);
    if (!m) return { error: `"${part.slice(0, 20)}" is not a congruence. Write each one as 2 mod 3.` };
    const modulus = Number(m[2]);
    if (modulus < 2 || modulus > NT_LIMITS.maxModulus) return { error: `Each modulus must be between 2 and ${group(NT_LIMITS.maxModulus)}.` };
    const raw = Number(m[1]);
    if (Math.abs(raw) > NT_LIMITS.max) return { error: 'A remainder is too large.' };
    congruences.push({ remainder: ((raw % modulus) + modulus) % modulus, modulus });
  }
  return { congruences };
}

const gcdOf = (a: number, b: number): number => (b === 0 ? a : gcdOf(b, a % b));

export function crt(congruences: Congruence[]): { result?: CrtResult; error?: string } {
  for (let i = 0; i < congruences.length; i++)
    for (let j = i + 1; j < congruences.length; j++) {
      const g = gcdOf(congruences[i]!.modulus, congruences[j]!.modulus);
      if (g !== 1) return { error: `The moduli ${congruences[i]!.modulus} and ${congruences[j]!.modulus} share the factor ${g}. This method needs moduli with no common factor.` };
    }
  const bigModulus = congruences.reduce((acc, c) => acc * BigInt(c.modulus), 1n);
  const terms: CrtTerm[] = congruences.map((c) => {
    const partial = bigModulus / BigInt(c.modulus);
    const reduced = Number(partial % BigInt(c.modulus));
    const e = euclid(reduced, c.modulus);
    const inverse = Number(((e.x % BigInt(c.modulus)) + BigInt(c.modulus)) % BigInt(c.modulus));
    return { remainder: c.remainder, modulus: c.modulus, partial, inverse, product: BigInt(c.remainder) * partial * BigInt(inverse) };
  });
  const sum = terms.reduce((acc, t) => acc + t.product, 0n);
  const x = sum % bigModulus;
  return {
    result: {
      congruences,
      bigModulus,
      terms,
      sum,
      x,
      lines: [
        `M = ${congruences.map((c) => c.modulus).join(' × ')} = ${group(bigModulus)}`,
        ...terms.map((t, i) => `M${i + 1} = M / ${t.modulus} = ${group(t.partial)}; its inverse mod ${t.modulus} is y${i + 1} = ${t.inverse}, because ${group(t.partial)} × ${t.inverse} = ${group(t.partial * BigInt(t.inverse))} ≡ 1 (mod ${t.modulus})`),
        `x = ${terms.map((t) => `${t.remainder} × ${group(t.partial)} × ${t.inverse}`).join(' + ')} = ${group(sum)}`,
        `${group(sum)} mod ${group(bigModulus)} = ${group(x)}`,
      ],
      answer: `x ≡ ${group(x)} (mod ${group(bigModulus)})`,
      checks: congruences.map((c) => `${group(x)} mod ${c.modulus} = ${Number(x % BigInt(c.modulus))}`),
    },
  };
}
