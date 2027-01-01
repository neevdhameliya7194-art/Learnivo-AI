import { describe, expect, it } from 'vitest';
import { codeBits, parseColumn, signedBits, solveColumn } from '../src/colstore';

const run = (t: string, sorted = false) => {
  const p = parseColumn(t, sorted);
  if (!p.values) throw new Error(p.error);
  return solveColumn(p.values);
};
const sizes = (r: ReturnType<typeof run>) => Object.fromEntries(r.methods.map((m) => [m.id, m.bits]));

describe('Column store compression', () => {
  it('text: dictionary and run-length, typed and sorted order', () => {
    const t = 'Pune, Delhi, Pune, Delhi, Pune, Delhi, Pune, Delhi';
    // Width 5 × 8 = 40. Dictionary 2 × 40 + 8 × 1; runs 8 × 56, sorted 2 × 56.
    expect(sizes(run(t))).toEqual({ plain: 320, dict: 88, rle: 448 });
    expect(sizes(run(t, true))).toEqual({ plain: 320, dict: 88, rle: 112 });
    expect(run(t).other).toEqual({ plain: 320, dict: 88, rle: 112 });
    expect(run(t).answer).toBe('Dictionary is the smallest: 88 bits instead of 320, 3.64 times smaller.');
  });

  it('numbers: frame of reference and delta', () => {
    const r = run('1000, 1003, 1001, 1007');
    // Offsets 0..7: 3 bits. Differences +3, −2, +6: 4 signed bits.
    expect(sizes(r)).toEqual({ plain: 128, dict: 136, rle: 192, for: 44, delta: 44 });
    expect(r.methods[3]!.stored).toBe('Minimum: 1000\nOffsets: 0 3 1 7');
    expect(r.methods[4]!.stored).toBe('First: 1000\nDifferences: +3 −2 +6');
    expect(run('5, 900000000').answer).toBe('Delta is the smallest: 63 bits instead of 64, 1.02 times smaller.');
  });

  it('bit widths against a direct check', () => {
    for (let c = 1; c <= 300; c++) expect(codeBits(c)).toBe(Math.max(1, (c - 1).toString(2).length));
    expect([[0], [-1], [1], [-2, 1], [3], [127], [-128], [128]].map(signedBits)).toEqual([1, 1, 2, 2, 3, 8, 8, 9]);
  });

  it('every stored form gives the column back, on random columns', () => {
    let seed = 9;
    const rnd = (k: number) => Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * k);
    for (let t = 0; t < 400; t++) {
      const n = 2 + rnd(30);
      const base = rnd(5000) - 2500;
      const vals = Array.from({ length: n }, () => base + rnd(1 + rnd(40)));
      const r = run(vals.join(','), rnd(2) === 1);
      const by = Object.fromEntries(r.methods.map((m) => [m.id, m]));
      const num = (s: string) => Number(s.replace('−', '-'));
      const col = r.column.map(Number);
      const [dict, codes] = by.dict!.stored.split('\n');
      const table = dict!.replace('Dictionary: ', '').split(', ').map((x) => num(x.split(' = ')[1]!));
      expect(codes!.replace('Codes: ', '').split(' ').map((k) => table[Number(k)])).toEqual(col);
      expect([...by.rle!.stored.matchAll(/\(([−\d]+), (\d+)\)/g)].flatMap((m) => Array<number>(Number(m[2])).fill(num(m[1]!)))).toEqual(col);
      const [min, offs] = by.for!.stored.split('\n');
      expect(offs!.replace('Offsets: ', '').split(' ').map((o) => Number(o) + num(min!.split(': ')[1]!))).toEqual(col);
      const [first, diffs] = by.delta!.stored.split('\n');
      const back = [num(first!.split(': ')[1]!)];
      for (const d of diffs!.replace('Differences: ', '').split(' ')) back.push(back.at(-1)! + num(d));
      expect(back).toEqual(col);
      expect(r.best.bits).toBe(Math.min(...r.methods.map((m) => m.bits)));
      if (r.input.sorted) expect(r.runs.length).toBe(r.distinct.length);
    }
  });

  it('clear mistakes', () => {
    expect(parseColumn('7', false).error).toBe('Type at least 2 values with commas between them.');
    expect(parseColumn(Array(61).fill('1').join(','), false).error).toBe('Use at most 60 values.');
    expect(parseColumn('1, 3000000000', false).error).toBe('3000000000 does not fit into 32 bits.');
    expect(parseColumn('a, abcdefghijklmnop', false).error).toBe('"abcdefghijklmnop" is not usable: text values have 1 to 12 plain letters, digits or signs.');
    expect(run('a, a').answer).toBe('Dictionary is the smallest: 10 bits instead of 16, 1.6 times smaller.');
    expect(run('a, b').answer).toBe('Nothing is smaller than the plain column here: 16 bits.');
  });
});
