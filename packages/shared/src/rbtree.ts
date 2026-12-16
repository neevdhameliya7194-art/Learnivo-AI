/**
 * Red–black tree insertion, key by key, with the fix-up cases of Cormen et al.: a new key goes in
 * as a red leaf; while its parent is red, a red uncle means recolour (parent and uncle black,
 * grandparent red, move up), and a black uncle means one or two rotations with a recolour.
 * The root is always made black. Duplicates are skipped. Deterministic, no AI.
 */

export const RBTREE_LIMITS = { maxKeys: 20, maxValue: 999 } as const;

export interface RbNode {
  key: number;
  red: boolean;
  left: RbNode | null;
  right: RbNode | null;
}

export interface RbStep {
  key: number;
  /** The fix-up actions, in order. */
  events: string[];
  rotations: number;
  recolours: number;
  tree: RbNode | null;
  note: string;
}

export interface RbResult {
  input: { keys: number[] };
  steps: RbStep[];
  height: number;
  blackHeight: number;
  rotations: number;
  reds: number;
  answer: string;
}

export function parseRbTree(text: string): { values?: { keys: number[] }; error?: string } {
  const parts = text.split(/[\s,;]+/).filter(Boolean);
  if (!parts.length) return { error: 'Type the keys to insert, such as 10 20 30 15 25.' };
  if (parts.length > RBTREE_LIMITS.maxKeys) return { error: `Insert at most ${RBTREE_LIMITS.maxKeys} keys.` };
  const keys: number[] = [];
  for (const p of parts) {
    const v = Number(p.replace(/[−–]/g, '-'));
    if (!Number.isInteger(v)) return { error: `"${p}" is not a whole number.` };
    if (Math.abs(v) > RBTREE_LIMITS.maxValue) return { error: `Keep keys from −${RBTREE_LIMITS.maxValue} to ${RBTREE_LIMITS.maxValue}.` };
    keys.push(v);
  }
  return { values: { keys } };
}

interface Mut {
  key: number;
  red: boolean;
  left: Mut | null;
  right: Mut | null;
  parent: Mut | null;
}

const snap = (n: Mut | null): RbNode | null => (n ? { key: n.key, red: n.red, left: snap(n.left), right: snap(n.right) } : null);
const show = (k: number) => (k < 0 ? `−${-k}` : String(k));

export function rbHeight(n: RbNode | null): number {
  return n ? 1 + Math.max(rbHeight(n.left), rbHeight(n.right)) : 0;
}

/** Black nodes on any path from n down to a leaf (not counting n's NIL leaves); −1 if paths differ. */
export function rbBlackHeight(n: RbNode | null): number {
  if (!n) return 0;
  const l = rbBlackHeight(n.left);
  const r = rbBlackHeight(n.right);
  if (l < 0 || r < 0 || l !== r) return -1;
  return l + (n.red ? 0 : 1);
}

export function solveRbTree(input: { keys: number[] }): RbResult {
  let root: Mut | null = null;
  const steps: RbStep[] = [];
  let totalRot = 0;
  const rotate = (x: Mut, dir: 'left' | 'right') => {
    const y = (dir === 'left' ? x.right : x.left)!;
    if (dir === 'left') {
      x.right = y.left;
      if (y.left) y.left.parent = x;
    } else {
      x.left = y.right;
      if (y.right) y.right.parent = x;
    }
    y.parent = x.parent;
    if (!x.parent) root = y;
    else if (x === x.parent.left) x.parent.left = y;
    else x.parent.right = y;
    if (dir === 'left') y.left = x;
    else y.right = x;
    x.parent = y;
  };
  for (const key of input.keys) {
    const events: string[] = [];
    let rotations = 0;
    let recolours = 0;
    // Plain BST insert.
    let p: Mut | null = null;
    let cur = root as Mut | null;
    let dup = false;
    while (cur) {
      p = cur;
      if (key === cur.key) {
        dup = true;
        break;
      }
      cur = key < cur.key ? cur.left : cur.right;
    }
    if (dup) {
      steps.push({ key, events: [], rotations: 0, recolours: 0, tree: snap(root), note: `${show(key)} is already in the tree, so it is skipped.` });
      continue;
    }
    let z: Mut = { key, red: true, left: null, right: null, parent: p };
    if (!p) root = z;
    else if (key < p.key) p.left = z;
    else p.right = z;
    events.push(p ? `Insert ${show(key)} as a red leaf, the ${key < p.key ? 'left' : 'right'} child of ${show(p.key)}.` : `Insert ${show(key)} as the root.`);
    if (p && !p.red) events.push(`Its parent ${show(p.key)} is black, so nothing else changes.`);
    while (z.parent && z.parent.red) {
      const par: Mut = z.parent;
      const gp = par.parent!;
      const parIsLeft = par === gp.left;
      const uncle = parIsLeft ? gp.right : gp.left;
      if (uncle && uncle.red) {
        par.red = false;
        uncle.red = false;
        gp.red = true;
        recolours += 3;
        events.push(`Red ${show(z.key)} under red ${show(par.key)}, and the uncle ${show(uncle.key)} is red: recolour ${show(par.key)} and ${show(uncle.key)} black and ${show(gp.key)} red, then check ${show(gp.key)}.`);
        z = gp;
        continue;
      }
      const uncleText = uncle ? `the uncle ${show(uncle.key)} is black` : 'the uncle is a black NIL';
      const zIsInner = parIsLeft ? z === par.right : z === par.left;
      if (zIsInner) {
        rotate(par, parIsLeft ? 'left' : 'right');
        rotations++;
        events.push(`Red ${show(z.key)} under red ${show(par.key)}, ${uncleText}, and ${show(z.key)} is an inner child: rotate ${parIsLeft ? 'left' : 'right'} at ${show(par.key)} to make it an outer child.`);
        z = par;
      }
      const p2 = z.parent!;
      const g2 = p2.parent!;
      p2.red = false;
      g2.red = true;
      recolours += 2;
      rotate(g2, parIsLeft ? 'right' : 'left');
      rotations++;
      events.push(`${zIsInner ? `Now ${show(z.key)} is` : `Red ${show(z.key)} under red ${show(p2.key)}, ${uncleText}, and ${show(z.key)} is`} an outer child: colour ${show(p2.key)} black and ${show(g2.key)} red, and rotate ${parIsLeft ? 'right' : 'left'} at ${show(g2.key)}.`);
      break;
    }
    const r = root as Mut | null;
    if (r && r.red) {
      r.red = false;
      recolours++;
      events.push(`The root ${show(r.key)} is red: colour it black.`);
    }
    totalRot += rotations;
    steps.push({ key, events, rotations, recolours, tree: snap(root), note: events.join(' ') });
  }
  const tree = snap(root);
  const count = (n: RbNode | null): number => (n ? (n.red ? 1 : 0) + count(n.left) + count(n.right) : 0);
  const size = (n: RbNode | null): number => (n ? 1 + size(n.left) + size(n.right) : 0);
  const height = rbHeight(tree);
  const blackHeight = rbBlackHeight(tree);
  const reds = count(tree);
  const n = size(tree);
  return {
    input,
    steps,
    height,
    blackHeight,
    rotations: totalRot,
    reds,
    answer: `${n} key${n === 1 ? '' : 's'} in the tree, root ${tree ? show(tree.key) : 'none'}: height ${height}, black height ${blackHeight}, ${reds} red node${reds === 1 ? '' : 's'}, ${totalRot} rotation${totalRot === 1 ? '' : 's'} in all.`,
  };
}
