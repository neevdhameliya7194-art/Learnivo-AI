/**
 * Splay trees, bottom-up. Every access moves the node it reaches to the root by rotations:
 *   zig      — the parent is the root: one rotation;
 *   zig-zig  — node and parent are both left (or both right) children: rotate the parent over the
 *              grandparent first, then the node over the parent;
 *   zig-zag  — one left and one right: rotate the node over the parent, then over the grandparent.
 * Insert splays the new node, find splays the node found (or the last node reached), and delete
 * splays the key to the root, removes it and joins the two subtrees by splaying the largest key of
 * the left one. The potential Φ = Σ log₂(size of each subtree) shows the amortised cost.
 * Deterministic, no AI.
 */

export const SPLAY_LIMITS = { maxOps: 16, maxKey: 999, maxKeys: 15 } as const;

export type SplayOpKind = 'insert' | 'find' | 'delete';

export interface SplayOp {
  kind: SplayOpKind;
  key: number;
}

export interface SplayTreeNode {
  key: number;
  left: SplayTreeNode | null;
  right: SplayTreeNode | null;
}

export type SplayStepKind = 'insert' | 'zig' | 'zig-zig' | 'zig-zag' | 'found' | 'missing' | 'remove' | 'join';

export interface SplayStep {
  /** Index of the operation this step belongs to. */
  op: number;
  kind: SplayStepKind;
  /** The node being moved up (or inserted, found or removed). */
  key: number | null;
  tree: SplayTreeNode | null;
  note: string;
}

export interface SplayOpSummary {
  op: SplayOp;
  rotations: number;
  /** Φ after the operation. */
  potential: number;
  /** Rotations + ΔΦ. */
  amortised: number;
  root: number | null;
}

export interface SplayResult {
  ops: SplayOp[];
  steps: SplayStep[];
  summaries: SplayOpSummary[];
  tree: SplayTreeNode | null;
  keys: number[];
  /** Number of levels (0 for an empty tree). */
  levels: number;
  counts: Record<'zig' | 'zig-zig' | 'zig-zag', number>;
  rotations: number;
  answer: string;
}

export const SPLAY_EXAMPLES = [
  { label: 'Insert 1 to 7, find 1', text: 'insert 1 2 3 4 5 6 7\nfind 1' },
  { label: 'Zig-zag', text: 'insert 50 30 70 40\nfind 30\nfind 40' },
  { label: 'Delete', text: 'insert 10 20 30 40 50\ndelete 30\nfind 25' },
  { label: 'Mixed', text: 'insert 8 4 12 2 6 10 14\nfind 6\ndelete 8\ninsert 9' },
] as const;

export const showSplayKey = (k: number) => (k < 0 ? `−${-k}` : String(k));

/** Lines of "insert 1 2 3", "find 4", "delete 5"; bare numbers are inserts. */
export function parseSplay(text: string): { values?: SplayOp[]; error?: string } {
  const ops: SplayOp[] = [];
  const lines = text
    .split(/[\n;]+/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return { error: 'Type operations such as insert 10 20 30, find 20 or delete 10, one kind per line.' };
  for (const line of lines) {
    const words = line.split(/[\s,]+/).filter(Boolean);
    let kind: SplayOpKind = 'insert';
    const w0 = words[0]!.toLowerCase();
    if (/^[a-z]/.test(w0)) {
      const k = ({ insert: 'insert', ins: 'insert', i: 'insert', add: 'insert', find: 'find', search: 'find', f: 'find', s: 'find', access: 'find', delete: 'delete', del: 'delete', d: 'delete', remove: 'delete' } as Record<string, SplayOpKind>)[w0];
      if (!k) return { error: `"${words[0]}" is not an operation. Use insert, find or delete.` };
      kind = k;
      words.shift();
      if (!words.length) return { error: `"${line}" needs at least one key after ${w0}.` };
    }
    for (const w of words) {
      const v = Number(w.replace('−', '-'));
      if (!/^[−-]?\d+$/.test(w) || Math.abs(v) > SPLAY_LIMITS.maxKey) return { error: `"${w}" is not a key. Use whole numbers from −${SPLAY_LIMITS.maxKey} to ${SPLAY_LIMITS.maxKey}.` };
      ops.push({ kind, key: v });
    }
  }
  if (ops.length > SPLAY_LIMITS.maxOps) return { error: `Use at most ${SPLAY_LIMITS.maxOps} operations; there are ${ops.length}.` };
  const distinct = new Set(ops.filter((o) => o.kind === 'insert').map((o) => o.key)).size;
  if (distinct > SPLAY_LIMITS.maxKeys) return { error: `Insert at most ${SPLAY_LIMITS.maxKeys} different keys; there are ${distinct}.` };
  return { values: ops };
}

interface Node {
  key: number;
  left: Node | null;
  right: Node | null;
  parent: Node | null;
}

const copy = (n: Node | null): SplayTreeNode | null => (n ? { key: n.key, left: copy(n.left), right: copy(n.right) } : null);
const size = (n: Node | null): number => (n ? 1 + size(n.left) + size(n.right) : 0);
const potentialOf = (n: Node | null): number => (n ? Math.log2(size(n)) + potentialOf(n.left) + potentialOf(n.right) : 0);
const levelsOf = (n: SplayTreeNode | null): number => (n ? 1 + Math.max(levelsOf(n.left), levelsOf(n.right)) : 0);
const inorder = (n: SplayTreeNode | null, out: number[] = []): number[] => {
  if (n) {
    inorder(n.left, out);
    out.push(n.key);
    inorder(n.right, out);
  }
  return out;
};

export const splayLevels = levelsOf;
export const splayInorder = (n: SplayTreeNode | null) => inorder(n);

export function solveSplay(ops: SplayOp[]): SplayResult {
  let root: Node | null = null;
  const steps: SplayStep[] = [];
  const summaries: SplayOpSummary[] = [];
  const counts = { zig: 0, 'zig-zig': 0, 'zig-zag': 0 };
  let opIndex = 0;
  let rotationsThisOp = 0;
  const k = showSplayKey;
  const push = (kind: SplayStepKind, key: number | null, note: string) => steps.push({ op: opIndex, kind, key, tree: copy(root), note });

  /** Moves x above its parent. */
  const rotate = (x: Node) => {
    const p = x.parent!;
    const g = p.parent;
    if (p.left === x) {
      p.left = x.right;
      if (x.right) x.right.parent = p;
      x.right = p;
    } else {
      p.right = x.left;
      if (x.left) x.left.parent = p;
      x.left = p;
    }
    p.parent = x;
    x.parent = g;
    if (!g) root = x;
    else if (g.left === p) g.left = x;
    else g.right = x;
    rotationsThisOp++;
  };

  const splay = (x: Node) => {
    while (x.parent) {
      const p = x.parent;
      const g = p.parent;
      const side = (c: Node, of: Node) => (of.left === c ? 'left' : 'right');
      if (!g) {
        const dir = side(x, p) === 'left' ? 'right' : 'left';
        rotate(x);
        counts.zig++;
        push('zig', x.key, `Zig: ${k(x.key)}'s parent ${k(p.key)} is the root, so rotate ${dir} once. ${k(x.key)} is the root.`);
      } else if (side(x, p) === side(p, g)) {
        const s = side(x, p);
        rotate(p);
        rotate(x);
        counts['zig-zig']++;
        push('zig-zig', x.key, `Zig-zig: ${k(x.key)} and its parent ${k(p.key)} are both ${s} children, so rotate ${k(g.key)} then ${k(p.key)} ${s === 'left' ? 'right' : 'left'}. ${k(x.key)} moves up two levels.`);
      } else {
        const sx = side(x, p);
        const sp = side(p, g);
        rotate(x);
        rotate(x);
        counts['zig-zag']++;
        push('zig-zag', x.key, `Zig-zag: ${k(x.key)} is a ${sx} child of ${k(p.key)}, which is a ${sp} child of ${k(g.key)}, so rotate ${k(x.key)} over ${k(p.key)}, then over ${k(g.key)}. ${k(x.key)} moves up two levels.`);
      }
    }
  };

  /** The node with the key, or the last node reached (null on an empty tree). */
  const search = (key: number): { node: Node | null; last: Node | null } => {
    let n = root;
    let last: Node | null = null;
    while (n) {
      last = n;
      if (key === n.key) return { node: n, last };
      n = key < n.key ? n.left : n.right;
    }
    return { node: null, last };
  };

  for (const [i, op] of ops.entries()) {
    opIndex = i;
    rotationsThisOp = 0;
    const before = potentialOf(root);
    const key = op.key;
    if (op.kind === 'insert') {
      const { node, last } = search(key);
      if (node) {
        push('found', key, `Insert ${k(key)}: it is already in the tree, so it is splayed like a find.`);
        splay(node);
      } else {
        const n: Node = { key, left: null, right: null, parent: last };
        if (!last) root = n;
        else if (key < last.key) last.left = n;
        else last.right = n;
        push('insert', key, last ? `Insert ${k(key)} as the ${key < last.key ? 'left' : 'right'} child of ${k(last.key)}, as in any binary search tree, then splay it to the root.` : `Insert ${k(key)} into the empty tree: it is the root.`);
        splay(n);
      }
    } else {
      const { node, last } = search(key);
      const verb = op.kind === 'find' ? 'Find' : 'Delete';
      if (!last) push('missing', null, `${verb} ${k(key)}: the tree is empty, so there is nothing to do.`);
      else if (!node) {
        push('missing', last.key, `${verb} ${k(key)}: not in the tree. The search stops at ${k(last.key)}, which is splayed instead.`);
        splay(last);
      } else {
        push('found', key, `${verb} ${k(key)}: found${node === root ? ' at the root' : ''}${op.kind === 'delete' ? ', so splay it to the root and then remove it' : ', so splay it to the root'}.`);
        splay(node);
        if (op.kind === 'delete') {
          const L = node.left;
          const R = node.right;
          if (L) L.parent = null;
          if (R) R.parent = null;
          if (!L) {
            root = R;
            push('remove', key, `Remove ${k(key)}. It has no left subtree, so its right subtree is the new tree.`);
          } else {
            root = L;
            let m = L;
            while (m.right) m = m.right;
            push('remove', key, `Remove ${k(key)}, leaving two subtrees. Join them: splay the largest key of the left subtree, ${k(m.key)}, to its root.`);
            splay(m);
            m.right = R;
            if (R) R.parent = m;
            push('join', m.key, `${k(m.key)} now has no right child, so the right subtree${R ? ` (root ${k(R.key)})` : ''} becomes its right child.`);
          }
        }
      }
    }
    const after = potentialOf(root);
    summaries.push({ op, rotations: rotationsThisOp, potential: after, amortised: rotationsThisOp + after - before, root: root ? root.key : null });
  }
  const tree = copy(root);
  const keys = inorder(tree);
  const levels = levelsOf(tree);
  const rotations = summaries.reduce((s, x) => s + x.rotations, 0);
  const parts = (['zig-zig', 'zig-zag', 'zig'] as const).filter((c) => counts[c]).map((c) => `${counts[c]} ${c}`);
  const answer = tree
    ? `After ${ops.length} operation${ops.length === 1 ? '' : 's'} the root is ${k(tree.key)}, with ${keys.length} key${keys.length === 1 ? '' : 's'} on ${levels} level${levels === 1 ? '' : 's'}. ${rotations} rotation${rotations === 1 ? '' : 's'} in all${parts.length ? ` (${parts.join(', ')} step${counts.zig + counts['zig-zig'] + counts['zig-zag'] === 1 ? '' : 's'})` : ''}.`
    : `After ${ops.length} operation${ops.length === 1 ? '' : 's'} the tree is empty. ${rotations} rotation${rotations === 1 ? '' : 's'} in all.`;
  return { ops, steps, summaries, tree, keys, levels, counts, rotations, answer };
}
