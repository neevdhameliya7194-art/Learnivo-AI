import { describe, expect, it } from 'vitest';
import { parsePoset, solvePoset } from '../src/poset';

const run = (...a: Parameters<typeof parsePoset>) => {
  const p = parsePoset(...a);
  if (!p.values) throw new Error(p.error);
  return solvePoset(p.values);
};
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
const isPrime = (n: number) => n > 1 && Array.from({ length: n - 2 }, (_, i) => i + 2).every((d) => n % d !== 0);

describe('Posets and Hasse diagrams', () => {
  it('D30 is a lattice with 12 Hasse edges', () => {
    const r = run('D30', '6', '10');
    expect(r.input.els).toEqual([1, 2, 3, 5, 6, 10, 15, 30]);
    expect(r.covers.length).toBe(12);
    expect(r.levels).toEqual([0, 1, 1, 1, 2, 2, 2, 3]);
    expect(r.answer).toBe('6 ∨ 10 = 30, 6 ∧ 10 = 2; a lattice, 12 Hasse edges.');
    expect(r.lines[1]).toBe('Hasse diagram (y covers x: x divides y with nothing in between): 1–2, 1–3, 1–5, 2–6, 2–10, 3–6, 3–15, 5–10, 5–15, 6–30, 10–30, 15–30. 12 edges.');
    expect(r.lines[3]).toBe('A longest chain: 1 < 2 < 6 < 30 (4 elements).');
  });

  it('two minimal upper bounds: no join, so not a lattice', () => {
    const r = run('1 2 3 12 18', '2', '3');
    expect(r.lub).toBeNull();
    expect(r.upper).toEqual([12, 18]);
    expect(r.greatest).toBeNull();
    expect(r.maximal).toEqual([12, 18]);
    expect(r.lines[4]).toBe('Upper bounds of {2, 3}: 12, 18. Least upper bound (join) 2 ∨ 3: none, because no upper bound divides all the others.');
    expect(r.lines[6]).toBe('Not a lattice: {2, 3} has no least upper bound (upper bounds: 12, 18).');
  });

  it('no lower bound at all, and several minimal elements', () => {
    const r = run('2 4 5 10 20 25', '4', '5');
    expect(r.minimal).toEqual([2, 5]);
    expect(r.least).toBeNull();
    expect(r.answer).toBe('4 ∨ 5 = 20, 4 ∧ 5 = none; not a lattice, 6 Hasse edges.');
    expect(r.lines[5]).toBe('Lower bounds of {4, 5}: none. Greatest lower bound (meet) 4 ∧ 5: none, because there is no lower bound at all.');
    expect(r.lines[6]).toBe('Not a lattice: {2, 5} has no greatest lower bound (lower bounds: none).');
  });

  it('in every Dn the join is the lcm, the meet the gcd, and y covers x exactly when y/x is prime', () => {
    for (let n = 2; n <= 400; n++) {
      const p = parsePoset(`D${n}`, '1', '1');
      if (!p.values) continue;
      const els = p.values.els;
      const r = solvePoset(p.values);
      expect(r.isLattice).toBe(true);
      const expected = els.flatMap((x) => els.filter((y) => y % x === 0 && isPrime(y / x)).map((y) => [x, y]));
      expect(r.covers).toEqual(expected);
      for (const a of els)
        for (const b of els) {
          const q = solvePoset({ els, a, b });
          expect(q.glb).toBe(gcd(a, b));
          expect(q.lub).toBe((a * b) / gcd(a, b));
        }
    }
  }, 30_000); // Brute-force check: slow on a busy laptop, so not the 5 s default.

  it('the reflexive-transitive closure of the Hasse edges gives back the whole order on random sets', () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 150; t++) {
      const set = new Set<number>();
      const size = 2 + Math.floor(rnd() * 9);
      while (set.size < size) set.add(1 + Math.floor(rnd() * 60));
      const els = [...set].sort((x, y) => x - y);
      const r = solvePoset({ els, a: els[0]!, b: els[1]! });
      const reach = new Set(els.map((x) => `${x},${x}`));
      let grew = true;
      for (const [x, y] of r.covers) reach.add(`${x},${y}`);
      while (grew) {
        grew = false;
        for (const k of [...reach]) {
          const [x, y] = k.split(',').map(Number);
          for (const [u, v] of r.covers)
            if (u === y && !reach.has(`${x},${v}`)) {
              reach.add(`${x},${v}`);
              grew = true;
            }
        }
      }
      expect(reach.size).toBe(r.relationCount);
      for (const k of reach) {
        const [x, y] = k.split(',').map(Number);
        expect(y! % x!).toBe(0);
      }
      // A longest chain climbs one level per step and has (highest level + 1) elements.
      expect(r.chain.length).toBe(Math.max(...r.levels) + 1);
      for (let i = 1; i < r.chain.length; i++) expect(r.covers).toContainEqual([r.chain[i - 1], r.chain[i]]);
    }
  });

  it('clear mistakes', () => {
    expect(parsePoset('', '1', '1').error).toBe('Type the elements, such as 1 2 3 6, or D30 for the divisors of 30.');
    expect(parsePoset('D1', '1', '1').error).toBe('Use Dn with n from 2 to 10000.');
    expect(parsePoset('D720', '1', '1').error).toBe('D720 has 30 divisors: pick a number with at most 16.');
    expect(parsePoset('1 2 x', '1', '2').error).toBe('"x" is not a whole number from 1 to 10000.');
    expect(parsePoset('1 0', '1', '1').error).toBe('"0" is not a whole number from 1 to 10000.');
    expect(parsePoset('1 2 2', '1', '2').error).toBe('2 is listed twice: give each element once.');
    expect(parsePoset('7', '7', '7').error).toBe('Use 2 to 16 elements.');
    expect(parsePoset('1 2 4', '3', '2').error).toBe('Pick a from the set: 1, 2, 4.');
    expect(parsePoset('d12', '4', '').error).toBe('Pick b from the set: 1, 2, 3, 4, 6, 12.');
    expect(parsePoset('6, 1, 3', '1', '6').values?.els).toEqual([1, 3, 6]);
  });
});
