import { describe, expect, it } from 'vitest';
import { jacobiSteps, parseQres, solveQres } from '../src/quadres';

const run = (a: string, n: string) => {
  const p = parseQres(a, n);
  if (!p.values) throw new Error(p.error);
  return solveQres(p.values);
};
/** Legendre symbol by looking at every square. */
const byHand = (a: number, p: number) => {
  const r = ((a % p) + p) % p;
  if (r === 0) return 0;
  for (let x = 1; x < p; x++) if ((x * x) % p === r) return 1;
  return -1;
};
const factors = (n: number) => {
  const out: number[] = [];
  for (let d = 3; n > 1; d += 2) while (n % d === 0) out.push(d), (n /= d);
  return out;
};

describe('Quadratic residues', () => {
  it('textbook values', () => {
    expect(run('3', '11').residues).toEqual([1, 3, 4, 5, 9]);
    expect(run('3', '11').answer).toBe('x² ≡ 3 (mod 11) is solvable: x = 5 or x = 6. The symbol (3/11) is +1.');
    expect(run('-1', '13').symbol).toBe(1);
    expect(run('-1', '7').symbol).toBe(-1);
    // The usual example of reciprocity: (1001/9907) = −1.
    const r = run('1001', '9907');
    expect(r.symbol).toBe(-1);
    expect(r.euler).toBe(9906);
    expect(r.answer).toBe('x² ≡ 1001 (mod 9907) has no solution, because the symbol (1001/9907) is −1.');
    expect(r.steps[0]!.note).toBe('Turn it over: 1001 mod 4 = 1 and 9907 mod 4 = 3, so the sign stays. Then 9907 mod 1001 = 898. Now (898/1001).');
  });

  it('+1 proves nothing for a composite modulus', () => {
    expect(run('2', '15').answer).toBe('x² ≡ 2 (mod 15) has no solution, although the symbol (2/15) is +1: 15 is not prime, so +1 proves nothing.');
    expect(run('4', '15').roots).toEqual([2, 7, 8, 13]);
    expect(run('6', '15').answer).toBe('x² ≡ 6 (mod 15) is solvable: x = 6 or x = 9. The symbol (6/15) is 0.');
    expect(run('3', '9').answer).toBe('x² ≡ 3 (mod 9) has no solution, although the symbol (3/9) is 0: 9 is not prime, so 0 proves nothing.');
  });

  it('matches the product of Legendre symbols for every a and every odd n up to 199', () => {
    for (let n = 3; n < 200; n += 2) {
      const f = factors(n);
      for (let a = -5; a < n + 3; a++) expect(jacobiSteps(a, n).symbol, `${a}/${n}`).toBe(f.reduce((s, p) => s * byHand(a, p), 1) + 0);
    }
  });

  it('for primes: Euler, the roots, and (p − 1)/2 residues', () => {
    for (const p of [3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 97, 101, 499, 9973]) {
      for (let a = 1; a < Math.min(p, 40); a++) {
        const r = solveQres({ a, n: p });
        expect(r.prime).toBe(true);
        expect(r.euler).toBe(r.symbol === 1 ? 1 : p - 1);
        expect(r.roots.length).toBe(1 + r.symbol);
        expect(r.residues.length).toBe((p - 1) / 2);
      }
    }
  });

  it('clear mistakes', () => {
    expect(parseQres('x', '7').error).toBe('The number a must be whole, from −99999 to 99999.');
    expect(parseQres('2', '8').error).toBe('The modulus n must be an odd number from 3 to 9999.');
    expect(parseQres('2', '1').error).toBe('The modulus n must be an odd number from 3 to 9999.');
  });
});
