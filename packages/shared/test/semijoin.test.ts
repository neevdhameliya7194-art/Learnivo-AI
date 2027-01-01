import { describe, expect, it } from 'vitest';
import { parseSemijoin, solveSemijoin } from '../src/semijoin';

const run = (r: string, s: string, wR = '100', wS = '50', wA = '4') => {
  const p = parseSemijoin(r, s, wR, wS, wA);
  if (!p.values) throw new Error(p.error);
  return solveSemijoin(p.values);
};

describe('Semijoin in distributed query processing', () => {
  it('works the textbook-style example where the semijoin wins', () => {
    const x = run('1 2 3 4 5 6 7 8 9 10', '2, 4, 4, 6, 11, 13');
    expect(x.projection).toEqual(['2', '4', '6', '11', '13']);
    expect(x.reducedCount).toBe(3);
    expect(x.joinCount).toBe(4);
    expect(x.joinWidth).toBe(146);
    expect(x.costs.map((c) => c.total)).toEqual([320, 1000, 884]);
    expect(x.best).toBe('semijoin');
    expect(x.answer).toBe(
      'The semijoin sends 320 bytes (20 for π_A(S) + 300 for the 3 of 10 R tuples that match), against 1000 to ship R and 884 to ship S and the 4-tuple result. Cheapest: semijoin R ⋉ S first, saving 564 bytes on the next best.',
    );
  });

  it('shows when shipping R whole is cheaper because every tuple matches', () => {
    const x = run('1 2 3', '1 2 3 1 2 3', '20', '200', '10');
    expect(x.costs.map((c) => c.total)).toEqual([90, 60, 1200 + 6 * 210]);
    expect(x.best).toBe('shipR');
    expect(x.answer).toContain('Cheapest: ship R to site 2, saving 30 bytes on the next best.');
  });

  it('reports ties and gives them to the semijoin first', () => {
    // Semijoin: 1·10 + 1·10 = 20; ship R: 2·10 = 20.
    const x = run('7 8', '7', '10', '1000', '10');
    expect(x.costs[0]!.total).toBe(20);
    expect(x.costs[1]!.total).toBe(20);
    expect(x.best).toBe('semijoin');
    expect(x.answer).toContain('Semijoin R ⋉ S first is cheapest, tied with ship R to site 2.');
  });

  it('agrees with a brute-force join on random relations', () => {
    let seed = 11;
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    for (let k = 0; k < 200; k++) {
      const r = Array.from({ length: 1 + Math.floor(rnd() * 15) }, () => String(Math.floor(rnd() * 8)));
      const s = Array.from({ length: 1 + Math.floor(rnd() * 15) }, () => String(Math.floor(rnd() * 8)));
      const x = solveSemijoin({ r, s, wR: 30, wS: 20, wA: 5 });
      let join = 0;
      for (const a of r) for (const b of s) if (a === b) join++;
      const reduced = r.filter((a) => s.includes(a)).length;
      expect(x.joinCount).toBe(join);
      expect(x.reducedCount).toBe(reduced);
      expect(x.projection).toEqual([...new Set(s)]);
      expect(x.costs[0]!.total).toBe(new Set(s).size * 5 + reduced * 30);
      expect(x.costs[2]!.total).toBe(s.length * 20 + join * 45);
      expect(Math.min(...x.costs.map((c) => c.total))).toBe(x.costs.find((c) => c.strategy === x.best)!.total);
    }
  });

  it('handles no matches at all', () => {
    const x = run('a b c', 'x y', '100', '100', '10');
    expect(x.reducedCount).toBe(0);
    expect(x.joinCount).toBe(0);
    expect(x.kept).toEqual([false, false, false]);
    expect(x.costs[0]!.total).toBe(20);
    expect(x.best).toBe('semijoin');
  });

  it('rejects every kind of bad input with a friendly message', () => {
    expect(parseSemijoin('', '1', '1', '1', '1').error).toBe('List at least one join value for R.');
    expect(parseSemijoin('1', ' , ', '1', '1', '1').error).toBe('List at least one join value for S.');
    expect(parseSemijoin(Array(41).fill('1').join(' '), '1', '1', '1', '1').error).toBe('Use at most 40 values in each relation.');
    expect(parseSemijoin('1 2-3', '1', '1', '1', '1').error).toBe('Each join value must be letters or digits, such as 7 or C3.');
    expect(parseSemijoin('1', '1', '0', '1', '1').error).toBe('Tuple and attribute sizes must be whole numbers of bytes from 1 to 10000.');
    expect(parseSemijoin('1', '1', '10', '2.5', '1').error).toBe('Tuple and attribute sizes must be whole numbers of bytes from 1 to 10000.');
    expect(parseSemijoin('1', '1', '10', '10', '10001').error).toBe('Tuple and attribute sizes must be whole numbers of bytes from 1 to 10000.');
    expect(parseSemijoin('1', '1', '10', '5', '6').error).toBe('The join attribute cannot be wider than a tuple of R or S.');
    expect(parseSemijoin('C3 7', 'c3', '10', '5', '5').values).toEqual({ r: ['C3', '7'], s: ['c3'], wR: 10, wS: 5, wA: 5 });
  });
});
