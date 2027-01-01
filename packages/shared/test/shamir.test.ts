import { describe, expect, it } from 'vitest';
import { parseShamir, shamirInverse, shamirShare, solveShamir } from '../src/shamir';

const base = { p: '17', secret: '13', coefs: '10 2', n: '5', use: '1 2 3' };
const run = (o: Partial<typeof base> = {}) => {
  const p = parseShamir({ ...base, ...o });
  if (!p.values) throw new Error(p.error);
  return solveShamir(p.values);
};

describe('Shamir secret sharing', () => {
  it('textbook example: 13 + 10x + 2x² mod 17', () => {
    const r = run();
    expect(r.formula).toBe('f(x) = 13 + 10x + 2x² mod 17');
    expect(r.shares.map((s) => s.y)).toEqual([8, 7, 10, 0, 11]);
    // L at 0 for x = 1, 2, 3 is 3, −3, 1.
    expect(r.terms.map((t) => t.weight)).toEqual([3, 14, 1]);
    expect(r.terms[0]!.note).toBe('Share 1: L = 2·3 / (2 − 1)·(3 − 1) = 6 / 2. The inverse of 2 is 9, so L = 3. 8 × 3 = 7 mod 17. Sum so far: 7.');
    expect(r.answer).toBe('Shares 1, 2 and 3 give the secret 13.');
    expect(run({ use: '4 2 5 1' }).recovered).toBe(13);
  });

  it('too few shares leave every secret equally possible (counted)', () => {
    const r = run({ use: '2 5' });
    expect(r).toMatchObject({ enough: false, recovered: null, terms: [] });
    expect(r.answer).toBe('Shares 2 and 5 are too few: 3 are needed. Every secret from 0 to 16 is still equally possible.');
    expect(run({ use: '4' }).answer).toContain('Share 4 is too few');
    const fits = (use: number[]) => {
      const count = Array(17).fill(0) as number[];
      for (let s = 0; s < 17; s++) for (let a = 0; a < 17; a++) for (let b = 0; b < 17; b++) if (use.every((x) => shamirShare(s, [a, b], 17, x) === r.shares[x - 1]!.y)) count[s]!++;
      return count;
    };
    expect(fits([2, 5])).toEqual(Array(17).fill(1));
    expect(fits([4])).toEqual(Array(17).fill(17));
    expect(fits([1, 2, 3])).toEqual(Array.from({ length: 17 }, (_, s) => (s === 13 ? 1 : 0)));
  });

  it('any k shares give the secret back (random), and inverses are right', () => {
    for (const p of [5, 97, 997]) for (let a = 1; a < p; a++) expect((a * shamirInverse(a, p)) % p).toBe(1);
    let seed = 3;
    const int = (n: number) => (seed = (seed * 16807) % 2147483647) % n;
    for (let i = 0; i < 500; i++) {
      const p = [13, 101, 257, 997][int(4)]!;
      const k = 2 + int(5);
      const n = k + int(13 - k);
      const all = Array.from({ length: n }, (_, j) => j + 1).sort(() => int(3) - 1);
      const input = { p, secret: int(p), coefs: Array.from({ length: k - 1 }, () => int(p)), n, use: all.slice(0, k + int(n - k + 1)) };
      const r = solveShamir(input);
      // Shares against plain powers.
      for (const s of r.shares) expect(s.y).toBe(Number([input.secret, ...input.coefs].reduce((v, a, e) => v + BigInt(a) * BigInt(s.x) ** BigInt(e), 0n) % BigInt(p)));
      expect(r.recovered).toBe(input.secret);
    }
  });

  it('mistakes', () => {
    const e = (o: Partial<typeof base>) => parseShamir({ ...base, ...o }).error;
    expect(e({ p: '15' })).toBe('The modulus p must be a prime number from 5 to 997.');
    expect(e({ p: '1009' })).toBe('The modulus p must be a prime number from 5 to 997.');
    expect(e({ secret: '17' })).toBe('The secret must be a whole number from 0 to 16.');
    expect(e({ coefs: '' })).toBe('Type 1 to 5 random numbers; with one of them 2 shares are needed.');
    expect(e({ coefs: '3 17' })).toBe('The random numbers must be whole numbers from 0 to 16.');
    expect(e({ n: '2' })).toBe('Make 3 to 12 shares.');
    expect(e({ p: '5', secret: '1', coefs: '1 2', n: '5' })).toBe('Make 3 to 4 shares.');
    expect(e({ use: '' })).toBe('Type which shares come together, such as 1 3 4.');
    expect(e({ use: '1 6' })).toBe('The shares have the numbers 1 to 5.');
    expect(e({ use: '1 1 2' })).toBe('The same share is typed twice; it counts only once.');
  });
});
