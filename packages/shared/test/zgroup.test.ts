import { describe, expect, it } from 'vitest';
import { parseZGroup, solveZGroup } from '../src/zgroup';

const solve = (n: number, op: 'add' | 'mul', a: number) => solveZGroup(parseZGroup(String(n), op, String(a)).values!);
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
const phi = (n: number) => Array.from({ length: n }, (_, i) => i).filter((k) => gcd(k, n) === 1).length;
const isPrime = (p: number) => p > 1 && Array.from({ length: p - 2 }, (_, i) => i + 2).every((d) => p % d !== 0);
/** Primitive roots exist exactly for n = 2, 4, p^k and 2p^k with p an odd prime. */
const hasPrimitiveRoot = (n: number) => {
  if (n === 2 || n === 4) return true;
  let m = n % 2 === 0 ? n / 2 : n;
  if (m % 2 === 0) return false;
  for (let p = 3; p <= m; p += 2)
    if (m % p === 0) {
      if (!isPrime(p)) return false;
      while (m % p === 0) m /= p;
      return m === 1;
    }
  return false;
};

describe('groups modulo n', () => {
  it('Z12 under addition', () => {
    const r = solve(12, 'add', 8);
    expect(r.size).toBe(12);
    expect(r.generators).toEqual([1, 5, 7, 11]);
    expect(r.powers).toEqual([8, 4, 0]);
    expect(r.subgroups.map((s) => s.members.length)).toEqual([1, 2, 3, 4, 6, 12]);
    expect(r.answer).toBe('Z₁₂ has order 12 and is cyclic with 4 generators; 8 has order 3.');
    expect(r.lines[4]).toBe('⟨8⟩: 1·8 = 8, 2·8 = 4, 3·8 = 0, so ⟨8⟩ = {0, 4, 8} and 8 has order 3; its inverse is 4 (8 + 4 ≡ 0).');
  });
  it('Z7* is cyclic with primitive roots 3 and 5', () => {
    const r = solve(7, 'mul', 2);
    expect(r.elements.map((e) => e.value)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(r.generators).toEqual([3, 5]);
    expect(r.powers).toEqual([2, 4, 1]);
    expect(r.elements.find((e) => e.value === 3)!.inverse).toBe(5);
    expect(r.table![1]).toEqual([2, 4, 6, 1, 3, 5]);
  });
  it('Z8* and Z15* are not cyclic', () => {
    const r8 = solve(8, 'mul', 3);
    expect(r8.cyclic).toBe(false);
    expect(r8.elements.map((e) => e.order)).toEqual([1, 2, 2, 2]);
    expect(r8.answer).toBe('Z₈* has order 4 and is not cyclic; 3 has order 2.');
    const r15 = solve(15, 'mul', 2);
    expect(r15.size).toBe(8);
    expect(r15.lines[3]).toBe('Z₁₅* is not cyclic: no element has order 8; the largest order is 4.');
  });
  it('agrees with number theory for every n up to 60', () => {
    for (let n = 2; n <= 60; n++) {
      const add = solve(n, 'add', 1);
      expect(add.size).toBe(n);
      expect(add.generators.length).toBe(phi(n));
      // One cyclic subgroup for each divisor of n.
      expect(add.subgroups.length).toBe(Array.from({ length: n }, (_, i) => i + 1).filter((d) => n % d === 0).length);
      for (const e of add.elements) expect(e.order).toBe(n / gcd(e.value, n));
      const mul = solve(n, 'mul', 1);
      expect(mul.size).toBe(phi(n));
      expect(mul.cyclic, `n = ${n}`).toBe(hasPrimitiveRoot(n));
      if (mul.cyclic) expect(mul.generators.length).toBe(phi(phi(n)));
      for (const r of [add, mul]) {
        for (const e of r.elements) {
          expect(r.size % e.order).toBe(0);
          const inv = r.input.op === 'add' ? (e.value + e.inverse) % n : (e.value * e.inverse) % n;
          expect(inv).toBe(r.identity);
        }
        for (const s of r.subgroups) expect(r.size % s.members.length).toBe(0);
      }
    }
  });
  it('table only for small groups; negative and large a are reduced mod n', () => {
    expect(solve(13, 'add', 1).table).toBeUndefined();
    expect(solve(12, 'add', 1).table).toHaveLength(12);
    expect(parseZGroup('10', 'add', '−3').values!.a).toBe(7);
    expect(parseZGroup('10', 'mul', '13').values!.a).toBe(3);
  });
});

describe('parseZGroup errors', () => {
  it('names every mistake', () => {
    expect(parseZGroup('', 'add', '1').error).toBe('Type the modulus n.');
    expect(parseZGroup('x', 'add', '1').error).toBe('"x" is not a whole number (the modulus n).');
    expect(parseZGroup('1', 'add', '1').error).toBe('Use a modulus from 2 to 60.');
    expect(parseZGroup('61', 'add', '1').error).toBe('Use a modulus from 2 to 60.');
    expect(parseZGroup('12', 'add', '').error).toBe('Type an element a to see the subgroup it generates.');
    expect(parseZGroup('12', 'add', '2.5').error).toBe('"2.5" is not a whole number (the element a).');
    expect(parseZGroup('12', 'mul', '4').error).toBe('4 is not in Z₁₂*: gcd(4, 12) = 4, so it has no inverse mod 12. Pick a number coprime to 12.');
    expect(parseZGroup('12', 'mul', '12').error).toBe('0 is not in Z₁₂*: gcd(0, 12) = 12, so it has no inverse mod 12. Pick a number coprime to 12.');
  });
});
