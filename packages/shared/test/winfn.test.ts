import { describe, expect, it } from 'vitest';
import { parseWinFn, solveWinFn, type WinFnInput } from '../src/winfn';

const form = { rows: 'Asha CSE 91\nBilal CSE 84\nChitra CSE 91\nDev CSE 77\nEsha ECE 88\nFarhan ECE 88\nGita ECE 95', top: '2', partition: true, desc: true, frame: 'range' as 'range' | 'rows' };
const run = (f: Partial<typeof form> = {}) => {
  const p = parseWinFn({ ...form, ...f });
  if (!p.values) throw new Error(p.error);
  return solveWinFn(p.values);
};

describe('SQL window functions', () => {
  it('ranks ties the standard way: 1 1 3 4, 1 1 2 3 and 1 2 3 4', () => {
    const cse = run().rows.filter((r) => r.group === 'CSE');
    expect(cse.map((r) => r.name)).toEqual(['Asha', 'Chitra', 'Bilal', 'Dev']);
    expect(cse.map((r) => r.rank)).toEqual([1, 1, 3, 4]);
    expect(cse.map((r) => r.dense)).toEqual([1, 1, 2, 3]);
    expect(cse.map((r) => r.rowNumber)).toEqual([1, 2, 3, 4]);
    expect(cse.map((r) => r.lag)).toEqual([null, 91, 91, 84]);
    expect(cse.map((r) => r.lead)).toEqual([91, 84, 77, null]);
  });

  it('the default RANGE frame includes ties; ROWS does not', () => {
    expect(run().rows.map((r) => r.running)).toEqual([182, 182, 266, 343, 95, 271, 271]);
    expect(run({ frame: 'rows' }).rows.map((r) => r.running)).toEqual([91, 182, 266, 343, 95, 183, 271]);
  });

  it('top N per department', () => {
    const r = run();
    expect(r.kept).toEqual({ rowNumber: ['Asha', 'Chitra', 'Gita', 'Esha'], rank: ['Asha', 'Chitra', 'Gita', 'Esha', 'Farhan'], dense: ['Asha', 'Chitra', 'Bilal', 'Gita', 'Esha', 'Farhan'] });
    expect(r.answer).toBe('For the top 2 of each department, ROW_NUMBER keeps 4 rows, RANK keeps 5 and DENSE_RANK keeps 6.');
    expect(run({ partition: false, top: '1' }).answer).toBe('For the top 1, ROW_NUMBER keeps 1 row, RANK keeps 1 and DENSE_RANK keeps 1.');
    expect(r.rows[1]!.note).toBe('Chitra: 0 rows come before with a higher value, so RANK = 1. 0 different values come before, so DENSE_RANK = 1. Chitra ties with Asha, so ROW_NUMBER = 2 is an arbitrary choice. The running total adds 2 rows: 182.');
    expect(r.sql).toContain('WINDOW w AS (PARTITION BY dept ORDER BY marks DESC);');
  });

  it('agrees with the correlated-subquery definitions on random tables', () => {
    let seed = 21;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 300; t++) {
      const input: WinFnInput = {
        rows: Array.from({ length: 2 + Math.floor(rnd() * 11) }, (_, i) => ({ name: `n${i}`, group: 'ABC'[Math.floor(rnd() * 3)]!, value: Math.floor(rnd() * 6) - 1 })),
        partition: rnd() < 0.5,
        desc: rnd() < 0.5,
        frame: 'range',
        top: 2,
      };
      const r = solveWinFn(input);
      expect(r.rows).toHaveLength(input.rows.length);
      const rows = solveWinFn({ ...input, frame: 'rows' }).rows;
      for (const x of r.rows) {
        const mine = input.rows.filter((q) => !input.partition || q.group === x.group);
        const before = mine.filter((q) => (input.desc ? q.value > x.value : q.value < x.value));
        expect(x.rank).toBe(1 + before.length);
        expect(x.dense).toBe(1 + new Set(before.map((q) => q.value)).size);
        expect(x.running).toBe([...before, ...mine.filter((q) => q.value === x.value)].reduce((a, q) => a + q.value, 0));
        expect(x.total).toBe(mine.reduce((a, q) => a + q.value, 0));
        expect(x.dense).toBeLessThanOrEqual(x.rank);
        expect(x.rank).toBeLessThanOrEqual(x.rowNumber);
        const peers = r.rows.slice(x.from, x.to + 1);
        expect(new Set(peers.map((q) => q.rowNumber)).size).toBe(mine.length);
        const w = rows[x.at]!;
        expect(w.running).toBe(rows.slice(w.from, w.at + 1).reduce((a, q) => a + q.value, 0));
        expect(x.lag).toBe(x.at > x.from ? r.rows[x.at - 1]!.value : null);
        expect(x.lead).toBe(x.at < x.to ? r.rows[x.at + 1]!.value : null);
      }
    }
  });

  it('explains every mistake', () => {
    const err = (f: Partial<typeof form>) => parseWinFn({ ...form, ...f }).error;
    expect(err({ rows: 'Asha CSE 91' })).toBe('Type 2 to 12 rows, one on each line, such as Asha CSE 91.');
    expect(err({ rows: 'Asha CSE 91\nDev 77' })).toBe('"Dev 77" needs a name, a department and a number.');
    expect(err({ rows: 'Asha CSE 91\nDev CSE x' })).toBe('"x" is not a number up to 100000 with at most 2 decimals.');
    expect(err({ rows: 'Asha CSE 91\nAsha CSE 2' })).toBe('The name Asha is used twice. Give each row its own name.');
    expect(err({ rows: 'Asha CSE 91\nAbcdefghijkl CSE 2' })).toBe('Keep names to 10 letters and departments to 8.');
    expect(err({ top: '0' })).toBe('N must be a whole number from 1 to 12.');
  });
});
