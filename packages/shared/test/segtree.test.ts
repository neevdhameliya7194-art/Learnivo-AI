import { describe, expect, it } from 'vitest';
import { parseSeg, solveSeg, type SegOp } from '../src/segtree';

const run = (...a: Parameters<typeof parseSeg>) => {
  const p = parseSeg(...a);
  if (!p.values) throw new Error(p.error);
  return solveSeg(p.values);
};

describe('Segment trees', () => {
  it('a range sum from a few whole nodes', () => {
    const r = run('5 8 6 3 2 7 2 6', 'sum', '2', '6', '');
    expect(r.answer).toBe(20);
    expect(r.nodes[0]).toEqual({ id: 1, lo: 0, hi: 7, value: 39, depth: 0 });
    expect(r.visits.filter((v) => v.kind === 'used').map((v) => `[${v.lo}, ${v.hi}]`)).toEqual(['[2, 3]', '[4, 5]', '[6, 6]']);
    expect(r.summary).toBe('Sum of positions 2 to 6 = 20, combined from 3 nodes ([2, 3], [4, 5], [6, 6]); 9 nodes visited.');
  });

  it('matches a direct scan for every range and operation, on uneven lengths too', () => {
    const arr = [4, -2, 7, 1, 9, -5, 3, 0, 6, 2, -8];
    const ops: Record<SegOp, (xs: number[]) => number> = { sum: (xs) => xs.reduce((a, b) => a + b, 0), min: (xs) => Math.min(...xs), max: (xs) => Math.max(...xs) };
    for (const op of ['sum', 'min', 'max'] as const)
      for (let l = 0; l < arr.length; l++)
        for (let r = l; r < arr.length; r++) {
          const res = run(arr.join(' '), op, String(l), String(r), '');
          expect(res.answer).toBe(ops[op](arr.slice(l, r + 1)));
          // A query never uses more than about 2 log n whole nodes.
          expect(res.visits.filter((v) => v.kind === 'used').length).toBeLessThanOrEqual(2 * Math.ceil(Math.log2(arr.length)));
        }
  });

  it('an update changes one leaf and every node above it', () => {
    const r = run('5 8 6 3 2 7 2 6', 'sum', '0', '7', '3 = 10');
    expect(r.updated.map((n) => `${n.id}:${n.value}`)).toEqual(['11:10', '5:16', '2:29', '1:46']);
    expect(r.after[0]!.value).toBe(46);
  });

  it('clear mistakes', () => {
    expect(parseSeg('5', 'sum', '0', '0', '').error).toBe('Type at least two numbers for the array.');
    expect(parseSeg('1 2 x', 'sum', '0', '1', '').error).toBe('"x" is not a whole number from −1000000 to 1000000.');
    expect(parseSeg('1 2 3', 'sum', '2', '1', '').error).toBe('The range starts at 2 but ends at 1. Put the smaller position first.');
    expect(parseSeg('1 2 3', 'sum', '0', '3', '').error).toBe('Position 3 is past the end: the array has positions 0 to 2.');
    expect(parseSeg('1 2 3', 'sum', '0', '1', 'three').error).toBe('Write the update as position = new value, such as 3 = 10.');
  });
});
