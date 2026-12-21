import { describe, expect, it } from 'vitest';
import { parsePrimality, powMod, solvePrimality, trialFactors } from '../src/primality';

const run = (...a: Parameters<typeof parsePrimality>) => {
  const p = parsePrimality(...a);
  if (!p.values) throw new Error(p.error);
  return solvePrimality(p.values);
};

describe('Fermat and Miller–Rabin primality tests', () => {
  it('561, the smallest Carmichael number, fools Fermat but not Miller–Rabin', () => {
    const r = run('561', '2');
    expect([r.s, r.d]).toEqual([4, 35]);
    expect(r.bases[0]!.fermat).toBe(1);
    expect(r.bases[0]!.seq).toEqual([263, 166, 67, 1]);
    expect(r.bases[0]!.mrPasses).toBe(false);
    expect(r.factors).toEqual([3, 11, 17]);
    expect(r.answer).toBe('561 = 3 × 11 × 17 is composite. Fermat is fooled for base 2, but Miller–Rabin finds the witness 2.');
  });

  it('a prime passes every base, and strong liars exist (2047 to base 2)', () => {
    const p = run('97', '2 3 5');
    expect(p.isPrime).toBe(true);
    expect(p.bases.every((x) => x.fermatPasses && x.mrPasses)).toBe(true);
    expect(p.answer).toBe('97 is prime, and it passes Fermat and Miller–Rabin for bases 2, 3 and 5, as every prime must.');
    const l = run('2047', '2');
    expect(l.factors).toEqual([23, 89]);
    expect(l.answer).toBe('2047 = 23 × 89 is composite, but it passes both tests for base 2: that base is a strong liar. Try more bases.');
    expect(run('2047', '2 3').mrSays).toBe('composite');
    const c = run('91', '2');
    expect(c.answer).toBe('91 = 7 × 13 is composite: both tests catch it, with the witness 2.');
  });

  it('square-and-multiply ladder and BigInt powers are exact', () => {
    const r = run('561', '7');
    expect(r.ladder.map((x) => x.bit).join('')).toBe('100011');
    expect(r.ladder.at(-1)!.value).toBe(powMod(7, 35, 561));
    expect(powMod(3, 200, 1_000_000_000_039)).toBe(Number(3n ** 200n % 1_000_000_000_039n));
    expect(run('999999999989', '2 3 5 7').isPrime).toBe(true);
  });

  it('Miller–Rabin never rejects a prime and with bases 2, 3, 5, 7 agrees with trial division below 20,000', () => {
    for (let n = 9; n < 20000; n += 2) {
      const r = solvePrimality({ n, bases: [2, 3, 5, 7].filter((a) => a <= n - 2) });
      expect(r.mrSays === 'prime').toBe(r.isPrime);
      if (r.isPrime) expect(r.fermatSays).toBe('prime');
      expect(trialFactors(n).reduce((a, b) => a * b, 1)).toBe(n);
    }
  });

  it('clear mistakes', () => {
    expect(parsePrimality('', '2').error).toBe('Type the number to test, such as 561.');
    expect(parsePrimality('5.5', '2').error).toBe('n must be a whole number.');
    expect(parsePrimality('3', '2').error).toBe('Choose n from 5 to 1,000,000,000,000.');
    expect(parsePrimality('100', '3').error).toBe('100 is even, so it is divisible by 2. The tests are for odd n.');
    expect(parsePrimality('561', '').error).toBe('Type at least one base, such as 2 3 5.');
    expect(parsePrimality('561', '2 3 5 7 11 13 17').error).toBe('Use at most 6 bases.');
    expect(parsePrimality('561', '560').error).toBe('"560" is not a usable base. Bases run from 2 to n − 2 = 559.');
    expect(parsePrimality('561', '2 2').error).toBe('Base 2 is listed twice.');
  });
});
