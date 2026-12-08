import { describe, expect, it } from 'vitest';
import { diffieHellman, gcd, isPrime, modInverse, modPow, orderMod, rsa, type DhResult, type ModInverseResult, type RsaResult } from '../src/crypto';

// An independent reference: right-to-left binary powering in exact big integers.
const big = (b: number, e: number, n: number) => {
  let [x, k, r] = [BigInt(b) % BigInt(n), BigInt(e), 1n % BigInt(n)];
  for (; k > 0n; k >>= 1n) {
    if (k & 1n) r = (r * x) % BigInt(n);
    x = (x * x) % BigInt(n);
  }
  return Number(r);
};

describe('cryptography arithmetic', () => {
  it('RSA: the classic p = 61, q = 53, e = 17 example', () => {
    const r = rsa(61, 53, 17, 65) as RsaResult;
    expect([r.n, r.phi, r.d, r.cipher, r.back]).toEqual([3233, 3120, 2753, 2790, 65]);
    expect(r.answer).toBe('Public key (e, n) = (17, 3233); private key d = 2753; ciphertext C = 2790');
  });
  it('RSA: p = 3, q = 11, e = 7, M = 2 (Stallings) gives d = 3 and C = 29', () => {
    const r = rsa(3, 11, 7, 2) as RsaResult;
    expect([r.n, r.phi, r.d, r.cipher]).toEqual([33, 20, 3, 29]);
  });
  it('RSA decrypts every message back, for 40 random keys', () => {
    const primes = Array.from({ length: 200 }, (_, i) => i + 2).filter(isPrime);
    let seed = 5;
    const rnd = (n: number) => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) % n;
    let done = 0;
    while (done < 40) {
      const [p, q] = [primes[rnd(primes.length)]!, primes[rnd(primes.length)]!];
      const phi = (p - 1) * (q - 1);
      const e = 2 + rnd(Math.max(phi - 2, 1));
      const m = rnd(p * q);
      const r = rsa(p, q, e, m);
      if ('error' in r) continue;
      done++;
      expect((r.d * e) % phi).toBe(1);
      expect(r.cipher).toBe(big(m, e, p * q));
      expect(r.back).toBe(m);
    }
  });
  it('RSA explains bad input', () => {
    expect((rsa(15, 7, 5, 2) as { error: string }).error).toBe('p = 15 is not prime: it is 3 × 5.');
    expect((rsa(7, 7, 5, 2) as { error: string }).error).toBe('p and q must be different primes.');
    expect((rsa(3, 11, 5, 2) as { error: string }).error).toMatch(/shares the factor 5 with φ\(n\) = 20/);
    expect((rsa(3, 11, 7, 33) as { error: string }).error).toBe('The message must be a number from 0 to n − 1 = 32.');
  });
  it('square-and-multiply agrees with exact big-number arithmetic', () => {
    for (const [b, e, n] of [[7, 13, 33], [3, 200, 50], [2, 0, 9], [123456, 65537, 8999999], [-4, 5, 7], [5, 1000000000, 1000003]] as const) {
      const r = modPow(b, e, n);
      if ('error' in r) throw new Error(r.error);
      expect(r.value).toBe(((big(Math.abs(b), e, n) * (b < 0 && e % 2 ? -1 : 1)) % n + n) % n);
    }
    expect((modPow(2, 5, 1) as { error: string }).error).toMatch(/modulus must be from 2/);
  });
  it('modular inverse by extended Euclid, and none when the gcd is not 1', () => {
    const r = modInverse(17, 3120) as ModInverseResult;
    expect(r.inverse).toBe(2753);
    expect(r.answer).toBe('17⁻¹ mod 3120 = 2753');
    const none = modInverse(6, 15) as ModInverseResult;
    expect([none.inverse, none.gcd]).toEqual([null, 3]);
    for (let m = 2; m < 60; m++)
      for (let a = 1; a < 80; a++) {
        const x = modInverse(a, m) as ModInverseResult;
        expect(x.gcd).toBe(gcd(a, m));
        if (x.inverse !== null) expect((a * x.inverse) % m).toBe(1 % m);
      }
  });
  it('Diffie–Hellman: p = 23, g = 5, a = 6, b = 15 gives A = 8, B = 19 and the key 2', () => {
    const r = diffieHellman(23, 5, 6, 15) as DhResult;
    expect([r.publicA, r.publicB, r.shared]).toEqual([8, 19, 2]);
    expect(r.notes[0]).toMatch(/is a primitive root of 23/);
    // Stallings: q = 353, α = 3, X_A = 97, X_B = 233 → 40, 248, key 160.
    const s = diffieHellman(353, 3, 97, 233) as DhResult;
    expect([s.publicA, s.publicB, s.shared]).toEqual([40, 248, 160]);
    expect(orderMod(2, 7)).toBe(3);
    expect((diffieHellman(7, 2, 3, 4) as DhResult).notes[0]).toMatch(/not a primitive root of 7: its powers repeat after 3 values/);
    expect((diffieHellman(21, 2, 3, 4) as { error: string }).error).toBe('p = 21 is not prime.');
  });
});
