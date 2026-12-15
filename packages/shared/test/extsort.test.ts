import { describe, expect, it } from 'vitest';
import { extSortPassFormula, parseExtSort, showExtKey, solveExtSort } from '../src/extsort';

const run = (...a: Parameters<typeof parseExtSort>) => {
  const p = parseExtSort(...a);
  if (!p.values) throw new Error(p.error);
  return solveExtSort(p.values);
};

describe('External merge sort', () => {
  it('sorts the textbook 108-page file with 5 buffers in 4 passes and 864 I/Os', () => {
    const r = run('file', '5', '108', '', '');
    expect(r.passes.map((p) => p.runs)).toEqual([22, 6, 2, 1]);
    expect(r.passes[0]!.runPages).toEqual([...Array(21).fill(5), 3]);
    expect(r.passes[1]!.runPages).toEqual([20, 20, 20, 20, 20, 8]);
    expect([r.passCount, r.formulaPasses, r.io, r.twoPassLimit]).toEqual([4, 4, 864, 20]);
    expect(r.passes[0]!.note).toBe('Pass 0: read 5 pages at a time, sort them in memory and write 22 sorted runs (21 of 5 pages and 1 of 3): ⌈108 / 5⌉ = 22.');
    expect(r.passes[1]!.note).toBe('Pass 1: merge up to 4 runs at a time (4 input buffers and 1 output buffer): 22 runs → 6 runs: ⌈22 / 4⌉ = 6; the last merge takes only 2.');
    expect(r.passes[3]!.note).toBe('Pass 3: merge up to 4 runs at a time (4 input buffers and 1 output buffer): 2 runs → 1 run: ⌈2 / 4⌉ = 1.');
    expect(r.steps.slice(-3)).toEqual([
      'Passes = 1 + ⌈log₄ ⌈N / B⌉⌉ = 1 + 3 = 4.',
      'Every pass reads and writes all 108 pages: cost = 2 × 108 × 4 = 864 page I/Os.',
      'With 5 buffer pages, files of up to B(B − 1) = 20 pages sort in two passes.',
    ]);
    expect(r.answer).toBe('108 pages with 5 buffer pages: 22 runs after pass 0, 4 passes in all, 864 page I/Os.');
  });

  it('needs a third pass when the file is just over B(B − 1)', () => {
    const r = run('file', '1000', '1,000,000', '', '');
    expect(r.passes.map((p) => p.runs)).toEqual([1000, 2, 1]);
    expect(r.passes[0]!.runPages).toEqual([]);
    expect(r.answer).toBe('1,000,000 pages with 1,000 buffer pages: 1,000 runs after pass 0, 3 passes in all, 6,000,000 page I/Os.');
    expect(r.steps.at(-3)).toBe('Passes = 1 + ⌈log₉₉₉ ⌈N / B⌉⌉ = 1 + 2 = 3.');
    expect(run('file', '1000', '999000', '', '').passCount).toBe(2);
    expect(run('file', '5', '5', '', '').answer).toBe('5 pages with 5 buffer pages: 1 run after pass 0, 1 pass in all, 10 page I/Os.');
    expect(run('file', '3', '1', '', '').passes[0]!.note).toBe('Pass 0: read 3 pages at a time, sort them in memory and write 1 sorted run: ⌈1 / 3⌉ = 1.');
  });

  it('shows every run of the student’s own keys', () => {
    const r = run('keys', '3', '', '44 12 7 89 23 5 61 38 17 70 2 55 94 31 66 9 48 20', '2');
    expect(r.input.pages).toBe(9);
    expect(r.passes[0]!.runKeys).toEqual([
      [[5, 7], [12, 23], [44, 89]],
      [[2, 17], [38, 55], [61, 70]],
      [[9, 20], [31, 48], [66, 94]],
    ]);
    expect(r.passes[1]!.runKeys.map((x) => x.flat())).toEqual([
      [2, 5, 7, 12, 17, 23, 38, 44, 55, 61, 70, 89],
      [9, 20, 31, 48, 66, 94],
    ]);
    expect(r.passes[2]!.runKeys[0]!.flat()).toEqual(r.sorted);
    expect(r.answer).toBe('9 pages with 3 buffer pages: 3 runs after pass 0, 3 passes in all, 54 page I/Os.');
    expect(r.passes[0]!.note).toBe('Pass 0: read 3 pages at a time, sort them in memory and write 3 sorted runs of 3 pages each: ⌈9 / 3⌉ = 3.');
    const neg = run('keys', '4', '', '3 −2 -7 0 5', '1');
    expect(neg.sorted).toEqual([-7, -2, 0, 3, 5]);
    expect(neg.sorted.map(showExtKey).join(' ')).toBe('−7 −2 0 3 5');
  });

  it('agrees with the pass formula and really sorts (random files and keys)', () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 300; t++) {
      const B = 3 + Math.floor(rnd() * 8);
      const N = 1 + Math.floor(rnd() * 5000);
      const r = solveExtSort({ mode: 'file', buffers: B, pages: N, keys: [], perPage: 1 });
      // log by floating point, nudged to avoid rounding at exact powers.
      const expected = N <= B ? 1 : 1 + Math.ceil(Math.log(Math.ceil(N / B)) / Math.log(B - 1) - 1e-9);
      expect(r.passCount).toBe(expected);
      expect(r.formulaPasses).toBe(r.passCount);
      expect(r.io).toBe(2 * N * r.passCount);
      for (const p of r.passes) if (p.runPages.length) expect(p.runPages.reduce((a, b) => a + b, 0)).toBe(N);
      const per = 1 + Math.floor(rnd() * 4);
      const keys = Array.from({ length: 1 + Math.floor(rnd() * 48) }, () => Math.floor(rnd() * 200) - 100);
      const k = solveExtSort({ mode: 'keys', buffers: B, pages: Math.ceil(keys.length / per), keys, perPage: per });
      for (const p of k.passes)
        for (const runPages of p.runKeys) {
          const flat = runPages.flat();
          expect(flat).toEqual([...flat].sort((a, b) => a - b));
          expect(runPages.every((pg) => pg.length >= 1 && pg.length <= per)).toBe(true);
        }
      expect(k.passes.at(-1)!.runKeys[0]!.flat()).toEqual([...keys].sort((a, b) => a - b));
    }
    expect(extSortPassFormula(108, 5)).toBe(4);
  });

  it('rejects bad input with friendly messages', () => {
    expect(parseExtSort('tape', '3', '9', '', '').error).toBe('Choose "my keys" or "big file".');
    expect(parseExtSort('file', '2', '9', '', '').error).toBe('Buffer pages B must be a whole number from 3 to 1000 (a merge needs at least two input buffers and one output buffer).');
    expect(parseExtSort('file', '1001', '9', '', '').error).toContain('from 3 to 1000');
    expect(parseExtSort('file', '3', '0', '', '').error).toBe('The file size N must be a whole number of pages from 1 to 1,000,000,000.');
    expect(parseExtSort('file', '3', '2.5', '', '').error).toBe('The file size N must be a whole number of pages from 1 to 1,000,000,000.');
    expect(parseExtSort('keys', '3', '', '1 2', '5').error).toBe('Records per page must be a whole number from 1 to 4.');
    expect(parseExtSort('keys', '3', '', ' ', '2').error).toBe('Type some keys to sort, such as 44 12 7 89.');
    expect(parseExtSort('keys', '3', '', Array(49).fill('1').join(' '), '2').error).toBe('Use at most 48 keys.');
    expect(parseExtSort('keys', '3', '', '4 x 2', '2').error).toBe('"x" is not a whole number from −9999 to 9999.');
    expect(parseExtSort('keys', '3', '', '4 12345', '2').error).toBe('"12345" is not a whole number from −9999 to 9999.');
    expect(parseExtSort('keys', '3', '', '4, 1; 2', '2').values).toEqual({ mode: 'keys', buffers: 3, pages: 2, keys: [4, 1, 2], perPage: 2 });
  });
});
