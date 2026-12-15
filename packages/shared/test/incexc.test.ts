import { describe, expect, it } from 'vitest';
import { parseIncExc, solveIncExc } from '../src/incexc';

const run = (n: string, d: string) => {
  const p = parseIncExc(n, d);
  if (!p.values) throw new Error(p.error);
  return solveIncExc(p.values);
};

describe('Inclusion–exclusion on multiples', () => {
  it('textbook: 1 to 100 and 2, 3, 5 gives 74 multiples and 26 numbers coprime to 30', () => {
    const r = run('100', '2, 3, 5');
    expect(r.sums).toEqual([103, 32, 3]);
    expect(r.union).toBe(74);
    expect(r.none).toBe(26);
    expect(r.exactly).toEqual([26, 48, 23, 3]);
    expect(r.answer).toBe('74 of the numbers 1 to 100 are multiples of 2, 3 or 5 (103 − 32 + 3 = 74), so 26 are multiples of none of them and 48 of exactly one.');
  });

  it('textbook: 1 to 1000 not divisible by 3, 5 or 7 is 457; with 4 and 6 the lcm is 12, not 24', () => {
    expect(run('1000', '3 5 7').none).toBe(457);
    const r = run('100', '4,6');
    expect(r.terms.find((t) => t.set.length === 2)!.lcm).toBe(12);
    expect(r.union).toBe(25 + 16 - 8);
    expect(r.answer).toBe('33 of the numbers 1 to 100 are multiples of 4 or 6 (41 − 8 = 33), so 67 are multiples of none of them and 25 of exactly one.');
  });

  it('matches brute force on random inputs, including every Venn region', () => {
    let seed = 5;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let t = 0; t < 150; t++) {
      const n = 1 + Math.floor(rnd() * 3000);
      const k = 2 + Math.floor(rnd() * 3);
      const ds: number[] = [];
      while (ds.length < k) {
        const d = 2 + Math.floor(rnd() * 40);
        if (!ds.includes(d)) ds.push(d);
      }
      const r = solveIncExc({ n, divisors: ds });
      const exactly = Array(k + 1).fill(0);
      const regions = new Map<number, number>();
      for (let x = 1; x <= n; x++) {
        let mask = 0;
        ds.forEach((d, i) => {
          if (x % d === 0) mask |= 1 << i;
        });
        exactly[mask.toString(2).replace(/0/g, '').length]++;
        if (mask) regions.set(mask, (regions.get(mask) ?? 0) + 1);
      }
      expect(r.exactly).toEqual(exactly);
      expect(r.union).toBe(n - exactly[0]);
      for (const g of r.regions) expect(g.count).toBe(regions.get(g.mask) ?? 0);
    }
  });

  it('huge N and an lcm beyond N', () => {
    const r = run('100000000000', '999983, 1000000');
    expect(r.terms[2]!.lcm).toBe(Infinity);
    expect(r.terms[2]!.count).toBe(0);
    expect(r.union).toBe(Math.floor(1e11 / 999983) + 1e5);
    expect(run('1', '2,3').union).toBe(0);
    expect(run('1000000000000', '2,3').union).toBe(5e11 + 333333333333 - 166666666666);
  });

  it('clear mistakes', () => {
    expect(parseIncExc('0', '2,3').error).toBe('N is a whole number from 1 to 1000000000000.');
    expect(parseIncExc('2.5', '2,3').error).toBe('N is a whole number from 1 to 1000000000000.');
    expect(parseIncExc('100', '2').error).toBe('Enter 2 to 4 divisors, separated by commas.');
    expect(parseIncExc('100', '2,3,5,7,11').error).toBe('Enter 2 to 4 divisors, separated by commas.');
    expect(parseIncExc('100', '2,1').error).toBe('Each divisor is a whole number from 2 to 1000000; “1” is not.');
    expect(parseIncExc('100', '2,x').error).toBe('Each divisor is a whole number from 2 to 1000000; “x” is not.');
    expect(parseIncExc('100', '3,5,3').error).toBe('3 is listed twice; each divisor appears once.');
  });
});
