import { describe, expect, it } from 'vitest';
import { parseDatacube, solveDatacube, type CubeMode } from '../src/datacube';

const run = (table: string, mode: CubeMode) => {
  const p = parseDatacube({ table, mode });
  if (!p.values) throw new Error(p.error);
  return solveDatacube(p.values);
};
const TWO = 'region year sales\nNorth 2025 10\nNorth 2026 20\nSouth 2025 5\nSouth 2026 15';

describe('ROLLUP and CUBE', () => {
  it('two columns with every combination: 7 and 9 rows', () => {
    const roll = run(TWO, 'rollup');
    expect(roll.groupings.filter((g) => g.used).map((g) => g.name)).toEqual(['(region, year)', '(region)', '()']);
    expect(roll.size).toBe(7);
    const cube = run(TWO, 'cube');
    expect(cube.size).toBe(9);
    expect(cube.groupings.map((g) => [g.name, g.rows.map((r) => r.total)])).toEqual([
      ['(region, year)', [10, 20, 5, 15]],
      ['(region)', [30, 20]],
      ['(year)', [15, 35]],
      ['()', [50]],
    ]);
    expect(cube.sql).toBe('SELECT region, year, SUM(sales)\nFROM facts\nGROUP BY CUBE(region, year);');
    expect(cube.answer).toBe('GROUP BY CUBE(region, year) returns 9 rows from 4 groupings, ending with the grand total 50.');
  });

  it('missing combinations give fewer rows than the bound', () => {
    const r = run('a b c n\nx p u 1\ny q v 2', 'cube');
    expect(r.groupings).toHaveLength(8);
    expect(r.size).toBe(15);
    expect(r.lines[2]).toContain('(2 + 1) × (2 + 1) × (2 + 1) = 27. Some combinations never occur');
    expect(run('a b c n\nx p u 1\ny q v 2', 'rollup').lines[2]).toContain('1 + 2 + 2×2 + 2×2×2 = 15.');
  });

  it('each subtotal equals a direct sum over matching rows, on random tables', () => {
    let seed = 9;
    const rnd = (n: number) => Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * n);
    for (let t = 0; t < 300; t++) {
      const n = 2 + rnd(2);
      const rows = Array.from({ length: 1 + rnd(12) }, () => ({ keys: Array.from({ length: n }, () => 'pqr'[rnd(3)]!), value: rnd(200) - 50 }));
      const dims = ['a', 'b', 'c'].slice(0, n);
      const cube = solveDatacube({ dims, measure: 'n', rows, mode: 'cube' });
      const roll = solveDatacube({ dims, measure: 'n', rows, mode: 'rollup' });
      expect(cube.groupings.filter((g) => g.used)).toHaveLength(2 ** n);
      expect(roll.groupings.filter((g) => g.used)).toHaveLength(n + 1);
      // Every possible output row, with null for a rolled-up column, checked against the table itself.
      const values = [null, 'p', 'q', 'r'];
      let found = 0;
      const all = Array.from({ length: 4 ** n }, (_, k) => dims.map((_d, i) => values[Math.floor(k / 4 ** i) % 4]!));
      for (const keys of all) {
        const match = rows.filter((r) => keys.every((k, i) => k === null || r.keys[i] === k));
        const row = cube.groupings.flatMap((g) => g.rows).filter((r) => JSON.stringify(r.keys) === JSON.stringify(keys));
        expect(row).toHaveLength(match.length ? 1 : 0);
        if (match.length) expect(row[0]).toMatchObject({ count: match.length, total: match.reduce((s, r) => s + r.value, 0) });
        found += row.length;
      }
      expect(cube.size).toBe(found);
      expect(roll.size).toBeLessThanOrEqual(cube.size);
    }
  });

  it('explains mistakes', () => {
    const e = (table: string) => parseDatacube({ table, mode: 'cube' }).error;
    expect(e('region sales\nN 1')).toBe('Start with a line of 2 or 3 column names and then the amount, such as region year sales.');
    expect(e('a a n\nx y 1')).toBe('Column names must differ, start with a letter and have at most 10 letters or digits.');
    expect(e('a b n')).toBe('Type 1 to 12 rows under the column names.');
    expect(e('a b n\nx 1')).toBe('Row 1 needs 3 entries, one for each column.');
    expect(e('a b n\nx y z')).toBe('Row 1 must end in a number up to 100000 with at most 2 decimals.');
    expect(e('a b n\nxxxxxxxxx y 1')).toBe('Keep the entries of row 1 to 8 letters.');
    expect(e('a b n\nALL y 1')).toBe('Row 1 uses ALL, which would look like a subtotal. Use another word.');
  });
});
