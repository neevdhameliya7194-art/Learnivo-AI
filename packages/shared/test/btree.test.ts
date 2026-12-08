import { describe, expect, it } from 'vitest';
import { btreeInsertAll, nodeOrder, parseBKeys, showLevels, type BTreeResult, type OrderResult } from '../src/btree';

const build = (text: string, order: number) => btreeInsertAll(parseBKeys(text).keys!, order) as BTreeResult;

describe('B-tree insertion', () => {
  it('order 3 (a 2-3 tree): 10, 20, 30, 40, 50', () => {
    const r = build('10 20 30 40 50', 3);
    expect(showLevels(r.levels)).toEqual(['[20 40]', '[10]  [30]  [50]']);
    expect([r.height, r.nodes, r.splits]).toEqual([2, 4, 2]);
    expect(r.steps[2]!.notes[1]).toBe('[10 20 30] has 3 keys, more than 2: split into [10] and [30], and 20 becomes a new root. The tree grows one level.');
  });
  it('order 5: the first split happens at the fifth key', () => {
    const r = build('1 2 3 4 5 6 7 8 9', 5);
    expect(showLevels(r.steps[4]!.levels)).toEqual(['[3]', '[1 2]  [4 5]']);
    expect(showLevels(r.levels)).toEqual(['[3 6]', '[1 2]  [4 5]  [7 8 9]']);
  });
  it('order 4 moves the left-middle key up', () => {
    expect(showLevels(build('10 20 30 40', 4).levels)).toEqual(['[20]', '[10]  [30 40]']);
  });
  it('every tree obeys the B-tree rules, for 200 random insert orders', () => {
    let seed = 3;
    const rnd = (n: number) => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) % n;
    for (let t = 0; t < 200; t++) {
      const order = 3 + rnd(4);
      const keys = [...new Set(Array.from({ length: 1 + rnd(24) }, () => rnd(1000)))];
      const r = btreeInsertAll(keys, order) as BTreeResult;
      const flat = r.levels.flat();
      // Every key is there once.
      expect(flat.flat().sort((a, b) => a - b)).toEqual([...keys].sort((a, b) => a - b));
      r.levels.forEach((row, depth) => {
        for (const node of row) {
          expect(node).toEqual([...node].sort((a, b) => a - b));
          expect(node.length).toBeLessThanOrEqual(order - 1);
          expect(node.length).toBeGreaterThanOrEqual(depth === 0 ? 1 : Math.ceil(order / 2) - 1);
        }
        // Children of a level = keys + nodes of that level; and each level reads left to right in order.
        if (depth + 1 < r.levels.length) expect(r.levels[depth + 1]!.length).toBe(row.flat().length + row.length);
        expect(row.flat()).toEqual([...row.flat()].sort((a, b) => a - b));
      });
      // In-order check: with all leaves at one depth, merging levels bottom-up keeps the order.
      const leaves = r.levels[r.levels.length - 1]!.flat();
      expect(Math.min(...leaves)).toBe(Math.min(...keys));
      expect(Math.max(...leaves)).toBe(Math.max(...keys));
    }
  });
  it('explains input mistakes', () => {
    expect(parseBKeys('').error).toBe('Type the keys to insert, like 10, 20, 5, 6, 12.');
    expect(parseBKeys('5 x').error).toBe('"x" is not a key. Use whole numbers from 0 to 999.');
    expect(parseBKeys('5 7 5').error).toBe('5 is listed twice. Keys in the tree must be different.');
    expect((btreeInsertAll([1], 2) as { error: string }).error).toBe('The order must be a whole number from 3 to 6.');
  });
});

describe('node order from the block size', () => {
  it('B-tree: block 512, key 9, block pointer 6, record pointer 7 fits order 24 exactly', () => {
    // Elmasri and Navathe work this to p ≤ 24 and then choose 23 to leave room for extra node information.
    const r = nodeOrder('btree', 512, 9, 6, 7) as OrderResult;
    expect(r.value).toBe(24);
    expect(24 * 6 + 23 * 16).toBe(512);
    expect(r.steps[2]).toBe('Space used: 24 × 6 + 23 × 16 = 512 of 512 bytes.');
  });
  it('B+ tree: the same block gives order 34 inside and 31 keys in a leaf (Elmasri)', () => {
    expect((nodeOrder('bplus-internal', 512, 9, 6, 7) as OrderResult).value).toBe(34);
    expect((nodeOrder('bplus-leaf', 512, 9, 6, 7) as OrderResult).value).toBe(31);
  });
  it('the answer is the largest that fits, for many sizes', () => {
    for (const block of [128, 512, 1024, 4096])
      for (const key of [4, 9, 15])
        for (const bp of [4, 6, 8]) {
          const a = (nodeOrder('btree', block, key, bp, 7) as OrderResult).value;
          expect(a * bp + (a - 1) * (key + 7)).toBeLessThanOrEqual(block);
          expect((a + 1) * bp + a * (key + 7)).toBeGreaterThan(block);
          const l = (nodeOrder('bplus-leaf', block, key, bp, 7) as OrderResult).value;
          expect(l * (key + 7) + bp).toBeLessThanOrEqual(block);
          expect((l + 1) * (key + 7) + bp).toBeGreaterThan(block);
        }
    expect((nodeOrder('btree', 10, 9, 6, 7) as { error: string }).error).toMatch(/too small/);
  });
});
