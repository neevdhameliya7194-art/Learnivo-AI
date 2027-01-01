/**
 * Treap: a binary search tree by key that is also a max-heap by priority. Insertion and deletion
 * by rotations, one frame at a time. Deterministic, no AI: the priorities are typed.
 */

export const TREAP_LIMITS = { maxOps: 14, maxKey: 999 } as const;

export type TreapOp = { kind: 'insert'; key: number; priority: number } | { kind: 'delete'; key: number };

export interface TreapNode {
  key: number;
  priority: number;
  left: TreapNode | null;
  right: TreapNode | null;
}

/** One node ready to draw: its place in key order, its level and its parent. */
export interface TreapSpot {
  key: number;
  priority: number;
  order: number;
  level: number;
  parent: number | null;
}

export interface TreapFrame {
  op: string;
  spots: TreapSpot[];
  /** Key in focus, or null. */
  focus: number | null;
  rotation: 'left' | 'right' | null;
  note: string;
}

export interface TreapResult {
  ops: TreapOp[];
  frames: TreapFrame[];
  root: TreapNode | null;
  size: number;
  levels: number;
  rotations: number;
  /** Levels of a plain search tree after the same operations. */
  plainLevels: number;
  answer: string;
}

export const TREAP_EXAMPLES: { label: string; text: string }[] = [
  { label: 'Keys in order', text: '10:35 20:62 30:18 40:91 50:47 60:26 70:73' },
  { label: 'One insertion', text: '50:80 30:60 70:55 20:25 40:90' },
  { label: 'Delete the root', text: '40:91 20:62 70:73 10:35 30:18 50:47 -40' },
];

export function parseTreap(text: string): { values?: TreapOp[]; error?: string } {
  const parts = text.split(/[\s,]+/).filter(Boolean);
  if (!parts.length) return { error: 'Type key:priority pairs, such as 50:80 30:60.' };
  if (parts.length > TREAP_LIMITS.maxOps) return { error: `Use at most ${TREAP_LIMITS.maxOps} operations.` };
  const live = new Map<number, number>();
  const ops: TreapOp[] = [];
  for (const p of parts) {
    const add = /^(\d{1,3}):(\d{1,3})$/.exec(p);
    const del = /^[-−](\d{1,3})$/.exec(p);
    if (add) {
      const [key, priority] = [Number(add[1]), Number(add[2])];
      if (live.has(key)) return { error: `The key ${key} is in the tree already.` };
      if ([...live.values()].includes(priority)) return { error: `The priority ${priority} is used twice. Every priority must differ.` };
      live.set(key, priority);
      ops.push({ kind: 'insert', key, priority });
    } else if (del) {
      const key = Number(del[1]);
      if (!live.delete(key)) return { error: `The key ${key} is not in the tree, so it cannot be deleted.` };
      ops.push({ kind: 'delete', key });
    } else return { error: `"${p}" is not clear. Insert with key:priority (0 to ${TREAP_LIMITS.maxKey}), delete with -key.` };
  }
  return { values: ops };
}

export function treapSpots(root: TreapNode | null): TreapSpot[] {
  const out: TreapSpot[] = [];
  const walk = (n: TreapNode | null, level: number, parent: number | null) => {
    if (!n) return;
    walk(n.left, level + 1, n.key);
    out.push({ key: n.key, priority: n.priority, order: out.length, level, parent });
    walk(n.right, level + 1, n.key);
  };
  walk(root, 0, null);
  return out;
}

const levelsOf = (n: TreapNode | null): number => (n ? 1 + Math.max(levelsOf(n.left), levelsOf(n.right)) : 0);

/** Turn at a node so that its child on the given side comes up. */
function lift(n: TreapNode, side: 'left' | 'right'): TreapNode {
  if (side === 'left') {
    const up = n.left!;
    n.left = up.right;
    up.right = n;
    return up;
  }
  const up = n.right!;
  n.right = up.left;
  up.left = n;
  return up;
}

function plainTree(ops: TreapOp[]): number {
  let root: TreapNode | null = null;
  const insert = (n: TreapNode | null, node: TreapNode): TreapNode => {
    if (!n) return node;
    if (node.key < n.key) n.left = insert(n.left, node);
    else n.right = insert(n.right, node);
    return n;
  };
  const remove = (n: TreapNode | null, key: number): TreapNode | null => {
    if (!n) return null;
    if (key < n.key) n.left = remove(n.left, key);
    else if (key > n.key) n.right = remove(n.right, key);
    else {
      if (!n.left) return n.right;
      if (!n.right) return n.left;
      let next = n.right;
      while (next.left) next = next.left;
      n.key = next.key;
      n.right = remove(n.right, next.key);
    }
    return n;
  };
  for (const op of ops) root = op.kind === 'insert' ? insert(root, { key: op.key, priority: 0, left: null, right: null }) : remove(root, op.key);
  return levelsOf(root);
}

export function solveTreap(ops: TreapOp[]): TreapResult {
  let root: TreapNode | null = null;
  let rotations = 0;
  const frames: TreapFrame[] = [];
  const show = (op: string, focus: number | null, note: string, rotation: 'left' | 'right' | null = null) => frames.push({ op, spots: treapSpots(root), focus, rotation, note });
  /** Nodes from the root down to a key. */
  const path = (key: number): TreapNode[] => {
    const out: TreapNode[] = [];
    let n = root;
    while (n) {
      out.push(n);
      if (n.key === key) break;
      n = key < n.key ? n.left : n.right;
    }
    return out;
  };
  const hang = (parent: TreapNode | undefined, was: TreapNode, now: TreapNode | null) => {
    if (!parent) root = now;
    else if (parent.left === was) parent.left = now;
    else parent.right = now;
  };
  for (const op of ops) {
    const { key } = op;
    if (op.kind === 'insert') {
      const name = `Insert ${key}:${op.priority}`;
      const node: TreapNode = { key, priority: op.priority, left: null, right: null };
      const parent = path(key).at(-1);
      if (!parent) root = node;
      else if (key < parent.key) parent.left = node;
      else parent.right = node;
      show(name, key, parent ? `${name}: search as in any search tree and hang it below ${parent.key}.${parent.priority > op.priority ? ` Its priority ${op.priority} is below ${parent.priority}, so it stays.` : ''}` : `${name}: the tree is empty, so it is the root.`);
      for (;;) {
        const way = path(key);
        const above = way.at(-2);
        if (!above || above.priority > op.priority) break;
        const side = above.left === node ? 'left' : 'right';
        hang(way.at(-3), above, lift(above, side));
        rotations++;
        const turn = side === 'left' ? 'right' : 'left';
        show(name, key, `Priority ${op.priority} beats ${above.priority}, so rotate ${turn}: ${key} moves above ${above.key}.`, turn);
      }
    } else {
      const name = `Delete ${key}`;
      const node = path(key).at(-1)!;
      show(name, key, node.left || node.right ? `${name}: turn it down until it has no children.` : `${name}: it has no children, so it can go at once.`);
      while (node.left || node.right) {
        const side: 'left' | 'right' = !node.right || (node.left !== null && node.left.priority > node.right.priority) ? 'left' : 'right';
        const up = node[side]!;
        const both = node.left !== null && node.right !== null;
        const parent = path(key).at(-2);
        hang(parent, node, lift(node, side));
        rotations++;
        const turn = side === 'left' ? 'right' : 'left';
        show(name, key, `${up.key} ${both ? 'has the higher priority of the two children' : 'is the only child'}, so rotate ${turn}: ${up.key} moves above ${key}.`, turn);
      }
      hang(path(key).at(-2), node, null);
      show(name, null, `${key} is a leaf now. Remove it.`);
    }
  }
  const size = treapSpots(root).length;
  const levels = levelsOf(root);
  const top = root as TreapNode | null;
  const turns = `${rotations} ${rotations === 1 ? 'rotation' : 'rotations'}`;
  return {
    ops,
    frames,
    root,
    size,
    levels,
    rotations,
    plainLevels: plainTree(ops),
    answer: top ? `${size} ${size === 1 ? 'key' : 'keys'} on ${levels} ${levels === 1 ? 'level' : 'levels'} after ${turns}. The root is ${top.key}, with the highest priority, ${top.priority}.` : `The tree is empty after ${turns}.`,
  };
}
