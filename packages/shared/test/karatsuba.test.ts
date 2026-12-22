import { describe, expect, it } from 'vitest';
import { karatsubaGrowth, parseKaratsuba, solveKaratsuba } from '../src/karatsuba';

const run = (x: string, y: string) => {
  const p = parseKaratsuba({ x, y });
  if (!p.values) throw new Error(p.error);
  return solveKaratsuba(p.values);
};
const error = (x: string, y: string) => parseKaratsuba({ x, y }).error;

describe('Karatsuba multiplication', () => {
  it('1234 × 5678, the textbook example', () => {
    const r = run('1234', '5678');
    expect(r.product).toBe(7006652);
    expect(r.calls[0]).toMatchObject({ m: 2, a: 12, b: 34, c: 56, d: 78, z2: 672, z0: 2652, mixed: 6164, z1: 2840, depth: 0, role: 'whole' });
    expect(r.calls[0]!.note).toBe('1234 × 5678: cut off 2 digits, so a = 12, b = 34, c = 56, d = 78. ac = 672, bd = 2652, (a + b)(c + d) = 46 × 134 = 6164. Middle: 6164 − 672 − 2652 = 2840.');
    expect(r.lines[0]).toBe('1234 × 5678 = ac·10^4 + middle·10^2 + bd = 6720000 + 284000 + 2652 = 7006652.');
  });

  it('two digits by hand: 12 × 13 takes 3 products instead of 4', () => {
    const r = run('12', '13');
    expect(r.digitProducts).toBe(3);
    expect(r.calls).toHaveLength(1);
    expect(r.lines[0]).toBe('12 × 13 = ac·10² + middle·10 + bd = 100 + 50 + 6 = 156.');
    expect(r.answer).toBe('12 × 13 = 156. Karatsuba used 3 products of single digits, 1 fewer than the school method’s 4.');
  });

  it('random numbers: every call gives the exact product, and the count matches a separate recursion', () => {
    let seed = 17;
    const rnd = (k: number) => Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * k);
    const count = (x: bigint, y: bigint): number => {
      if (!x || !y) return 0;
      const n = Math.max(x.toString().length, y.toString().length);
      if (n === 1) return 1;
      const cut = 10n ** BigInt(Math.floor(n / 2));
      return count(x / cut, y / cut) + count(x % cut, y % cut) + count(x / cut + (x % cut), y / cut + (y % cut));
    };
    let fewer = 0;
    for (let t = 0; t < 2000; t++) {
      const [x, y] = [rnd(10 ** (1 + rnd(7))), 10 + rnd(10 ** (2 + rnd(6)) - 10)];
      const r = solveKaratsuba({ x, y });
      expect(BigInt(r.product)).toBe(BigInt(x) * BigInt(y));
      for (const c of r.calls) {
        expect(BigInt(c.product)).toBe(BigInt(c.x) * BigInt(c.y));
        expect(c.z1).toBe(c.a * c.d + c.b * c.c);
      }
      expect(r.digitProducts).toBe(count(BigInt(x), BigInt(y)));
      if (r.digitProducts < r.school) fewer++;
    }
    expect(fewer).toBeGreaterThan(200);
  });

  it('is honest when nothing is saved, and handles zeros and unequal lengths', () => {
    const r = run('99', '99');
    expect(r.product).toBe(9801);
    expect(r.digitProducts).toBeGreaterThan(4);
    expect(r.answer).toContain('more than the school method’s 4');
    expect(r.lines[2]).toContain('It pays off for long numbers.');
    expect(run('0', '1234').product).toBe(0);
    expect(run('0', '1234').calls).toHaveLength(0);
    // Zeros are free in both methods: 1002 × 3004 has 2 × 2 real digit products.
    expect(run('1002', '3004').school).toBe(4);
    // Karatsuba: 10 × 30 takes 2 (1 × 3, and the sums 1 × 3), 2 × 4 takes 1, 12 × 34 takes 3.
    expect(run('1002', '3004').digitProducts).toBe(6);
    expect(run('7', '123456').product).toBe(864192);
    expect(run('1,000', '0020').product).toBe(20000);
    expect(karatsubaGrowth(1024)).toEqual({ karatsuba: 59049, school: 1048576 });
    expect(karatsubaGrowth(8).karatsuba).toBe(27);
  });

  it('explains every mistake', () => {
    expect(error('12.5', '3')).toBe('The first number must be a whole number, 0 or more.');
    expect(error('12', '-3')).toBe('The second number must be a whole number, 0 or more.');
    expect(error('12', '12345678')).toBe('Keep the second number to 7 digits.');
    expect(error('3', '4')).toBe('Both numbers have one digit, so there is nothing to split. Make at least one of them longer.');
  });
});
