import { describe, expect, it } from 'vitest';
import { parseRadixSort, radixPlaceName, solveRadixSort } from '../src/radixsort';

const run = (...a: Parameters<typeof parseRadixSort>) => {
  const p = parseRadixSort(...a);
  if (!p.values) throw new Error(p.error);
  return solveRadixSort(p.values);
};

describe('LSD radix sort', () => {
  it('sorts the classic textbook list in three passes', () => {
    const r = run('170 45 75 90 802 24 2 66', '10');
    expect(r.passes.map((p) => p.after.join(' '))).toEqual(['170 90 802 2 24 45 75 66', '802 2 24 45 66 170 75 90', '2 24 45 66 75 90 170 802']);
    expect(r.passes[0]!.digits).toEqual([0, 5, 5, 0, 2, 4, 2, 6]);
    expect(r.passes[0]!.counts).toEqual([2, 0, 2, 0, 1, 2, 1, 0, 0, 0]);
    expect(r.passes[0]!.starts).toEqual([0, 2, 2, 4, 4, 5, 7, 8, 8, 8]);
    expect(r.passes[0]!.buckets[5]).toEqual([45, 75]);
    expect(r.passes[0]!.note).toBe('Pass 1 sorts by the units digit. Buckets 0: 170 90 | 2: 802 2 | 4: 24 | 5: 45 75 | 6: 66. Read the buckets from 0 upwards: 170 90 802 2 24 45 75 66.');
    expect(r.work).toBe(54);
    expect(r.answer).toBe('Sorted in 3 passes: 2 24 45 66 75 90 170 802. The largest key, 802, has 3 digits in base 10; work = 3 × (8 + 10) = 54 steps.');
  });

  it('each pass is stable and places keys at start[digit]', () => {
    const r = run('329, 457, 657, 839, 436, 720, 355', '10');
    expect(r.sorted).toEqual([329, 355, 436, 457, 657, 720, 839]);
    for (const p of r.passes) {
      const next = p.starts.slice();
      const out: number[] = [];
      p.before.forEach((k, i) => (out[next[p.digits[i]!]!++] = k));
      expect(out).toEqual(p.after);
      expect(p.counts.reduce((a, b) => a + b, 0)).toBe(7);
    }
  });

  it('works in other bases and counts passes as digits of the largest key', () => {
    const r = run('5 3 7 0 6 1', '2');
    expect(r.passes).toHaveLength(3);
    expect(r.passes[0]!.after).toEqual([0, 6, 5, 3, 7, 1]);
    expect(r.passes[1]!.note).toContain('the 2^1 digit (base 2)');
    expect(r.sorted).toEqual([0, 1, 3, 5, 6, 7]);
    expect(run('8 8', '8').passes).toHaveLength(2);
    expect(run('7 7', '8').passes).toHaveLength(1);
    expect(run('0 0', '10').answer).toBe('Sorted in 1 pass: 0 0. The largest key, 0, has 1 digit in base 10; work = 1 × (2 + 10) = 12 steps.');
    expect(radixPlaceName(4, 10)).toBe('thousands');
    expect(radixPlaceName(1, 4)).toBe('last');
  });

  it('agrees with an ordinary sort on random lists in every base', () => {
    let seed = 12345;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let t = 0; t < 300; t++) {
      const base = 2 + Math.floor(rnd() * 9);
      const keys = Array.from({ length: 2 + Math.floor(rnd() * 11) }, () => Math.floor(rnd() * 10000));
      const r = solveRadixSort({ keys, base });
      expect(r.sorted).toEqual(keys.slice().sort((a, b) => a - b));
      expect(r.passes.length).toBe(Math.max(1, Math.max(...keys).toString(base).length));
      expect(r.passes[r.passes.length - 1]!.after).toEqual(r.sorted);
    }
  });

  it('explains every mistake', () => {
    expect(parseRadixSort('1 2', '1').error).toBe('The base is a whole number from 2 to 10.');
    expect(parseRadixSort('1 2', '16').error).toBe('The base is a whole number from 2 to 10.');
    expect(parseRadixSort('5', '10').error).toBe('Type at least two whole numbers to sort, such as 170 45 75 90.');
    expect(parseRadixSort('1 2 3 4 5 6 7 8 9 10 11 12 13', '10').error).toBe('Use at most 12 numbers.');
    expect(parseRadixSort('4 -3', '10').error).toBe('"-3" is not a whole number of 0 or more. Radix sort here takes non-negative whole numbers.');
    expect(parseRadixSort('4 2.5', '10').error).toContain('"2.5" is not a whole number');
    expect(parseRadixSort('4 10000', '10').error).toBe('Keep every number at 9999 or less.');
  });
});
