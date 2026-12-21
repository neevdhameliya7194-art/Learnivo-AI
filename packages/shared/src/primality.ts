/**
 * Probabilistic primality tests on an odd n with chosen bases a:
 *   Fermat: if a^(n−1) mod n ≠ 1 then n is composite; otherwise n is a probable prime to base a.
 *   Miller–Rabin: write n − 1 = 2^s·d with d odd, form x0 = a^d mod n and square it s − 1 times.
 *   n passes for base a when x0 = 1 or some xi = n − 1; otherwise a is a witness that n is composite.
 * Powers use square-and-multiply on BigInt, so n up to 10^12 is exact. The true answer comes from
 * trial division, so the lab can show when a test is fooled (Carmichael numbers, strong liars).
 * Deterministic, no AI.
 */

export const PRIMALITY_LIMITS = { maxN: 1_000_000_000_000, maxBases: 6 } as const;

export interface PrimalityInput {
  n: number;
  bases: number[];
}

export interface PowStep {
  bit: number;
  /** What was done for this bit: "square" or "square, × a". */
  op: string;
  value: number;
}

export interface PrimalityBase {
  a: number;
  /** gcd(a, n): above 1 means a shares a factor with n. */
  gcd: number;
  fermat: number;
  fermatPasses: boolean;
  /** x0 = a^d, x1 = x0², … x_{s−1}. */
  seq: number[];
  mrPasses: boolean;
  /** Why Miller–Rabin passed or failed for this base. */
  reason: string;
}

export interface PrimalityResult {
  input: PrimalityInput;
  s: number;
  d: number;
  bases: PrimalityBase[];
  /** Square-and-multiply for the first base raised to d. */
  ladder: PowStep[];
  isPrime: boolean;
  factors: number[];
  fermatSays: 'prime' | 'composite';
  mrSays: 'prime' | 'composite';
  lines: string[];
  answer: string;
}

/** a^e mod m by square-and-multiply on BigInt (exact for m up to 10^12). */
export function powMod(a: number, e: number, m: number): number {
  let r = 1n;
  let b = BigInt(a) % BigInt(m);
  let x = BigInt(e);
  const mm = BigInt(m);
  while (x > 0n) {
    if (x & 1n) r = (r * b) % mm;
    b = (b * b) % mm;
    x >>= 1n;
  }
  return Number(r % mm);
}

function gcd(a: number, b: number): number {
  while (b) [a, b] = [b, a % b];
  return a;
}

/** Prime factors with repeats, by trial division. */
export function trialFactors(n: number): number[] {
  const out: number[] = [];
  let m = n;
  for (let p = 2; p * p <= m; p += p === 2 ? 1 : 2) {
    while (m % p === 0) {
      out.push(p);
      m /= p;
    }
  }
  if (m > 1) out.push(m);
  return out;
}

export function parsePrimality(nText: string, basesText: string): { values?: PrimalityInput; error?: string } {
  const t = nText.replace(/[\s,_]/g, '');
  if (!t) return { error: 'Type the number to test, such as 561.' };
  const n = Number(t);
  if (!/^\d+$/.test(t) || !Number.isSafeInteger(n)) return { error: 'n must be a whole number.' };
  if (n < 5 || n > PRIMALITY_LIMITS.maxN) return { error: 'Choose n from 5 to 1,000,000,000,000.' };
  if (n % 2 === 0) return { error: `${n} is even, so it is divisible by 2. The tests are for odd n.` };
  const parts = basesText.split(/[\s,]+/).filter(Boolean);
  if (!parts.length) return { error: 'Type at least one base, such as 2 3 5.' };
  if (parts.length > PRIMALITY_LIMITS.maxBases) return { error: `Use at most ${PRIMALITY_LIMITS.maxBases} bases.` };
  const bases: number[] = [];
  for (const p of parts) {
    const a = Number(p);
    if (!Number.isInteger(a) || a < 2 || a > n - 2) return { error: `"${p}" is not a usable base. Bases run from 2 to n − 2 = ${n - 2}.` };
    if (bases.includes(a)) return { error: `Base ${a} is listed twice.` };
    bases.push(a);
  }
  return { values: { n, bases } };
}

export function solvePrimality(input: PrimalityInput): PrimalityResult {
  const { n, bases } = input;
  let d = n - 1;
  let s = 0;
  while (d % 2 === 0) {
    d /= 2;
    s++;
  }
  const rows: PrimalityBase[] = bases.map((a) => {
    const g = gcd(a, n);
    const fermat = powMod(a, n - 1, n);
    const seq = [powMod(a, d, n)];
    for (let i = 1; i < s; i++) seq.push(powMod(seq[i - 1]!, 2, n));
    let mrPasses: boolean;
    let reason: string;
    if (seq[0] === 1) {
      mrPasses = true;
      reason = `x0 = ${a}^${d} mod ${n} = 1, so ${n} passes.`;
    } else {
      const i = seq.indexOf(n - 1);
      mrPasses = i >= 0;
      reason = mrPasses ? `x${i} = ${n - 1} = −1 (mod ${n}), so ${n} passes.` : `no term is 1 at the start or −1 = ${n - 1} later, so ${a} is a witness: ${n} is composite.`;
    }
    return { a, gcd: g, fermat, fermatPasses: fermat === 1, seq, mrPasses, reason };
  });

  // Square-and-multiply ladder for the first base, raised to d, reading d's bits from the top.
  const a0 = bases[0]!;
  const ladder: PowStep[] = [];
  let v = 1;
  for (const ch of d.toString(2)) {
    const bit = Number(ch);
    v = powMod(v, 2, n);
    if (bit) v = Number((BigInt(v) * BigInt(a0)) % BigInt(n));
    ladder.push({ bit, op: bit ? `square, × ${a0}` : 'square', value: v });
  }

  const factors = trialFactors(n);
  const isPrime = factors.length === 1;
  const fermatSays = rows.every((x) => x.fermatPasses) ? 'prime' : 'composite';
  const mrSays = rows.every((x) => x.mrPasses) ? 'prime' : 'composite';
  const factorText = factors.join(' × ');
  const list = (xs: number[]) => (xs.length === 1 ? String(xs[0]) : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);

  const lines = [
    `n − 1 = ${n - 1} = 2^${s} × ${d}, so s = ${s} and d = ${d}.`,
    ...rows.flatMap((x) => [
      `Base ${x.a}: Fermat ${x.a}^${n - 1} mod ${n} = ${x.fermat}${x.fermatPasses ? ' (passes)' : ' (fails: composite)'}.${x.gcd > 1 ? ` gcd(${x.a}, ${n}) = ${x.gcd}, a factor.` : ''}`,
      `Base ${x.a}: Miller–Rabin ${x.seq.map((y, i) => `x${i} = ${y === n - 1 ? '−1' : y}`).join(', ')}; ${x.reason}`,
    ]),
    isPrime ? `Trial division up to √${n} finds no factor: ${n} is prime.` : `Trial division: ${n} = ${factorText}.`,
  ];

  let answer: string;
  const fooledF = rows.filter((x) => x.fermatPasses).map((x) => x.a);
  const fooledMr = rows.filter((x) => x.mrPasses).map((x) => x.a);
  const witnesses = rows.filter((x) => !x.mrPasses).map((x) => x.a);
  const b = bases.length === 1 ? 'base' : 'bases';
  if (isPrime) answer = `${n} is prime, and it passes Fermat and Miller–Rabin for ${b} ${list(bases)}, as every prime must.`;
  else if (mrSays === 'prime') answer = `${n} = ${factorText} is composite, but it passes both tests for ${b} ${list(bases)}: ${fooledMr.length === 1 ? 'that base is a strong liar' : 'those bases are strong liars'}. Try more bases.`;
  else if (fermatSays === 'prime') answer = `${n} = ${factorText} is composite. Fermat is fooled for ${b} ${list(fooledF)}, but Miller–Rabin finds ${witnesses.length === 1 ? 'the witness' : 'witnesses'} ${list(witnesses)}.`;
  else if (fooledF.length) answer = `${n} = ${factorText} is composite. Fermat is fooled for ${fooledF.length === 1 ? 'base' : 'bases'} ${list(fooledF)}, but Miller–Rabin finds ${witnesses.length === 1 ? 'the witness' : 'witnesses'} ${list(witnesses)}.`;
  else answer = `${n} = ${factorText} is composite: both tests catch it, with ${witnesses.length === 1 ? 'the witness' : 'witnesses'} ${list(witnesses)}.`;
  return { input, s, d, bases: rows, ladder, isPrime, factors, fermatSays, mrSays, lines, answer };
}
