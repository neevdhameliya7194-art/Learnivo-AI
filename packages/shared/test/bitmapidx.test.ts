import { describe, expect, it } from 'vitest';
import { parseBitmapIndex, solveBitmapIndex } from '../src/bitmapidx';

const BRANCH = 'branch: CSE ECE CSE ME ECE CSE ME CSE';
const YEAR = 'year: 1 2 2 3 1 2 1 3';

const run = (q: string, a = BRANCH, b = YEAR) => {
  const p = parseBitmapIndex(a, b, q);
  if (!p.values) throw new Error(p.error);
  return solveBitmapIndex(p.values);
};

describe('Bitmap index', () => {
  it('builds one bitmap per value and answers an AND query', () => {
    const r = run('branch = CSE AND year = 2');
    expect(r.index[0].values).toEqual(['CSE', 'ECE', 'ME']);
    expect(r.index[0].bitmaps).toEqual(['10100101', '01001000', '00010010']);
    expect(r.index[1].values).toEqual(['1', '2', '3']);
    expect(r.index[1].bitmaps).toEqual(['10001010', '01100100', '00010001']);
    expect(r.result).toBe('00100100');
    expect(r.matches).toEqual([3, 6]);
    expect(r.answer).toBe('The query branch = CSE AND year = 2 matches 2 of 8 rows (rows 3 and 6). Its result bitmap is 00100100.');
    expect(r.steps.map((s) => s.label)).toEqual(['branch = CSE', 'year = 2', 'branch = CSE AND year = 2']);
    expect(r.steps[2]!.note).toBe('10100101 AND 01100100 = 00100100, bit by bit: 2 rows.');
    expect(r.indexBits).toBe(48);
    expect(r.ridBits).toBe(512);
  });

  it('OR, NOT and brackets', () => {
    expect(run('branch = ME OR year = 1').matches).toEqual([1, 4, 5, 7]);
    const n = run('NOT branch = CSE AND year = 2');
    expect(n.result).toBe('01000000');
    expect(n.answer).toContain('(row 2)');
    const b = run('not (branch = cse or branch = ece)');
    expect(b.queryText).toBe('NOT (branch = CSE OR branch = ECE)');
    expect(b.result).toBe(b.index[0].bitmaps[2]);
    expect(b.steps.at(-1)!.note).toBe('NOT flips every bit of 11101101: 2 rows.');
    // AND binds tighter than OR; brackets are written back only where needed.
    expect(run('branch = ME OR branch = CSE AND year = 3').queryText).toBe('branch = ME OR branch = CSE AND year = 3');
    expect(run('(branch = ME OR branch = CSE) AND year = 3').queryText).toBe('(branch = ME OR branch = CSE) AND year = 3');
    expect(run('(branch = ME OR branch = CSE) AND year = 3').matches).toEqual([4, 8]);
  });

  it('a value no row has is all zeros, and an empty result says none', () => {
    const r = run('branch = CIVIL');
    expect(r.result).toBe('00000000');
    expect(r.steps[0]!.note).toBe('No row has branch = CIVIL, so its bitmap is all zeros.');
    expect(r.answer).toBe('The query branch = CIVIL matches 0 of 8 rows (none). Its result bitmap is 00000000.');
  });

  it('matches a row-by-row scan on random tables and queries', () => {
    let seed = 11;
    const rnd = (n: number) => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed % n;
    };
    for (let t = 0; t < 200; t++) {
      const rows = 1 + rnd(20);
      const a = Array.from({ length: rows }, () => 'pqrs'[rnd(4)]!);
      const b = Array.from({ length: rows }, () => String(rnd(3)));
      const [v1, v2, v3] = ['pqrs'[rnd(4)]!, String(rnd(3)), 'pqrs'[rnd(4)]!];
      const shape = rnd(4);
      const q = [`x = ${v1} AND y = ${v2}`, `x = ${v1} OR NOT y = ${v2}`, `NOT (x = ${v1} OR x = ${v3}) AND y = ${v2}`, `x = ${v1} OR x = ${v3} AND y = ${v2}`][shape]!;
      const scan = (i: number) => {
        const x = a[i]!;
        const y = b[i]!;
        if (shape === 0) return x === v1 && y === v2;
        if (shape === 1) return x === v1 || y !== v2;
        if (shape === 2) return !(x === v1 || x === v3) && y === v2;
        return x === v1 || (x === v3 && y === v2);
      };
      const r = run(q, `x: ${a.join(' ')}`, `y: ${b.join(' ')}`);
      expect(r.matches).toEqual(a.flatMap((_, i) => (scan(i) ? [i + 1] : [])));
      expect(r.indexBits).toBe(rows * (new Set(a).size + new Set(b).size));
    }
  });

  it('rejects bad tables with friendly messages', () => {
    expect(parseBitmapIndex('CSE ECE', YEAR, 'x').error).toBe('Write the first column as a name, a colon and its values, such as branch: CSE ECE CSE.');
    expect(parseBitmapIndex('2nd: a b', YEAR, 'x').error).toBe('The first column name must be one word that starts with a letter, such as branch.');
    expect(parseBitmapIndex(BRANCH, 'year:', 'x').error).toBe('The second column has no values. Type one value per row after the colon.');
    expect(parseBitmapIndex(BRANCH, 'year: 1 2 2 3 1 2 1 #', 'x').error).toBe('"#" is not a value. Use letters, digits and _ . + -, up to 12 characters.');
    expect(parseBitmapIndex(BRANCH, 'Branch: 1 2 2 3 1 2 1 3', 'x').error).toBe('The two columns need different names.');
    expect(parseBitmapIndex(BRANCH, 'year: 1 2', 'x').error).toBe('The two columns need the same number of rows (8 and 2).');
    const many = Array.from({ length: 33 }, () => 'a').join(' ');
    expect(parseBitmapIndex(`x: ${many}`, `y: ${many}`, 'x = a').error).toBe('Use at most 32 rows.');
    expect(parseBitmapIndex('x: a b c d e f g h i', 'y: 1 1 1 1 1 1 1 1 1', 'x = a').error).toBe('A column can have at most 8 different values here (x has 9).');
  });

  it('rejects bad queries with friendly messages', () => {
    const help = ' Write terms like branch = CSE joined by AND, OR, NOT and brackets.';
    expect(parseBitmapIndex(BRANCH, YEAR, ' ').error).toBe('Type a query such as branch = CSE AND year = 1.');
    expect(parseBitmapIndex(BRANCH, YEAR, 'x'.repeat(201)).error).toBe('Keep the query under 200 characters.');
    expect(parseBitmapIndex(BRANCH, YEAR, 'branch = CSE & year = 2').error).toBe(`The query has a character that cannot be read.${help}`);
    expect(parseBitmapIndex(BRANCH, YEAR, 'branch = CSE AND').error).toBe(`The query ends too soon.${help}`);
    expect(parseBitmapIndex(BRANCH, YEAR, '(branch = CSE').error).toBe(`A bracket is not closed.${help}`);
    expect(parseBitmapIndex(BRANCH, YEAR, 'AND branch = CSE').error).toBe(`"AND" is in the wrong place.${help}`);
    expect(parseBitmapIndex(BRANCH, YEAR, 'dept = CSE').error).toBe(`"dept" is not a column. Use branch or year.${help}`);
    expect(parseBitmapIndex(BRANCH, YEAR, 'branch CSE').error).toBe(`After branch comes = and a value.${help}`);
    expect(parseBitmapIndex(BRANCH, YEAR, 'branch = OR').error).toBe(`After branch = comes a value.${help}`);
    expect(parseBitmapIndex(BRANCH, YEAR, 'branch = CSE year = 2').error).toBe(`"year" is in the wrong place.${help}`);
  });
});
