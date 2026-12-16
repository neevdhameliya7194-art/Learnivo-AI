import { describe, expect, it } from 'vitest';
import { parseRbTree, rbBlackHeight, rbHeight, solveRbTree, type RbNode } from '../src/rbtree';

const run = (t: string) => {
  const p = parseRbTree(t);
  if (!p.values) throw new Error(p.error);
  return solveRbTree(p.values);
};
const shape = (n: RbNode | null): string => (n ? `${n.key}${n.red ? 'R' : 'B'}${n.left || n.right ? `(${shape(n.left)},${shape(n.right)})` : ''}` : '·');
const inorder = (n: RbNode | null): number[] => (n ? [...inorder(n.left), n.key, ...inorder(n.right)] : []);
const redRed = (n: RbNode | null): boolean => !!n && ((n.red && (!!n.left?.red || !!n.right?.red)) || redRed(n.left) || redRed(n.right));

describe('Red–black tree insertion', () => {
  it('10 20 30 15 25 5 1: one rotation and two recolourings', () => {
    const r = run('10 20 30 15 25 5 1');
    expect(shape(r.steps[2]!.tree)).toBe('20B(10R,30R)');
    expect(r.steps[2]!.note).toBe('Insert 30 as a red leaf, the right child of 20. Red 30 under red 20, the uncle is a black NIL, and 30 is an outer child: colour 20 black and 10 red, and rotate left at 10.');
    expect(r.steps[3]!.note).toBe('Insert 15 as a red leaf, the right child of 10. Red 15 under red 10, and the uncle 30 is red: recolour 10 and 30 black and 20 red, then check 20. The root 20 is red: colour it black.');
    expect(r.steps[4]!.note).toBe('Insert 25 as a red leaf, the left child of 30. Its parent 30 is black, so nothing else changes.');
    expect(shape(r.steps.at(-1)!.tree)).toBe('20B(10R(5B(1R,·),15B),30B(25R,·))');
    expect(r.answer).toBe('7 keys in the tree, root 20: height 4, black height 2, 3 red nodes, 1 rotation in all.');
  });

  it('an inner child needs a double rotation, and duplicates are skipped', () => {
    const r = run('10 5 7 7');
    expect(r.steps[2]!.note).toBe('Insert 7 as a red leaf, the right child of 5. Red 7 under red 5, the uncle is a black NIL, and 7 is an inner child: rotate left at 5 to make it an outer child. Now 5 is an outer child: colour 7 black and 10 red, and rotate right at 10.');
    expect(shape(r.steps[2]!.tree)).toBe('7B(5R,10R)');
    expect(r.steps[3]!.note).toBe('7 is already in the tree, so it is skipped.');
    expect(r.rotations).toBe(2);
    expect(run('−5').answer).toBe('1 key in the tree, root −5: height 1, black height 1, 0 red nodes, 0 rotations in all.');
  });

  it('keeps every red–black property on random and sorted inputs', () => {
    let seed = 21;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const inputs = [Array.from({ length: 20 }, (_, i) => i + 1), Array.from({ length: 20 }, (_, i) => 20 - i)];
    for (let t = 0; t < 200; t++) inputs.push(Array.from({ length: 1 + Math.floor(rnd() * 20) }, () => Math.floor(rnd() * 60) - 30));
    for (const keys of inputs) {
      const r = solveRbTree({ keys });
      for (const [i, s] of r.steps.entries()) {
        const want = [...new Set(keys.slice(0, i + 1))].sort((a, b) => a - b);
        expect(inorder(s.tree)).toEqual(want);
        expect(s.tree!.red).toBe(false);
        expect(redRed(s.tree)).toBe(false);
        expect(rbBlackHeight(s.tree)).toBeGreaterThan(0);
        expect(rbHeight(s.tree)).toBeLessThanOrEqual(2 * Math.log2(want.length + 1) + 1e-9);
        expect(s.rotations).toBeLessThanOrEqual(2);
      }
    }
  });

  it('clear mistakes', () => {
    expect(parseRbTree(' ').error).toBe('Type the keys to insert, such as 10 20 30 15 25.');
    expect(parseRbTree('1 2 x').error).toBe('"x" is not a whole number.');
    expect(parseRbTree('1000').error).toBe('Keep keys from −999 to 999.');
    expect(parseRbTree(Array.from({ length: 21 }, (_, i) => i).join(' ')).error).toBe('Insert at most 20 keys.');
  });
});
