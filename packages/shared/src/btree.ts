/**
 * B-tree insertion with every split, and the order of a B-tree or B+ tree node that fits a disk
 * block. Deterministic, no AI. "Order m" means at most m children and m − 1 keys in a node.
 */

export const BTREE_LIMITS = { minOrder: 3, maxOrder: 6, maxKeys: 24, maxKey: 999 } as const;

interface Node {
  keys: number[];
  children: Node[];
}

export interface BTreeStep {
  key: number;
  notes: string[];
  /** The tree after this key, one array of nodes per level; each node is its keys. */
  levels: number[][][];
}

export interface BTreeResult {
  order: number;
  maxKeys: number;
  minKeys: number;
  steps: BTreeStep[];
  levels: number[][][];
  height: number;
  nodes: number;
  splits: number;
}

export function parseBKeys(text: string): { keys?: number[]; error?: string } {
  const parts = text.split(/[\s,;]+/).filter(Boolean);
  if (parts.length === 0) return { error: 'Type the keys to insert, like 10, 20, 5, 6, 12.' };
  if (parts.length > BTREE_LIMITS.maxKeys) return { error: `Use at most ${BTREE_LIMITS.maxKeys} keys.` };
  const keys: number[] = [];
  for (const p of parts) {
    if (!/^\d+$/.test(p) || Number(p) > BTREE_LIMITS.maxKey) return { error: `"${p}" is not a key. Use whole numbers from 0 to ${BTREE_LIMITS.maxKey}.` };
    if (keys.includes(Number(p))) return { error: `${p} is listed twice. Keys in the tree must be different.` };
    keys.push(Number(p));
  }
  return { keys };
}

const show = (keys: number[]) => `[${keys.join(' ')}]`;

function levelsOf(root: Node): number[][][] {
  const out: number[][][] = [];
  let row = [root];
  while (row.length) {
    out.push(row.map((n) => [...n.keys]));
    row = row.flatMap((n) => n.children);
  }
  return out;
}

/** One line per level; nodes of a level are separated by two spaces. */
export const showLevels = (levels: number[][][]) => levels.map((row) => row.map(show).join('  '));

export function btreeInsertAll(keys: number[], order: number): BTreeResult | { error: string } {
  if (!Number.isInteger(order) || order < BTREE_LIMITS.minOrder || order > BTREE_LIMITS.maxOrder) return { error: `The order must be a whole number from ${BTREE_LIMITS.minOrder} to ${BTREE_LIMITS.maxOrder}.` };
  const maxKeys = order - 1;
  const mid = Math.ceil(order / 2) - 1;
  let root: Node = { keys: [], children: [] };
  let splits = 0;
  const steps: BTreeStep[] = [];

  for (const key of keys) {
    const notes: string[] = [];
    // Walk down to the leaf, remembering the path.
    const path: Node[] = [root];
    while (path[path.length - 1]!.children.length) {
      const n = path[path.length - 1]!;
      const i = n.keys.filter((k) => k < key).length;
      path.push(n.children[i]!);
    }
    const leaf = path[path.length - 1]!;
    leaf.keys.push(key);
    leaf.keys.sort((a, b) => a - b);
    notes.push(path.length > 1 ? `${key} goes down to the leaf, which becomes ${show(leaf.keys)}.` : `${key} goes into the root: ${show(leaf.keys)}.`);
    // Split upwards while a node holds too many keys.
    for (let depth = path.length - 1; depth >= 0; depth--) {
      const n = path[depth]!;
      if (n.keys.length <= maxKeys) break;
      splits++;
      const up = n.keys[mid]!;
      const left: Node = { keys: n.keys.slice(0, mid), children: n.children.slice(0, mid + 1) };
      const right: Node = { keys: n.keys.slice(mid + 1), children: n.children.slice(mid + 1) };
      const before = show(n.keys);
      if (depth === 0) {
        root = { keys: [up], children: [left, right] };
        notes.push(`${before} has ${n.keys.length} keys, more than ${maxKeys}: split into ${show(left.keys)} and ${show(right.keys)}, and ${up} becomes a new root. The tree grows one level.`);
      } else {
        const parent = path[depth - 1]!;
        const at = parent.children.indexOf(n);
        parent.keys.splice(at, 0, up);
        parent.children.splice(at, 1, left, right);
        notes.push(`${before} has ${n.keys.length} keys, more than ${maxKeys}: split into ${show(left.keys)} and ${show(right.keys)}, and ${up} moves up into the parent, now ${show(parent.keys)}.`);
      }
    }
    steps.push({ key, notes, levels: levelsOf(root) });
  }
  const levels = levelsOf(root);
  return { order, maxKeys, minKeys: Math.ceil(order / 2) - 1, steps, levels, height: levels.length, nodes: levels.reduce((a, r) => a + r.length, 0), splits };
}

export interface OrderResult {
  answer: string;
  value: number;
  steps: string[];
  notes: string[];
}

/**
 * The largest order that fits a block. Internal node (B-tree or B+ tree): p block pointers and
 * p − 1 keys, plus p − 1 record pointers in a B-tree. B+ leaf: n keys, n record pointers and
 * one pointer to the next leaf. All sizes in bytes.
 */
export function nodeOrder(kind: 'btree' | 'bplus-internal' | 'bplus-leaf', block: number, key: number, blockPtr: number, recordPtr: number): OrderResult | { error: string } {
  for (const [name, v] of [['block size', block], ['key size', key], ['block pointer size', blockPtr], ['record pointer size', recordPtr]] as const)
    if (!Number.isInteger(v) || v < 1 || v > 1_000_000) return { error: `The ${name} must be a whole number of bytes from 1 to 1000000.` };
  if (kind === 'bplus-leaf') {
    const n = Math.floor((block - blockPtr) / (key + recordPtr));
    if (n < 1) return { error: 'The block is too small to hold even one key and its pointers.' };
    return {
      answer: `A leaf holds at most ${n} keys`,
      value: n,
      steps: [
        `A leaf with n keys stores n keys, n record pointers and 1 pointer to the next leaf: n × (${key} + ${recordPtr}) + ${blockPtr} ≤ ${block}.`,
        `n ≤ (${block} − ${blockPtr}) ÷ ${key + recordPtr} = ${p((block - blockPtr) / (key + recordPtr))}, so n = ${n}.`,
        `Space used: ${n} × ${key + recordPtr} + ${blockPtr} = ${n * (key + recordPtr) + blockPtr} of ${block} bytes.`,
      ],
      notes: [],
    };
  }
  const per = kind === 'btree' ? key + recordPtr : key;
  const order = Math.floor((block + per) / (blockPtr + per));
  if (order < 2) return { error: 'The block is too small to hold even one key and its pointers.' };
  return {
    answer: `Order p = ${order} (at most ${order} children and ${order - 1} keys)`,
    value: order,
    steps: [
      kind === 'btree'
        ? `A B-tree node of order p stores p block pointers, p − 1 keys and p − 1 record pointers: p × ${blockPtr} + (p − 1) × (${key} + ${recordPtr}) ≤ ${block}.`
        : `A B+ tree internal node of order p stores p block pointers and p − 1 keys, with no record pointers: p × ${blockPtr} + (p − 1) × ${key} ≤ ${block}.`,
      `p × ${blockPtr + per} ≤ ${block} + ${per}, so p ≤ ${p((block + per) / (blockPtr + per))} and p = ${order}.`,
      `Space used: ${order} × ${blockPtr} + ${order - 1} × ${per} = ${order * blockPtr + (order - 1) * per} of ${block} bytes.`,
    ],
    notes: kind === 'btree' ? ['This is the largest order that fits. Some books then take one less, to leave room for a key count or a parent pointer in the node.'] : ['Internal nodes of a B+ tree carry no record pointers, so they fit more children than a B-tree node in the same block: a shorter tree.'],
  };
}

const p = (v: number) => String(Number(v.toFixed(2)));
