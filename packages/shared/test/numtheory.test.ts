import { describe, expect, it } from 'vitest';
import { crt, euclid, factorise, parseCongruences, parseWhole } from '../src/numtheory';

describe('number theory', () => {
  it('Euclid on 252 and 198, with Bézout and the lcm', () => {
    const e = euclid(252, 198);
    expect(e.lines).toEqual(['252 = 1 × 198 + 54', '198 = 3 × 54 + 36', '54 = 1 × 36 + 18', '36 = 2 × 18 + 0']);
    expect(e.gcd).toBe(18);
    expect(e.bezout).toBe('252 × 4 + 198 × (-5) = 18');
    expect(e.lcm).toBe(2772n);
    expect(e.lcmLine).toBe('lcm = a × b / gcd = 252 × 198 / 18 = 2,772');
    expect(e.coprime).toBe(false);
  });
  it('the smaller number first gives the same divisions and the right coefficients', () => {
    const e = euclid(198, 252);
    expect(e.lines[0]).toBe('252 = 1 × 198 + 54');
    expect(e.bezout).toBe('198 × (-5) + 252 × 4 = 18');
    const c = euclid(17, 5);
    expect(c.coprime).toBe(true);
    expect(c.bezout).toBe('17 × (-2) + 5 × 7 = 1');
    expect(euclid(7, 7).lines).toEqual(['7 = 1 × 7 + 0']);
    expect(euclid(7, 7).gcd).toBe(7);
    expect(euclid(1, 9).gcd).toBe(1);
  });
  it('factorises 360 with its divisor count, divisor sum and totient', () => {
    const f = factorise(360);
    expect(f.text).toBe('360 = 2^3 × 3^2 × 5');
    expect(f.divisorCountLine).toBe('Number of divisors = (3 + 1) × (2 + 1) × (1 + 1) = 24');
    expect(f.divisorSumLine).toBe('Sum of divisors = (1 + 2 + … + 2^3) × (1 + 3 + … + 3^2) × (1 + 5) = 1,170');
    expect(f.phiLine).toBe('φ(360) = 360 × (1 − 1/2) × (1 − 1/3) × (1 − 1/5) = 96');
    expect(f.divisors).toHaveLength(24);
    expect(f.divisors!.slice(0, 6)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(f.prime).toBe(false);
  });
  it('primes, 1, prime powers and a large number', () => {
    expect(factorise(97).prime).toBe(true);
    expect(factorise(97).text).toBe('97 = 97');
    expect(factorise(97).phi).toBe(96);
    expect(factorise(1).text).toBe('1 has no prime factors');
    expect(factorise(1).divisors).toEqual([1]);
    expect(factorise(1).phi).toBe(1);
    expect(factorise(1024).text).toBe('1,024 = 2^10');
    expect(factorise(1024).phi).toBe(512);
    expect(factorise(999_999_937).prime).toBe(true);
    expect(factorise(1_000_000_000).text).toBe('1,000,000,000 = 2^9 × 5^9');
    expect(factorise(1_000_000_000).divisorCount).toBe(100);
    expect(factorise(1_000_000_000).divisors).toBeNull();
    expect(factorise(999_999_999).phi).toBe(648_646_704);
  });
  it('Chinese remainder theorem: the classic 2 mod 3, 3 mod 5, 2 mod 7', () => {
    const p = parseCongruences('x ≡ 2 (mod 3), 3 mod 5; 2 mod 7');
    const r = crt(p.congruences!).result!;
    expect(r.answer).toBe('x ≡ 23 (mod 105)');
    expect(r.lines).toEqual([
      'M = 3 × 5 × 7 = 105',
      'M1 = M / 3 = 35; its inverse mod 3 is y1 = 2, because 35 × 2 = 70 ≡ 1 (mod 3)',
      'M2 = M / 5 = 21; its inverse mod 5 is y2 = 1, because 21 × 1 = 21 ≡ 1 (mod 5)',
      'M3 = M / 7 = 15; its inverse mod 7 is y3 = 1, because 15 × 1 = 15 ≡ 1 (mod 7)',
      'x = 2 × 35 × 2 + 3 × 21 × 1 + 2 × 15 × 1 = 233',
      '233 mod 105 = 23',
    ]);
    expect(r.checks).toEqual(['23 mod 3 = 2', '23 mod 5 = 3', '23 mod 7 = 2']);
  });
  it('explains mistakes', () => {
    expect(parseWhole('', 'a').error).toBe('Type a, a whole number.');
    expect(parseWhole('-4', 'a').error).toBe('a must be a positive whole number, like 252.');
    expect(parseWhole('2.5', 'n').error).toBe('n must be a positive whole number, like 252.');
    expect(parseWhole('0', 'b').error).toBe('b must be at least 1.');
    expect(parseWhole('1000000001', 'n').error).toBe('n must be at most 1,000,000,000.');
    expect(parseWhole(' 1,000 ', 'n').value).toBe(1000);
    expect(parseCongruences('2 mod 3').error).toBe('Type at least two congruences, like 2 mod 3, 3 mod 5.');
    expect(parseCongruences('2 mod 3, 3 mod 5, 2 mod 7, 1 mod 11, 1 mod 13').error).toBe('Use at most 4 congruences.');
    expect(parseCongruences('2 mod 3, five').error).toBe('"five" is not a congruence. Write each one as 2 mod 3.');
    expect(parseCongruences('2 mod 1, 3 mod 5').error).toBe('Each modulus must be between 2 and 10,000.');
    expect(parseCongruences('-1 mod 3, 7 mod 5').congruences).toEqual([{ remainder: 2, modulus: 3 }, { remainder: 2, modulus: 5 }]);
    expect(crt([{ remainder: 1, modulus: 4 }, { remainder: 3, modulus: 6 }]).error).toBe('The moduli 4 and 6 share the factor 2. This method needs moduli with no common factor.');
  });
  it('random checks: Bézout holds, factors multiply back, totient matches counting, CRT satisfies every congruence', () => {
    let seed = 11;
    const rnd = (lo: number, hi: number) => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return lo + (seed % (hi - lo + 1));
    };
    const g = (a: number, b: number): number => (b ? g(b, a % b) : a);
    for (let t = 0; t < 400; t++) {
      const a = rnd(1, 1_000_000);
      const b = rnd(1, 1_000_000);
      const e = euclid(a, b);
      expect(e.gcd).toBe(g(a, b));
      expect(BigInt(a) * e.x + BigInt(b) * e.y).toBe(BigInt(e.gcd));
      expect(e.lcm * BigInt(e.gcd)).toBe(BigInt(a) * BigInt(b));
      for (const s of e.steps) {
        expect(s.dividend).toBe(s.quotient * s.divisor + s.remainder);
        expect(s.remainder).toBeLessThan(s.divisor);
      }
    }
    for (let t = 0; t < 200; t++) {
      const n = rnd(1, 3000);
      const f = factorise(n);
      expect(f.factors.reduce((acc, x) => acc * x.p ** x.e, 1)).toBe(n);
      let count = 0;
      let divs = 0;
      let sum = 0;
      for (let k = 1; k <= n; k++) {
        if (g(n, k) === 1) count++;
        if (n % k === 0) {
          divs++;
          sum += k;
        }
      }
      expect(f.phi).toBe(count);
      expect(f.divisorCount).toBe(divs);
      expect(f.divisorSum).toBe(BigInt(sum));
      if (f.divisors) expect(f.divisors.every((d) => n % d === 0) && f.divisors.length === divs).toBe(true);
    }
    const pool = [2, 3, 5, 7, 9, 11, 13, 16, 17, 19, 23, 25, 29, 31, 49, 97, 101, 9973];
    for (let t = 0; t < 300; t++) {
      const moduli: number[] = [];
      while (moduli.length < rnd(2, 4)) {
        const m = pool[rnd(0, pool.length - 1)]!;
        if (moduli.every((x) => g(x, m) === 1)) moduli.push(m);
      }
      const cs = moduli.map((modulus) => ({ remainder: rnd(0, modulus - 1), modulus }));
      const r = crt(cs).result!;
      expect(r.x >= 0n && r.x < r.bigModulus).toBe(true);
      for (const c of cs) expect(Number(r.x % BigInt(c.modulus))).toBe(c.remainder);
      for (const term of r.terms) expect(Number((term.partial * BigInt(term.inverse)) % BigInt(term.modulus))).toBe(1);
    }
  });
});
