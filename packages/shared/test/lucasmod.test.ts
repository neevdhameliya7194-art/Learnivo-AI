import { describe, expect, it } from 'vitest';
import { LUCAS_EXAMPLES, lucasMod, parseLucas, solveLucas, type LucasFields } from '../src/lucasmod';

const base = LUCAS_EXAMPLES[0]!.fields;
const run = (n: number, k: number, p: number) => solveLucas(parseLucas({ n: String(n), k: String(k), p: String(p) }).values!);

/** The binomial itself, in exact whole numbers of any length. */
function choose(n: number, k: number): bigint {
  let v = 1n;
  for (let i = 1n; i <= BigInt(k); i++) v = (v * (BigInt(n) - i + 1n)) / i;
  return v;
}

describe('Lucas’ theorem', () => {
  it('works digit by digit', () => {
    // 100 = 202 and 30 = 042 in base 7: the middle digit 4 is larger than 0.
    const r = run(100, 30, 7);
    expect(r.digits.map((d) => [d.place, d.n, d.k, d.choose])).toEqual([[49, 2, 0, 1], [7, 0, 4, 0], [1, 2, 2, 1]]);
    expect(r.answer).toBe('C(100, 30) mod 7 = 0, because the digit 4 of k is larger than the digit 0 of n above it.');
    expect(run(21, 5, 2).answer).toBe('C(21, 5) mod 2 = 1.');
    expect(run(10, 3, 7).value).toBe(120 % 7);
  });

  it('agrees with the exact binomial for every n up to 60 and six primes, and so does the power of p', () => {
    for (const p of [2, 3, 5, 7, 11, 59])
      for (let n = 0; n <= 60; n++) {
        let nonzero = 0;
        for (let k = 0; k <= n; k++) {
          const r = run(n, k, p);
          let c = choose(n, k);
          expect(r.value).toBe(Number(c % BigInt(p)));
          expect(lucasMod(n, k, p)).toBe(r.value);
          let power = 0;
          for (; c % BigInt(p) === 0n; c /= BigInt(p)) power++;
          expect(r.power).toBe(power);
          if (r.value) nonzero++;
        }
        expect(run(n, 0, p).rowNonzero).toBe(nonzero);
      }
  });

  it('large numbers against the exact value', () => {
    for (const [n, k, p] of [[1000000, 1000, 13], [987654321, 400, 97], [999999999, 250, 2]] as const) expect(run(n, k, p).value).toBe(Number(choose(n, k) % BigInt(p)));
    expect(run(1e9, 5e8, 97).digits).toHaveLength(5);
    expect(run(0, 0, 5)).toMatchObject({ value: 1, power: 0, rowNonzero: 1 });
  });

  it('clear mistakes', () => {
    const err = (f: Partial<LucasFields>) => parseLucas({ ...base, ...f }).error;
    expect(err({ n: '-1' })).toBe('n is a whole number from 0 to 1000000000.');
    expect(err({ n: '1000000001' })).toBe('n is a whole number from 0 to 1000000000.');
    expect(err({ k: '101' })).toBe('k is a whole number from 0 to n = 100.');
    expect(err({ p: '1' })).toBe('p is a prime from 2 to 97.');
    expect(err({ p: '91' })).toBe('91 = 7 × 13 is not a prime, and the theorem needs one.');
  });
});
