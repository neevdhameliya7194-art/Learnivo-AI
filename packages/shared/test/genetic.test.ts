import { describe, expect, it } from 'vitest';
import { gaFitness, parseGenetic, showGenetic, solveGenetic, type GeneticFields } from '../src/genetic';

const BASE: GeneticFields = { population: '01101 11000 01000 10011', fitness: 'square', randoms: '0.1 0.5 0.3 0.9', sites: '4 2' };
const run = (f: Partial<GeneticFields>) => {
  const p = parseGenetic({ ...BASE, ...f });
  if (!p.values) throw new Error(p.error);
  return solveGenetic(p.values);
};

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

describe('Genetic algorithm, one generation', () => {
  it("Goldberg's x² example: 1170 → 1754 total fitness", () => {
    const r = run({});
    expect(r.rows.map((x) => [x.x, x.f])).toEqual([
      [13, 169],
      [24, 576],
      [8, 64],
      [19, 361],
    ]);
    expect(r.before).toEqual({ sum: 1170, avg: 292.5, max: 576 });
    expect(r.rows.map((x) => showGenetic(x.p))).toEqual(['0.1444', '0.4923', '0.05470', '0.3085'].map((s) => String(Number(s))));
    expect(r.rows.map((x) => showGenetic(x.expected))).toEqual(['0.5778', '1.969', '0.2188', '1.234']);
    expect(r.picks.map((p) => p.index)).toEqual([0, 1, 1, 3]);
    expect(r.rows.map((x) => x.picked)).toEqual([1, 2, 0, 1]);
    expect(r.pairs).toEqual([
      { parents: ['01101', '11000'], site: 4, children: ['01100', '11001'] },
      { parents: ['11000', '10011'], site: 2, children: ['11011', '10000'] },
    ]);
    expect(r.next.map((x) => [x.x, x.f])).toEqual([
      [12, 144],
      [25, 625],
      [27, 729],
      [16, 256],
    ]);
    expect(r.after).toEqual({ sum: 1754, avg: 438.5, max: 729 });
    expect(r.answer).toBe('Average fitness rises from 292.5 to 438.5 and the best rises from 576 to 729 in one generation.');
  });

  it('roulette slices: the boundaries go to the next string, and zero-fitness strings are never picked', () => {
    // Fitness 0, 1, 1, 2 (ones): cumulative 0, 0.25, 0.5, 1.
    const r = run({ population: '000 001 010 011', fitness: 'ones', randoms: '0 0.25 0.4999 0.5', sites: '1 2' });
    expect(r.rows.map((x) => x.cumulative)).toEqual([0, 0.25, 0.5, 1]);
    expect(r.picks.map((p) => p.index)).toEqual([1, 2, 2, 3]);
    expect(r.rows[0]!.picked).toBe(0);
  });

  it('the peak fitness x(M − x) is largest in the middle', () => {
    expect(gaFitness('peak', '01111')).toBe(15 * 16);
    expect(gaFitness('peak', '11111')).toBe(0);
    expect(gaFitness('ones', '10110')).toBe(3);
    const r = run({ fitness: 'peak' });
    expect(r.answer).toMatch(/^Average fitness (rises|falls|stays)/);
  });

  it('crossover keeps every bit column (the same 1s per position) and matches a brute-force roulette', () => {
    const g = rng(99);
    for (let t = 0; t < 300; t++) {
      const bits = 2 + Math.floor(g() * 7);
      const size = 2 * (1 + Math.floor(g() * 4));
      const pop = Array.from({ length: size }, () => Array.from({ length: bits }, () => (g() < 0.5 ? '0' : '1')).join(''));
      const fitness = (['square', 'peak', 'ones'] as const)[Math.floor(g() * 3)]!;
      if (pop.every((s) => gaFitness(fitness, s) === 0)) continue;
      const randoms = pop.map(() => Math.floor(g() * 1000) / 1000);
      const sites = Array.from({ length: size / 2 }, () => 1 + Math.floor(g() * (bits - 1)));
      const r = solveGenetic({ population: pop, fitness, randoms, sites });
      // Brute force: walk the wheel slice by slice.
      const fs = pop.map((s) => gaFitness(fitness, s));
      const total = fs.reduce((a, b) => a + b, 0);
      randoms.forEach((x, k) => {
        let acc = 0;
        let want = -1;
        for (let i = 0; i < fs.length; i++) {
          if (fs[i]! > 0 && x * total < acc + fs[i]! - 1e-9) {
            want = i;
            break;
          }
          acc += fs[i]!;
        }
        if (want < 0) want = fs.length - 1;
        expect(r.picks[k]!.index).toBe(want);
      });
      // Crossover only swaps tails: each column has the same number of 1s in the pool and the children.
      for (let col = 0; col < bits; col++) {
        const ones = (xs: string[]) => xs.filter((s) => s[col] === '1').length;
        expect(ones(r.next.map((x) => x.bits))).toBe(ones(r.picks.map((p) => p.bits)));
      }
      expect(r.rows.reduce((a, x) => a + x.p, 0)).toBeCloseTo(1, 12);
      expect(r.rows.reduce((a, x) => a + x.expected, 0)).toBeCloseTo(size, 9);
    }
  });

  it('formats numbers', () => {
    expect(showGenetic(292.5)).toBe('292.5');
    expect(showGenetic(0.054701)).toBe('0.0547');
    expect(showGenetic(-1.23456)).toBe('−1.235');
  });

  it('explains every mistake', () => {
    const e = (f: Partial<GeneticFields>) => parseGenetic({ ...BASE, ...f }).error;
    expect(e({ population: ' ' })).toBe('Type the population as binary strings, such as 01101 11000 01000 10011.');
    expect(e({ population: '0110 1102' })).toBe('"1102" is not a binary string of 0s and 1s.');
    expect(e({ population: '1 0' })).toBe('Each string needs 2 to 8 bits.');
    expect(e({ population: '011 0110' })).toBe('Every string must have the same number of bits.');
    expect(e({ population: '011 010 001' })).toBe('Use an even number of strings, 2 to 8, so they pair up for crossover.');
    expect(e({ fitness: 'cube' as never })).toBe('Choose a fitness function.');
    expect(e({ randoms: '0.1 0.2' })).toBe('Give 4 random numbers, one for each spin of the roulette wheel.');
    expect(e({ randoms: '0.1 0.2 1 0.3' })).toBe('Each random number must be at least 0 and less than 1, such as 0.37.');
    expect(e({ sites: '4' })).toBe('Give 2 crossover sites, one for each pair.');
    expect(e({ population: '01 10', randoms: '0.1 0.2', sites: '' })).toBe('Give 1 crossover site, one for each pair.');
    expect(e({ sites: '5 2' })).toBe('A crossover site is a whole number from 1 to 4: the number of bits kept from the first parent.');
    expect(e({ population: '000 000', fitness: 'ones', randoms: '0.1 0.2', sites: '1' })).toBe('Every string has fitness 0, so the roulette wheel has no slices. Change the strings or the fitness.');
    expect(e({})).toBeUndefined();
  });
});
