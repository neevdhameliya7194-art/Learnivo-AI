/**
 * AVL trees: insertion with the four rotation cases, one frame per step. Deterministic, no AI.
 * Balance factor = height of the left subtree − height of the right subtree.
 */
import { bstHeight, type BstNode } from './visuallab';

export const AVL_LIMITS = { maxValues: 15, minValue: 0, maxValue: 999 } as const;

export type AvlCase = 'LL' | 'RR' | 'LR' | 'RL';
export const AVL_CASES: Record<AvlCase, { name: string; fix: string }> = {
  LL: { name: 'Left-left', fix: 'one right rotation' },
  RR: { name: 'Right-right', fix: 'one left rotation' },
  LR: { name: 'Left-right', fix: 'a left rotation at the child, then a right rotation' },
  RL: { name: 'Right-left', fix: 'a right rotation at the child, then a left rotation' },
};

export interface AvlFrame {
  root?: BstNode;
  note: string;
  /** Values to mark: the new node, or the nodes taking part in a rotation. */
  highlight: number[];
  /** The node that is out of balance, while it is. */
  unbalanced?: number;
  /** Balance factor of every node, by value. */
  balance: Record<number, number>;
}

export interface AvlResult {
  frames: AvlFrame[];
  root?: BstNode;
  inserted: number[];
  duplicates: number[];
  cases: AvlCase[];
  /** Single rotations performed (a double rotation counts as two). */
  rotations: number;
  height: number;
  /** Height of the plain binary search tree for the same insertions. */
  bstHeight: number;
}

export function parseAvlValues(text: string): { values?: number[]; error?: string } {
  const parts = text.split(/[\s,;]+/).filter(Boolean);
  if (!parts.length) return { error: 'Type the values to insert, separated by spaces or commas.' };
  if (parts.length > AVL_LIMITS.maxValues) return { error: `Use at most ${AVL_LIMITS.maxValues} values so the tree stays readable.` };
  const values: number[] = [];
  for (const p of parts) {
    if (!/^\d+$/.test(p)) return { error: `"${p}" is not a whole number from ${AVL_LIMITS.minValue} to ${AVL_LIMITS.maxValue}.` };
    const v = Number(p);
    if (v > AVL_LIMITS.maxValue) return { error: `Each value must be from ${AVL_LIMITS.minValue} to ${AVL_LIMITS.maxValue}.` };
    values.push(v);
  }
  return { values };
}

const clone = (n?: BstNode): BstNode | undefined => (n ? { value: n.value, left: clone(n.left), right: clone(n.right) } : undefined);
const bf = (n: BstNode) => bstHeight(n.left) - bstHeight(n.right);
const sign = (v: number) => (v > 0 ? `+${v}` : String(v).replace('-', '−'));

function balances(root?: BstNode): Record<number, number> {
  const out: Record<number, number> = {};
  const walk = (n?: BstNode) => {
    if (!n) return;
    out[n.value] = bf(n);
    walk(n.left);
    walk(n.right);
  };
  walk(root);
  return out;
}

export function isAvl(root?: BstNode): boolean {
  if (!root) return true;
  return Math.abs(bf(root)) <= 1 && isAvl(root.left) && isAvl(root.right);
}

function plainHeight(values: readonly number[]): number {
  let root: BstNode | undefined;
  for (const v of values) {
    if (!root) {
      root = { value: v };
      continue;
    }
    let n = root;
    for (;;) {
      if (v === n.value) break;
      const side = v < n.value ? 'left' : 'right';
      if (!n[side]) {
        n[side] = { value: v };
        break;
      }
      n = n[side]!;
    }
  }
  return bstHeight(root);
}

export function avlInsert(values: readonly number[]): AvlResult {
  let root: BstNode | undefined;
  const frames: AvlFrame[] = [{ note: 'Start with an empty tree.', highlight: [], balance: {} }];
  const inserted: number[] = [];
  const duplicates: number[] = [];
  const cases: AvlCase[] = [];
  let rotations = 0;
  const snap = (note: string, highlight: number[], unbalanced?: number) => frames.push({ root: clone(root), note, highlight, unbalanced, balance: balances(root) });
  const replace = (parent: BstNode | undefined, old: BstNode, next: BstNode) => {
    if (!parent) root = next;
    else if (parent.left === old) parent.left = next;
    else parent.right = next;
  };
  const rotateRight = (z: BstNode, parent: BstNode | undefined) => {
    const y = z.left!;
    z.left = y.right;
    y.right = z;
    replace(parent, z, y);
    rotations++;
    return y;
  };
  const rotateLeft = (z: BstNode, parent: BstNode | undefined) => {
    const y = z.right!;
    z.right = y.left;
    y.left = z;
    replace(parent, z, y);
    rotations++;
    return y;
  };

  for (const v of values) {
    const path: BstNode[] = [];
    let n = root;
    let dup = false;
    while (n) {
      path.push(n);
      if (v === n.value) {
        dup = true;
        break;
      }
      n = v < n.value ? n.left : n.right;
    }
    if (dup) {
      duplicates.push(v);
      snap(`${v} is already in the tree: nothing changes.`, [v]);
      continue;
    }
    const parent = path[path.length - 1];
    if (!parent) root = { value: v };
    else if (v < parent.value) parent.left = { value: v };
    else parent.right = { value: v };
    inserted.push(v);
    // The first node on the way back up whose balance factor has left −1..1.
    let zi = -1;
    for (let i = path.length - 1; i >= 0; i--) {
      if (Math.abs(bf(path[i]!)) > 1) {
        zi = i;
        break;
      }
    }
    const where = parent ? `Insert ${v} as the ${v < parent.value ? 'left' : 'right'} child of ${parent.value}.` : `Insert ${v} as the root.`;
    if (zi < 0) {
      snap(`${where} Every balance factor is still −1, 0 or +1: no rotation.`, [v]);
      continue;
    }
    const z = path[zi]!;
    const zParent = zi > 0 ? path[zi - 1] : undefined;
    const y = path[zi + 1]!;
    const kind: AvlCase = `${v < z.value ? 'L' : 'R'}${v < y.value ? 'L' : 'R'}` as AvlCase;
    cases.push(kind);
    snap(`${where} Going back up, ${z.value} is the first node out of balance (balance factor ${sign(bf(z))}). ${v} went into the ${kind[1] === 'L' ? 'left' : 'right'} subtree of its ${kind[0] === 'L' ? 'left' : 'right'} child ${y.value}: the ${AVL_CASES[kind].name.toLowerCase()} case, fixed by ${AVL_CASES[kind].fix}.`, [v, y.value], z.value);
    if (kind === 'LL') {
      rotateRight(z, zParent);
      snap(`Right rotation at ${z.value}: ${y.value} moves up and ${z.value} becomes its right child. Balanced again.`, [y.value, z.value]);
    } else if (kind === 'RR') {
      rotateLeft(z, zParent);
      snap(`Left rotation at ${z.value}: ${y.value} moves up and ${z.value} becomes its left child. Balanced again.`, [y.value, z.value]);
    } else if (kind === 'LR') {
      const x = rotateLeft(y, z);
      snap(`Left rotation at ${y.value}: ${x.value} moves up between ${z.value} and ${y.value}. This turns it into the left-left case.`, [x.value, y.value], z.value);
      rotateRight(z, zParent);
      snap(`Right rotation at ${z.value}: ${x.value} moves up, with ${y.value} on its left and ${z.value} on its right. Balanced again.`, [x.value, y.value, z.value]);
    } else {
      const x = rotateRight(y, z);
      snap(`Right rotation at ${y.value}: ${x.value} moves up between ${z.value} and ${y.value}. This turns it into the right-right case.`, [x.value, y.value], z.value);
      rotateLeft(z, zParent);
      snap(`Left rotation at ${z.value}: ${x.value} moves up, with ${z.value} on its left and ${y.value} on its right. Balanced again.`, [x.value, y.value, z.value]);
    }
  }
  return { frames, root: clone(root), inserted, duplicates, cases, rotations, height: bstHeight(root), bstHeight: plainHeight(values) };
}

/** Level order with "-" for a missing child, the way answers are usually written. */
export function levelOrder(root?: BstNode): number[] {
  const out: number[] = [];
  let level = root ? [root] : [];
  while (level.length) {
    out.push(...level.map((n) => n.value));
    level = level.flatMap((n) => [n.left, n.right].filter((c): c is BstNode => !!c));
  }
  return out;
}
