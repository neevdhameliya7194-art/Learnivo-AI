import { describe, expect, it } from 'vitest';
import { GCDT_EXAMPLES, gcdtGcd, gcdtIndex, parseGcdt, solveGcdt } from '../src/gcdtest';

const base = GCDT_EXAMPLES[0]!;
const run = (t: Partial<typeof base>) => {
  const p = parseGcdt({ ...base, ...t });
  if (!p.values) throw new Error(p.error);
  return solveGcdt(p.values);
};

describe('GCD test', () => {
  it('writing even and reading odd elements never clashes', () => {
    expect(run({}).answer).toBe('gcd(2, 2) = 2 does not divide 1, so no two rounds touch the same element. The loop can run in parallel.');
  });

  it('X[i] = X[i − 1]: each round needs the one before', () => {
    const r = run({ ...GCDT_EXAMPLES[1]! });
    expect(r).toMatchObject({ flow: 7, anti: 0, distance: 1, parallel: false });
    expect(r.answer).toBe('gcd(1, 1) = 1 divides −1, and 7 pairs of rounds share an element. The rounds cannot simply run in parallel.');
    expect(run({ ...GCDT_EXAMPLES[1]!, d: '1' })).toMatchObject({ flow: 0, anti: 7, distance: -1 });
  });

  it('the test passes but the bounds rule a clash out', () => {
    expect(run({ ...GCDT_EXAMPLES[2]! }).answer).toBe('gcd(1, 1) = 1 divides 20, so a clash is possible, but none falls inside these rounds. The loop can run in parallel.');
    expect(run({ d: '0' }).answer).toContain('only inside a single round');
  });

  it('X[2i] = X[3i − 5]: both directions and one round with itself', () => {
    const r = run({ ...GCDT_EXAMPLES[3]! });
    expect(r.pairs).toEqual([
      { write: 2, read: 3, element: 4, kind: 'flow' },
      { write: 5, read: 5, element: 10, kind: 'same' },
      { write: 8, read: 7, element: 16, kind: 'anti' },
    ]);
    expect(r.distance).toBeNull();
  });

  it('against a double loop, and against running the loop in another order', () => {
    let seed = 21;
    const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    const int = (lo: number, hi: number) => lo + Math.floor(rnd() * (hi - lo + 1));
    for (let t = 0; t < 400; t++) {
      const m = () => int(1, 4) * (rnd() < 0.3 ? -1 : 1);
      const first = int(-3, 3);
      const i = { a: m(), b: int(-6, 6), c: m(), d: int(-6, 6), first, last: first + int(1, 9) };
      const r = solveGcdt(i);
      const found: [number, number][] = [];
      for (let x = i.first; x <= i.last; x++) for (let y = i.first; y <= i.last; y++) if (i.a * x + i.b === i.c * y + i.d) found.push([x, y]);
      expect(r.pairs.map((p) => [p.write, p.read])).toEqual(found);
      if (!r.possible) expect(found).toEqual([]);
      const exec = (order: number[]) => {
        const X = new Map<number, number>();
        const get = (n: number) => X.get(n) ?? n * 7 + 1000;
        for (const v of order) X.set(i.a * v + i.b, get(i.c * v + i.d) + 1);
        return JSON.stringify([...X].sort((p, q) => p[0] - q[0]));
      };
      const order = Array.from({ length: i.last - i.first + 1 }, (_, n) => i.first + n);
      if (r.parallel) expect(exec([...order].reverse())).toBe(exec(order));
      else expect(exec([...order].reverse())).not.toBe(exec(order));
    }
  });

  it('helpers and clear mistakes', () => {
    expect(gcdtGcd(-12, 18)).toBe(6);
    expect([gcdtIndex(1, 0), gcdtIndex(-1, 3), gcdtIndex(2, -5)]).toEqual(['i', '−i + 3', '2i − 5']);
    const bad = (t: Partial<typeof base>) => parseGcdt({ ...base, ...t }).error;
    expect(bad({ a: '0' })).toBe('a is a whole number from −20 to 20, but not 0.');
    expect(bad({ c: 'x' })).toBe('c is a whole number from −20 to 20, but not 0.');
    expect(bad({ d: '101' })).toBe('d is a whole number from −100 to 100.');
    expect(bad({ first: '' })).toBe('The first and last i are whole numbers from −100 to 100.');
    expect(bad({ last: '1' })).toBe('The last i must be above the first i.');
    expect(bad({ last: '17' })).toBe('Use at most 16 rounds.');
  });
});
