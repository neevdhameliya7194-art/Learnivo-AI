import { describe, expect, it } from 'vitest';
import { ROOKPOLY_EXAMPLES, parseRook, rookNumbers, solveRook } from '../src/rookpoly';

const run = (t: string) => {
  const p = parseRook(t);
  if (!p.values) throw new Error(p.error);
  return solveRook(p.values);
};

function permutations(n: number): number[][] {
  if (n === 0) return [[]];
  return permutations(n - 1).flatMap((p) => Array.from({ length: n }, (_, i) => [...p.slice(0, i), n - 1, ...p.slice(i)]));
}

describe('Rook polynomials', () => {
  it('a diagonal of forbidden squares gives derangements: 44 for n = 5', () => {
    const r = run(ROOKPOLY_EXAMPLES[1].board);
    expect(r.r).toEqual([1, 5, 10, 10, 5, 1]);
    expect(r.polynomial).toBe('1 + 5x + 10x² + 10x³ + 5x⁴ + x⁵');
    expect(r.answer).toBe('44 of the 120 arrangements avoid every forbidden square.');
  });

  it('the seating (ménage) numbers: 13 for n = 5', () => {
    const r = run(ROOKPOLY_EXAMPLES[2].board);
    expect(r.r).toEqual([1, 10, 35, 50, 25, 2]);
    expect(r.allowed).toBe(13);
  });

  it('a full board has C(n, k)² k! placements, and nothing is left', () => {
    expect(rookNumbers([[true, true, true], [true, true, true], [true, true, true]])).toEqual([1, 9, 18, 6]);
    expect(run('XX\nXX')).toMatchObject({ allowed: 0, example: null });
    expect(run('..\n..')).toMatchObject({ allowed: 2, polynomial: '1' });
    const no = run(ROOKPOLY_EXAMPLES[3].board);
    expect(no).toMatchObject({ allowed: 0, example: null });
  });

  it('agrees with listing all permutations and all placements on random boards', () => {
    let seed = 13;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let t = 0; t < 120; t++) {
      const n = 2 + Math.floor(rnd() * 5);
      const d = rnd();
      const forbidden = Array.from({ length: n }, () => Array.from({ length: n }, () => rnd() < d));
      const r = solveRook({ n, forbidden });
      const free = permutations(n).filter((p) => p.every((c, row) => !forbidden[row]![c]));
      expect(r.allowed).toBe(free.length);
      expect(r.example !== null).toBe(free.length > 0);
      if (r.example) expect(free.some((p) => p.join() === r.example!.join())).toBe(true);
      // Deletion rule: r_k(B) = r_k(B without a square) + r_{k−1}(B without its row and column).
      const cut = (b: boolean[][]): number[] => {
        const i = b.findIndex((row) => row.includes(true));
        if (i < 0) return [1];
        const j = b[i]!.indexOf(true);
        const without = cut(b.map((row, a) => row.map((x, c) => x && !(a === i && c === j))));
        const minor = cut(b.map((row, a) => row.map((x, c) => x && a !== i && c !== j)));
        return Array.from({ length: Math.max(without.length, minor.length + 1) }, (_, k) => (without[k] ?? 0) + (minor[k - 1] ?? 0));
      };
      if (r.squares <= 14) cut(forbidden).forEach((v, k) => expect(r.r[k] ?? 0).toBe(v));
    }
  });

  it('clear mistakes', () => {
    expect(parseRook('X').error).toBe('Give a board of 2 to 7 rows, one on each line.');
    expect(parseRook('XO\n..').error).toBe('Use only X (forbidden) and . (allowed) on the board.');
    expect(parseRook('X..\n..\n...').error).toBe('The board must be square: row 2 has 2 squares, not 3.');
  });
});
