import { describe, expect, it } from 'vitest';
import { avlInsert, isAvl, levelOrder, parseAvlValues } from '../src/avl';
import { bstTraversal } from '../src/visuallab';

describe('AVL insertion', () => {
  it('the four cases, each on three values', () => {
    expect(avlInsert([30, 20, 10])).toMatchObject({ cases: ['LL'], rotations: 1, height: 2, bstHeight: 3 });
    expect(avlInsert([10, 20, 30])).toMatchObject({ cases: ['RR'], rotations: 1 });
    expect(avlInsert([30, 10, 20])).toMatchObject({ cases: ['LR'], rotations: 2 });
    expect(avlInsert([10, 30, 20])).toMatchObject({ cases: ['RL'], rotations: 2 });
    for (const v of [[30, 20, 10], [10, 20, 30], [30, 10, 20], [10, 30, 20]]) expect(levelOrder(avlInsert(v).root)).toEqual([20, 10, 30]);
  });
  it('explains a rotation', () => {
    const r = avlInsert([30, 20, 10]);
    expect(r.frames.map((f) => f.note)).toEqual([
      'Start with an empty tree.',
      'Insert 30 as the root. Every balance factor is still −1, 0 or +1: no rotation.',
      'Insert 20 as the left child of 30. Every balance factor is still −1, 0 or +1: no rotation.',
      'Insert 10 as the left child of 20. Going back up, 30 is the first node out of balance (balance factor +2). 10 went into the left subtree of its left child 20: the left-left case, fixed by one right rotation.',
      'Right rotation at 30: 20 moves up and 30 becomes its right child. Balanced again.',
    ]);
    expect(r.frames[3]).toMatchObject({ unbalanced: 30, balance: { 30: 2, 20: 1, 10: 0 } });
    expect(r.frames[4]!.balance).toEqual({ 20: 0, 10: 0, 30: 0 });
  });
  it('a standard worked example: 10, 20, 30, 40, 50, 25', () => {
    const r = avlInsert([10, 20, 30, 40, 50, 25]);
    expect(r.cases).toEqual(['RR', 'RR', 'RL']);
    expect(levelOrder(r.root)).toEqual([30, 20, 40, 10, 25, 50]);
    expect(bstTraversal(r.root, 'preorder')).toEqual([30, 20, 10, 25, 40, 50]);
    expect(r).toMatchObject({ rotations: 4, height: 3, bstHeight: 5 });
  });
  it('sorted input of 15 values gives a perfect tree', () => {
    const r = avlInsert(Array.from({ length: 15 }, (_, i) => i + 1));
    expect(r.height).toBe(4);
    expect(r.bstHeight).toBe(15);
    expect(levelOrder(r.root)).toEqual([8, 4, 12, 2, 6, 10, 14, 1, 3, 5, 7, 9, 11, 13, 15]);
  });
  it('stays balanced and sorted after every step, for many inputs', () => {
    let seed = 11;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let t = 0; t < 80; t++) {
      const values = Array.from({ length: 1 + Math.floor(rnd() * 15) }, () => Math.floor(rnd() * 60));
      const r = avlInsert(values);
      const distinct = [...new Set(values)];
      expect(r.inserted).toEqual(distinct);
      expect(r.duplicates.length).toBe(values.length - distinct.length);
      expect(bstTraversal(r.root, 'inorder')).toEqual([...distinct].sort((a, b) => a - b));
      // Only a frame that names an unbalanced node may be out of balance.
      for (const f of r.frames) if (f.unbalanced === undefined) expect(isAvl(f.root)).toBe(true);
      expect(r.height).toBeLessThanOrEqual(Math.floor(1.45 * Math.log2(distinct.length + 2)));
    }
  });
  it('duplicates and input mistakes', () => {
    expect(avlInsert([5, 5]).frames[2]!.note).toBe('5 is already in the tree: nothing changes.');
    expect(parseAvlValues('3, 1 2').values).toEqual([3, 1, 2]);
    expect(parseAvlValues('').error).toBe('Type the values to insert, separated by spaces or commas.');
    expect(parseAvlValues('3 -1').error).toBe('"-1" is not a whole number from 0 to 999.');
    expect(parseAvlValues('1000').error).toBe('Each value must be from 0 to 999.');
    expect(parseAvlValues(Array.from({ length: 16 }, (_, i) => i).join(' ')).error).toMatch(/at most 15/);
  });
});
