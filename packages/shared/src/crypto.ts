/**
 * Textbook public-key arithmetic with small numbers: Euclid's algorithm and modular inverses,
 * square-and-multiply, RSA and Diffie–Hellman. Deterministic, no AI. For learning only: these
 * numbers are far too small to protect anything.
 */

export const CRYPTO_LIMITS = { maxPrime: 3000, maxModulus: 9_000_000, maxExponent: 1_000_000_000 } as const;

export interface CryptoResult {
  /** The headline, e.g. "d = 103". */
  answer: string;
  /** The number a student would write as the final answer. */
  value: number;
  steps: string[];
  notes: string[];
}
type Out = CryptoResult | { error: string };

const whole = (v: number) => Number.isInteger(v);

export function isPrime(n: number): boolean {
  if (!whole(n) || n < 2) return false;
  for (let d = 2; d * d <= n; d++) if (n % d === 0) return false;
  return true;
}

export function gcd(a: number, b: number): number {
  [a, b] = [Math.abs(a), Math.abs(b)];
  while (b) [a, b] = [b, a % b];
  return a;
}

/** base^exp mod n by square-and-multiply, reading the exponent's bits from the left. */
export function powSteps(base: number, exp: number, n: number): { value: number; steps: string[] } {
  const b = ((base % n) + n) % n;
  const bits = exp.toString(2);
  const steps = [`Exponent ${exp} in binary is ${bits}. Start with 1; for each bit square, and for a 1 bit also multiply by ${b}.`];
  let r = 1 % n;
  for (const bit of bits) {
    const sq = (r * r) % n;
    if (bit === '1') {
      const next = (sq * b) % n;
      steps.push(`Bit 1: ${r}² mod ${n} = ${sq}, then ${sq} × ${b} mod ${n} = ${next}.`);
      r = next;
    } else {
      steps.push(`Bit 0: ${r}² mod ${n} = ${sq}.`);
      r = sq;
    }
  }
  return { value: r, steps };
}

export function modPow(base: number, exp: number, n: number): Out {
  if (![base, exp, n].every(whole)) return { error: 'The base, the exponent and the modulus must be whole numbers.' };
  if (n < 2 || n > CRYPTO_LIMITS.maxModulus) return { error: `The modulus must be from 2 to ${CRYPTO_LIMITS.maxModulus}.` };
  if (exp < 0 || exp > CRYPTO_LIMITS.maxExponent) return { error: `The exponent must be from 0 to ${CRYPTO_LIMITS.maxExponent}.` };
  if (Math.abs(base) > CRYPTO_LIMITS.maxModulus) return { error: `The base must be between −${CRYPTO_LIMITS.maxModulus} and ${CRYPTO_LIMITS.maxModulus}.` };
  const out = powSteps(base, exp, n);
  const mults = exp.toString(2).length + exp.toString(2).split('1').length - 1;
  return {
    answer: `${base}^${exp} mod ${n} = ${out.value}`,
    value: out.value,
    steps: out.steps,
    notes: [`${mults} multiplications instead of ${Math.max(exp - 1, 0)} by multiplying one at a time, and no number ever grows beyond ${n}².`],
  };
}

export interface ModInverseResult extends CryptoResult {
  gcd: number;
  inverse: number | null;
}

/** Extended Euclid: the gcd of a and m, and a⁻¹ mod m when it exists. */
export function modInverse(a: number, m: number): ModInverseResult | { error: string } {
  if (!whole(a) || !whole(m)) return { error: 'Both numbers must be whole numbers.' };
  if (m < 2 || m > CRYPTO_LIMITS.maxModulus) return { error: `The modulus must be from 2 to ${CRYPTO_LIMITS.maxModulus}.` };
  if (a < 1 || a > CRYPTO_LIMITS.maxModulus) return { error: `The number must be from 1 to ${CRYPTO_LIMITS.maxModulus}.` };
  const steps: string[] = [];
  let [r0, r1] = [m, a % m];
  let [t0, t1] = [0, 1];
  if (a >= m) steps.push(`${a} mod ${m} = ${r1}, so work with ${r1}.`);
  while (r1 !== 0) {
    const q = Math.floor(r0 / r1);
    const r2 = r0 - q * r1;
    const t2 = t0 - q * t1;
    steps.push(`${r0} = ${q} × ${r1} + ${r2}   (t: ${t0} − ${q} × ${t1 < 0 ? `(${t1})` : t1} = ${t2})`);
    [r0, r1] = [r1, r2];
    [t0, t1] = [t1, t2];
  }
  const g = r0;
  if (g !== 1) {
    steps.push(`The last remainder that is not zero is ${g}, so gcd(${a}, ${m}) = ${g}.`);
    return { answer: `gcd(${a}, ${m}) = ${g}, so ${a} has no inverse mod ${m}`, value: g, gcd: g, inverse: null, steps, notes: ['An inverse exists only when the gcd is 1.'] };
  }
  const inv = ((t0 % m) + m) % m;
  steps.push(`The last remainder that is not zero is 1, so the gcd is 1 and the inverse is the t beside it: ${t0}${t0 < 0 ? ` + ${m} = ${inv}` : ''}.`);
  steps.push(`Check: ${a} × ${inv} = ${a * inv} = ${Math.floor((a * inv) / m)} × ${m} + 1.`);
  return { answer: `${a}⁻¹ mod ${m} = ${inv}`, value: inv, gcd: 1, inverse: inv, steps, notes: [] };
}

export interface RsaResult extends CryptoResult {
  n: number;
  phi: number;
  d: number;
  cipher: number;
  back: number;
}

/** Textbook RSA: keys from two primes and e, then encrypt m and decrypt it again. */
export function rsa(p: number, q: number, e: number, m: number): RsaResult | { error: string } {
  if (![p, q, e, m].every(whole)) return { error: 'p, q, e and the message must be whole numbers.' };
  for (const [name, v] of [['p', p], ['q', q]] as const) {
    if (v < 2 || v > CRYPTO_LIMITS.maxPrime) return { error: `${name} must be a prime from 2 to ${CRYPTO_LIMITS.maxPrime}.` };
    if (!isPrime(v)) {
      let f = 2;
      while (v % f !== 0) f++;
      return { error: `${name} = ${v} is not prime: it is ${f} × ${v / f}.` };
    }
  }
  if (p === q) return { error: 'p and q must be different primes.' };
  const n = p * q;
  const phi = (p - 1) * (q - 1);
  if (e <= 1 || e >= phi) return { error: `e must be between 1 and φ(n) = ${phi}.` };
  const g = gcd(e, phi);
  if (g !== 1) return { error: `e = ${e} shares the factor ${g} with φ(n) = ${phi}, so it has no inverse. Choose an e with gcd(e, φ) = 1.` };
  if (m < 0 || m >= n) return { error: `The message must be a number from 0 to n − 1 = ${n - 1}.` };
  const inv = modInverse(e, phi) as ModInverseResult;
  const d = inv.inverse!;
  const enc = powSteps(m, e, n);
  const dec = powSteps(enc.value, d, n);
  return {
    answer: `Public key (e, n) = (${e}, ${n}); private key d = ${d}; ciphertext C = ${enc.value}`,
    value: d,
    n,
    phi,
    d,
    cipher: enc.value,
    back: dec.value,
    steps: [
      `n = p × q = ${p} × ${q} = ${n}.`,
      `φ(n) = (p − 1)(q − 1) = ${p - 1} × ${q - 1} = ${phi}.`,
      `gcd(e, φ) = gcd(${e}, ${phi}) = 1, so e = ${e} is allowed.`,
      `d = e⁻¹ mod φ: find d with ${e} × d ≡ 1 (mod ${phi}). By the extended Euclidean algorithm, d = ${d}  (${e} × ${d} = ${e * d} = ${Math.floor((e * d) / phi)} × ${phi} + 1).`,
      `Encrypt: C = M^e mod n = ${m}^${e} mod ${n} = ${enc.value}.`,
      `Decrypt: M = C^d mod n = ${enc.value}^${d} mod ${n} = ${dec.value}, the message again.`,
    ],
    notes: [
      ...(m === 0 || m === 1 ? [`M = ${m} encrypts to itself for every key.`] : []),
      'For learning only: real RSA uses primes hundreds of digits long and pads the message before encrypting.',
    ],
  };
}

/** The smallest k ≥ 1 with g^k ≡ 1 (mod p), for a prime p. */
export function orderMod(g: number, p: number): number {
  let x = g % p;
  let k = 1;
  while (x !== 1 && k < p) {
    x = (x * g) % p;
    k++;
  }
  return k;
}

export interface DhResult extends CryptoResult {
  publicA: number;
  publicB: number;
  shared: number;
}

/** Diffie–Hellman key exchange with prime p, base g and the two private numbers a and b. */
export function diffieHellman(p: number, g: number, a: number, b: number): DhResult | { error: string } {
  if (![p, g, a, b].every(whole)) return { error: 'p, g and the two private numbers must be whole numbers.' };
  if (p < 3 || p > CRYPTO_LIMITS.maxPrime) return { error: `p must be a prime from 3 to ${CRYPTO_LIMITS.maxPrime}.` };
  if (!isPrime(p)) return { error: `p = ${p} is not prime.` };
  if (g < 2 || g >= p) return { error: `g must be from 2 to p − 1 = ${p - 1}.` };
  for (const [name, v] of [['a', a], ['b', b]] as const) if (v < 1 || v >= p) return { error: `The private number ${name} must be from 1 to p − 1 = ${p - 1}.` };
  const A = powSteps(g, a, p).value;
  const B = powSteps(g, b, p).value;
  const s = powSteps(B, a, p).value;
  const s2 = powSteps(A, b, p).value;
  const ord = orderMod(g, p);
  return {
    answer: `Shared secret key = ${s}`,
    value: s,
    publicA: A,
    publicB: B,
    shared: s,
    steps: [
      `Alice sends A = g^a mod p = ${g}^${a} mod ${p} = ${A}.`,
      `Bob sends B = g^b mod p = ${g}^${b} mod ${p} = ${B}.`,
      `Alice computes B^a mod p = ${B}^${a} mod ${p} = ${s}.`,
      `Bob computes A^b mod p = ${A}^${b} mod ${p} = ${s2}.`,
      `Both hold ${s} = g^(ab) mod p, and only p, g, A and B were sent in the open.`,
    ],
    notes: [
      ord === p - 1 ? `g = ${g} is a primitive root of ${p}: its powers give every value from 1 to ${p - 1}.` : `g = ${g} is not a primitive root of ${p}: its powers repeat after ${ord} values, so only ${ord} keys are possible. A primitive root is the better choice.`,
      'An eavesdropper would have to find a from A (the discrete logarithm), which is hard only when p is very large. Plain Diffie–Hellman does not stop a man in the middle.',
    ],
  };
}
