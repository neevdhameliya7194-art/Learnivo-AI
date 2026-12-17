import { describe, expect, it } from 'vitest';
import { parseBPlus, solveBPlus, type BPlusBias } from '../src/bplustree';

const run = (keys: string, order: number, bias: BPlusBias = 'left') => {
  const p = parseBPlus(keys, order, bias);
  expect(p.error).toBeUndefined();
  return solveBPlus(p.values!);
};

/** Rebuild the tree shape from the levels: each internal node with k keys owns the next k + 1 nodes below. */
function check(levels: number[][][], keys: number[], order: number) {
  const leaves = levels[levels.length - 1]!;
  // All keys are in the leaves, in order, and the chain is sorted.
  expect(leaves.flat()).toEqual([...new Set(keys)].sort((a, b) => a - b));
  for (let d = 0; d < levels.length; d++) {
    for (const n of levels[d]!) {
      expect(n.length).toBeLessThanOrEqual(order - 1);
      expect(n.length).toBeGreaterThan(0);
      expect([...n].sort((a, b) => a - b)).toEqual(n);
    }
  }
  // Separators: everything in child i < key i ≤ everything in child i + 1.
  const subtreeKeys = (d: number, idx: number): number[] => {
    if (d === levels.length - 1) return levels[d]![idx]!;
    let first = 0;
    for (let j = 0; j < idx; j++) first += levels[d]![j]!.length + 1;
    const n = levels[d]![idx]!;
    return n.flatMap((_, i) => subtreeKeys(d + 1, first + i)).concat(subtreeKeys(d + 1, first + n.length));
  };
  for (let d = 0; d < levels.length - 1; d++) {
    let first = 0;
    for (let idx = 0; idx < levels[d]!.length; idx++) {
      const n = levels[d]![idx]!;
      for (let i = 0; i < n.length; i++) {
        const l = subtreeKeys(d + 1, first + i);
        const r = subtreeKeys(d + 1, first + i + 1);
        expect(Math.max(...l)).toBeLessThan(n[i]!);
        expect(Math.min(...r)).toBeGreaterThanOrEqual(n[i]!);
        // In a B+ tree built only by insertion, every separator is also a key in a leaf.
        expect(leaves.flat()).toContain(n[i]!);
      }
      first += n.length + 1;
    }
    // Each level has exactly as many nodes as the children of the level above.
    expect(levels[d + 1]!.length).toBe(levels[d]!.reduce((s, n) => s + n.length + 1, 0));
  }
}

describe('B+ tree insertion', () => {
  it('order 3, left bias: 10 to 70 grows to height 3', () => {
    const r = run('10 20 30 40 50 60 70', 3);
    expect(r.levels).toEqual([[[50]], [[30], [70]], [[10, 20], [30, 40], [50, 60], [70]]]);
    expect(r.leafSplits).toBe(3);
    expect(r.internalSplits).toBe(1);
    expect(r.answer).toBe('Height 3 with 7 nodes, 4 of them leaves holding all 7 keys; 4 splits (3 leaf, 1 internal).');
    expect(r.steps[2]!.notes).toEqual(['Insert 30 into the root leaf: [10 20 30].', 'The leaf [10 20 30] has 3 keys, more than 2: split into [10 20] → [30] and COPY 30 up into a new root [30]. The tree grows one level.']);
    expect(r.steps[6]!.notes).toEqual([
      'Insert 70: 70 ≥ 50, so it goes to the leaf, now [50 60 70].',
      'The leaf [50 60 70] has 3 keys, more than 2: split into [50 60] → [70] and COPY 70 up into the parent, now [30 50 70].',
      'The internal node [30 50 70] has 3 keys: split into [30] and [70] and MOVE 50 up into a new root [50]. The tree grows one level.',
    ]);
    expect(r.lines).toEqual([
      'Order 3: at most 3 children and 2 keys per node; a split leaf keeps 2 and a split internal node keeps 1 on the left',
      'Root: [50]',
      'Level 2: [30]  [70]',
      'Leaves: [10 20]  [30 40]  [50 60]  [70]',
      'Leaf chain: [10 20] → [30 40] → [50 60] → [70]',
      '3 leaf splits (a key copied up) and 1 internal split (a key moved up)',
    ]);
  });

  it('order 3, right bias: the same keys give six leaves', () => {
    const r = run('10 20 30 40 50 60 70', 3, 'right');
    expect(r.levels).toEqual([[[30, 50]], [[20], [40], [60]], [[10], [20], [30], [40], [50], [60, 70]]]);
    expect(r.steps[2]!.notes[1]).toBe('The leaf [10 20 30] has 3 keys, more than 2: split into [10] → [20 30] and COPY 20 up into a new root [20]. The tree grows one level.');
  });

  it('order 4 textbook sequence and the search path note', () => {
    const r = run('1 4 7 10 17 21 31 25 19 20 28 42', 4);
    // Worked by hand: 10 splits [1 4 | 7 10], 21 and 25 split leaves, 20 splits the root [7 17 20 25] moving 20 up.
    expect(r.levels).toEqual([[[20]], [[7, 17], [25, 31]], [[1, 4], [7, 10], [17, 19], [20, 21], [25, 28], [31, 42]]]);
    expect(r.steps[1]!.notes).toEqual(['Insert 4 into the root leaf: [1 4].', '2 keys ≤ 3: no split.']);
    expect(r.steps.at(-1)!.notes[0]).toBe('Insert 42: 42 ≥ 20, then 42 ≥ 25, so it goes to the leaf, now [25 28 31 42].');
    check(r.levels, r.input.keys, 4);
  });

  it('random keys keep every B+ tree property after every insertion (independent check)', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
    for (let t = 0; t < 240; t++) {
      const order = 3 + (t % 4);
      const bias: BPlusBias = t % 8 < 4 ? 'left' : 'right';
      const keys: number[] = [];
      while (keys.length < 5 + Math.floor(rnd() * 20)) {
        const k = Math.floor(rnd() * 1000);
        if (!keys.includes(k)) keys.push(k);
      }
      const r = solveBPlus({ keys, order, bias });
      r.steps.forEach((s, i) => check(s.levels, keys.slice(0, i + 1), order));
      // Every leaf split adds a leaf, every split adds a node.
      expect(r.leaves).toBe(1 + r.leafSplits);
      expect(r.nodes).toBe(1 + r.leafSplits + r.internalSplits + (r.height - 1));
      // Height is within the bounds for this many leaves.
      // Every internal node has at least 2 children, so there are at least 2^(height − 1) leaves.
      expect(2 ** (r.height - 1)).toBeLessThanOrEqual(r.leaves);
    }
  });

  it('ascending keys leave half-empty leaves; a single key is a root leaf', () => {
    const r = run('1 2 3 4 5 6 7 8', 4);
    expect(r.levels.at(-1)).toEqual([[1, 2], [3, 4], [5, 6], [7, 8]]);
    const right = run('1 2 3 4 5 6 7 8', 4, 'right');
    expect(right.levels.at(-1)).toEqual([[1, 2], [3, 4], [5, 6], [7, 8]]);
    const one = run('5', 5);
    expect(one.answer).toBe('Height 1: one leaf, the root, holds the 1 key; no splits yet.');
  });

  it('every error message', () => {
    expect(parseBPlus('', 4, 'left').error).toBe('Type the keys to insert, like 10, 20, 5, 6, 12.');
    expect(parseBPlus('1 x', 4, 'left').error).toBe('"x" is not a key. Use whole numbers from 0 to 999.');
    expect(parseBPlus('1 1', 4, 'left').error).toBe('1 is listed twice. Keys in the tree must be different.');
    expect(parseBPlus(Array.from({ length: 25 }, (_, i) => i).join(' '), 4, 'left').error).toBe('Use at most 24 keys.');
    expect(parseBPlus('1', 2, 'left').error).toBe('The order must be a whole number from 3 to 6.');
    expect(parseBPlus('1', 7, 'left').error).toBe('The order must be a whole number from 3 to 6.');
  });
});
