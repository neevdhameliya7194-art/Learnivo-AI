import { describe, expect, it } from 'vitest';
import { mergePasses, parseJoinCost, solveJoinCost, type JcInput } from '../src/joincost';

const solve = (nr: number, br: number, ns: number, bs: number, m: number, h: number) => solveJoinCost({ nr, br, ns, bs, m, h });
const cost = (r: ReturnType<typeof solve>, id: string) => r.rows.find((x) => x.id === id)!.cost;

/** Simulate external sort-merge: count the runs pass by pass. */
function simulatedSortCost(b: number, m: number): number {
  let runs = Math.ceil(b / m);
  let transfers = b; // read once to create runs (writing runs is counted with the passes)
  let passes = 0;
  while (runs > 1) {
    runs = Math.ceil(runs / (m - 1));
    passes++;
  }
  transfers += 2 * b * passes;
  return transfers;
}

describe('join costs', () => {
  it('textbook relations with 3 buffers', () => {
    const r = solve(5000, 100, 10000, 400, 3, 3);
    expect(cost(r, 'nlj')).toBe(2000100);
    expect(cost(r, 'bnlj')).toBe(40100);
    expect(cost(r, 'inlj')).toBe(20100);
    expect(cost(r, 'smj')).toBe(8600);
    expect(cost(r, 'hj')).toBe(8500);
    expect(r.recursive).toBe(true);
    expect(r.answer).toBe('Cheapest: hash join, 8,500 block transfers');
    expect(r.swapped).toEqual({ nlj: 1000400, bnlj: 40400 });
  });
  it('more memory: hash join without recursion, block nested-loop in chunks', () => {
    const r = solve(5000, 100, 10000, 400, 25, 3);
    expect(cost(r, 'bnlj')).toBe(2100);
    expect(cost(r, 'smj')).toBe(2000);
    expect(cost(r, 'hj')).toBe(1500);
    expect(r.partitions).toBe(16);
    expect(r.recursive).toBe(false);
    expect(r.lines[2]).toBe('Block nested-loop join: ⌈b_r/(M − 2)⌉ × b_s + b_r = ⌈100/23⌉ × 400 + 100 = 5 × 400 + 100 = 2,100 block transfers');
  });
  it('a relation that fits in memory is read once', () => {
    const r = solve(5000, 100, 10000, 400, 120, 3);
    expect(cost(r, 'bnlj')).toBe(500);
    expect(r.answer).toBe('Cheapest: block nested-loop join, 500 block transfers');
    const big = solve(5000, 100, 10000, 400, 402, 3);
    expect(cost(big, 'hj')).toBe(500);
    expect(cost(big, 'smj')).toBe(1000);
  });
  it('sort passes match a run-by-run simulation', () => {
    for (const b of [1, 2, 7, 50, 99, 100, 101, 400, 1000, 12345, 1e6]) {
      for (const m of [3, 4, 5, 10, 25, 101, 1000]) {
        const passes = mergePasses(b, m);
        expect(b * (2 * passes + 1)).toBe(simulatedSortCost(b, m));
      }
    }
  });
  it('costs behave sensibly on random inputs', () => {
    let seed = 11;
    const rnd = (lo: number, hi: number) => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return lo + (seed % (hi - lo + 1));
    };
    for (let i = 0; i < 300; i++) {
      const br = rnd(1, 2000);
      const bs = rnd(1, 2000);
      const inp: JcInput = { br, bs, nr: br * rnd(1, 40), ns: bs * rnd(1, 40), m: rnd(3, 300), h: rnd(1, 5) };
      const r = solveJoinCost(inp);
      const more = solveJoinCost({ ...inp, m: inp.m + rnd(1, 200) });
      // Every algorithm reads both relations at least once (indexed nested-loop reads r and probes s).
      for (const row of r.rows) if (row.id !== 'inlj') expect(row.cost).toBeGreaterThanOrEqual(br + bs);
      // More memory never makes block nested-loop, sort-merge or hash join dearer.
      for (const id of ['bnlj', 'smj', 'hj']) expect(cost(more, id)).toBeLessThanOrEqual(cost(r, id));
      // Block nested-loop is never worse than tuple nested-loop.
      expect(cost(r, 'bnlj')).toBeLessThanOrEqual(cost(r, 'nlj'));
      expect(r.rows.find((x) => x.id === r.best)!.cost).toBe(Math.min(...r.rows.map((x) => x.cost)));
    }
  });
});

describe('parseJoinCost errors', () => {
  const err = (...a: [string, string, string, string, string, string]) => parseJoinCost(...a).error;
  it('names every mistake', () => {
    expect(err('', '1', '1', '1', '3', '1')).toBe('Type the tuples of r.');
    expect(err('5000', 'x', '1', '1', '3', '1')).toBe('"x" is not a whole number (the blocks of r).');
    expect(err('5000', '2.5', '1', '1', '3', '1')).toBe('"2.5" is not a whole number (the blocks of r).');
    expect(err('5000', '0', '1', '1', '3', '1')).toBe('The blocks of r must be at least 1.');
    expect(err('5000', '100', '10', '1', '2', '1')).toBe('A join needs at least 3 buffer blocks: one for r, one for s and one for the output.');
    expect(err('5000', '100', '10', '1', '3', '0')).toBe('The index height must be at least 1.');
    expect(err('5000', '100', '10', '1', '3', '11')).toBe('Use at most 10 for the index height.');
    expect(err('2000000000', '100', '10', '1', '3', '1')).toBe('Use at most 1,000,000,000 for the tuples of r.');
    expect(err('50', '100', '10', '1', '3', '1')).toBe('r has more blocks than tuples; every block holds at least one tuple.');
    expect(err('50', '10', '10', '11', '3', '1')).toBe('s has more blocks than tuples; every block holds at least one tuple.');
    expect(err('5,000', '100', '10,000', '400', '25', '3')).toBeUndefined();
  });
});
