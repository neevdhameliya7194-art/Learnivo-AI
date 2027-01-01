import { describe, expect, it } from 'vitest';
import { SPLAY_EXAMPLES, parseSplay, solveSplay, splayInorder, splayLevels, type SplayOp, type SplayTreeNode } from '../src/splay';

const run = (text: string) => {
  const p = parseSplay(text);
  if (!p.values) throw new Error(p.error);
  return solveSplay(p.values);
};
const show = (n: SplayTreeNode | null): string => (n ? `${n.key}${n.left || n.right ? `(${show(n.left) || '-'},${show(n.right) || '-'})` : ''}` : '');

/** Depth of the node a search for key ends at (the key, or the last node reached). */
function searchDepth(t: SplayTreeNode | null, key: number): { depth: number; at: number | null } {
  let n = t;
  let d = 0;
  let at: number | null = null;
  while (n) {
    at = n.key;
    if (n.key === key) return { depth: d, at };
    const next: SplayTreeNode | null = key < n.key ? n.left : n.right;
    if (!next) return { depth: d, at };
    n = next;
    d++;
  }
  return { depth: 0, at };
}

function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

describe('Splay trees', () => {
  it('splays 1 to the root of a left path by zig-zig steps', () => {
    const r = run(SPLAY_EXAMPLES[0].text);
    expect(r.answer).toBe('After 8 operations the root is 1, with 7 keys on 5 levels. 12 rotations in all (3 zig-zig, 6 zig steps).');
    expect(show(r.tree)).toBe('1(-,6(4(2(-,3),5),7))');
    expect(r.steps[r.steps.length - 3]!.note).toBe('Zig-zig: 1 and its parent 2 are both left children, so rotate 3 then 2 right. 1 moves up two levels.');
    expect(r.summaries[7]!.rotations).toBe(6);
    // The path of 7 had Φ = log₂ 7! ≈ 12.30; one access roughly halves the depth and drops Φ to 8.392.
    expect(r.summaries[6]!.potential).toBeCloseTo(Math.log2(5040), 9);
    expect(r.summaries[7]!.potential).toBeCloseTo(8.392, 3);
  });

  it('names the sides of a zig-zag before rotating', () => {
    const r = run(SPLAY_EXAMPLES[1].text);
    expect(r.steps.find((s) => s.kind === 'zig-zag')!.note).toBe('Zig-zag: 40 is a right child of 30, which is a left child of 50, so rotate 40 over 30, then over 50. 40 moves up two levels.');
    expect(show(r.tree)).toBe('40(30,70(50,-))');
    expect(r.answer).toBe('After 6 operations the root is 40, with 4 keys on 3 levels. 8 rotations in all (1 zig-zig, 1 zig-zag, 4 zig steps).');
  });

  it('deletes by splaying, then joins with the largest key on the left', () => {
    const r = run(SPLAY_EXAMPLES[2].text);
    expect(r.steps.filter((s) => s.op === 5).map((s) => s.note)).toEqual([
      'Delete 30: found, so splay it to the root and then remove it.',
      'Zig-zig: 30 and its parent 40 are both left children, so rotate 50 then 40 right. 30 moves up two levels.',
      'Remove 30, leaving two subtrees. Join them: splay the largest key of the left subtree, 20, to its root.',
      '20 now has no right child, so the right subtree (root 40) becomes its right child.',
    ]);
    expect(r.steps.find((s) => s.op === 6)!.note).toBe('Find 25: not in the tree. The search stops at 40, which is splayed instead.');
    expect(show(r.tree)).toBe('40(20(10,-),50)');
    expect(show(run(SPLAY_EXAMPLES[3].text).tree)).toBe('9(6(2(-,4),-),10(-,14(12,-)))');
  });

  it('handles repeats, a missing key, an empty tree and deleting the last key', () => {
    expect(run('insert 5 5').steps[1]!.note).toBe('Insert 5: it is already in the tree, so it is splayed like a find.');
    expect(run('find 3').answer).toBe('After 1 operation the tree is empty. 0 rotations in all.');
    expect(run('find 3').steps[0]!.note).toBe('Find 3: the tree is empty, so there is nothing to do.');
    const r = run('insert 4 −2\ndelete 4\ndelete -2');
    expect(r.steps.map((s) => s.kind)).toEqual(['insert', 'insert', 'zig', 'found', 'zig', 'remove', 'join', 'found', 'remove']);
    expect(r.tree).toBeNull();
    expect(run('4 2 6').answer).toBe('After 3 operations the root is 6, with 3 keys on 3 levels. 3 rotations in all (1 zig-zig, 1 zig steps).');
  });

  it('keeps BST order, moves the accessed node to the root in depth rotations, and meets the access lemma', () => {
    const r = rng(11);
    for (let t = 0; t < 300; t++) {
      const ops: SplayOp[] = [];
      const n = 1 + Math.floor(r() * 16);
      for (let i = 0; i < n; i++) ops.push({ kind: r() < 0.6 ? 'insert' : r() < 0.6 ? 'find' : 'delete', key: Math.floor(r() * 15) });
      const out = solveSplay(ops);
      const model = new Set<number>();
      let prev: SplayTreeNode | null = null;
      for (const [i, op] of ops.entries()) {
        const sum = out.summaries[i]!;
        const steps = out.steps.filter((s) => s.op === i);
        const after = steps[steps.length - 1]!.tree;
        const { depth, at } = searchDepth(prev, op.key);
        if (op.kind === 'insert') model.add(op.key);
        if (op.kind === 'find') {
          expect(sum.root).toBe(at);
          expect(sum.rotations).toBe(depth);
          // Access lemma: amortised cost ≤ 3·log₂ n + 1.
          if (model.size) expect(sum.amortised).toBeLessThanOrEqual(3 * Math.log2(model.size) + 1 + 1e-9);
        }
        if (op.kind === 'insert') expect(sum.root).toBe(op.key);
        if (op.kind === 'delete') model.delete(op.key);
        expect(splayInorder(after)).toEqual([...model].sort((a, b) => a - b));
        prev = after;
      }
      expect(out.levels).toBe(splayLevels(out.tree));
      expect(out.rotations).toBe(out.counts.zig + 2 * out.counts['zig-zig'] + 2 * out.counts['zig-zag']);
    }
  });

  it('reads short forms and explains every mistake', () => {
    expect(parseSplay('i 3, 1\nf 1; d 3\n7').values).toEqual([
      { kind: 'insert', key: 3 },
      { kind: 'insert', key: 1 },
      { kind: 'find', key: 1 },
      { kind: 'delete', key: 3 },
      { kind: 'insert', key: 7 },
    ]);
    expect(parseSplay(' ').error).toBe('Type operations such as insert 10 20 30, find 20 or delete 10, one kind per line.');
    expect(parseSplay('push 3').error).toBe('"push" is not an operation. Use insert, find or delete.');
    expect(parseSplay('find').error).toBe('"find" needs at least one key after find.');
    expect(parseSplay('insert 2.5').error).toBe('"2.5" is not a key. Use whole numbers from −999 to 999.');
    expect(parseSplay('insert 1000').error).toBe('"1000" is not a key. Use whole numbers from −999 to 999.');
    expect(parseSplay(Array.from({ length: 17 }, () => 'find 1').join('\n')).error).toBe('Use at most 16 operations; there are 17.');
    expect(parseSplay(`insert ${Array.from({ length: 16 }, (_, i) => i).join(' ')}`).error).toBe('Insert at most 15 different keys; there are 16.');
  });
});
