import { describe, expect, it } from 'vitest';
import { bsgsPower, parseBsgs, solveBsgs } from '../src/bsgs';

const error = (p: string, g: string, h: string) => parseBsgs({ p, g, h }).error;

describe('Baby steps and giant steps', () => {
  it('a small case by hand: 5^x = 8 mod 23', () => {
    const r = solveBsgs({ p: 23, g: 5, h: 8 });
    expect(r.order).toBe(22);
    expect(r.m).toBe(5);
    expect(r.baby).toEqual([1, 5, 2, 10, 4]);
    // 5^5 = 20 and 20 × 15 = 300 = 1 mod 23
    expect(r.factor).toBe(15);
    expect(r.giants.map((s) => s.value)).toEqual([8, 5]);
    expect(r.x).toBe(6);
    expect(r.answer).toBe('x = 6: 5^6 ≡ 8 (mod 23). Found after 5 table entries and 1 giant step.');
    expect(r.frames[2]).toBe('Giant step 1: 8 × 15 mod 23 = 5. The table has 5 at j = 1, so x = 1 × 5 + 1 = 6.');
  });

  it('the textbook case 3^x = 13 mod 17', () => {
    expect(solveBsgs({ p: 17, g: 3, h: 13 }).x).toBe(4);
  });

  it('every g and h for many primes, against trying all powers', () => {
    for (const p of [5, 7, 11, 13, 17, 23, 29, 31, 37, 41, 61]) for (let g = 2; g < p; g++) {
      const log = new Map<number, number>();
      for (let x = 0, v = 1; !log.has(v); x++, v = (v * g) % p) log.set(v, x);
      for (let h = 1; h < p; h++) {
        const r = solveBsgs({ p, g, h });
        expect(r.x).toBe(log.get(h) ?? null);
        expect(r.order).toBe(log.size);
        expect((bsgsPower(g, r.m, p) * r.factor) % p).toBe(1);
        expect(r.giants.length).toBeLessThanOrEqual(r.m);
        expect(r.naive).toBe(log.get(h) ?? log.size - 1);
      }
    }
  });

  it('large primes', () => {
    let seed = 3;
    for (let t = 0; t < 200; t++) {
      const k = (n: number) => Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * n);
      const p = [1009, 1511, 1999, 2003][k(4)]!;
      const g = 2 + k(p - 2);
      const e = k(p);
      const r = solveBsgs({ p, g, h: bsgsPower(g, e, p) });
      expect(r.x).toBe(e % r.order);
      expect(r.work).toBeLessThanOrEqual(2 * r.m);
    }
  });

  it('no answer', () => {
    const r = solveBsgs({ p: 23, g: 2, h: 5 });
    expect(r.answer).toBe('No x gives 2^x ≡ 5 (mod 23): 5 is not a power of 2.');
    expect(r.lines[0]).toBe('The powers of 2 repeat after n = 11 steps, and give only 11 of the 22 numbers.');
    expect(r.lines[2]).toBe('After 4 giant steps all 11 powers have been covered and 5 was never met.');
  });

  it('explains every mistake', () => {
    expect(error('3000', '2', '3')).toBe('p must be a prime number from 5 to 2003.');
    expect(error('x', '2', '3')).toBe('p must be a prime number from 5 to 2003.');
    expect(error('21', '2', '3')).toBe('21 is not a prime number.');
    expect(error('23', '1', '3')).toBe('g must be a whole number from 2 to 22.');
    expect(error('23', '5', '23')).toBe('h must be a whole number from 1 to 22.');
  });
});
