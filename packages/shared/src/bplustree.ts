/**
 * B+ tree insertion with every split. "Order m" means at most m children and m − 1 keys in a node
 * (as in the B-tree lab). All keys live in the leaves, which are chained left to right for range
 * queries; internal keys are only signposts. When a leaf overflows (m keys) it splits and the first
 * key of the new right leaf is COPIED up. When an internal node overflows its middle key is MOVED
 * up. Which half gets the extra key varies between books, so it is a choice ('left' is the usual
 * Korth convention: ⌈m/2⌉ keys stay in a split leaf). Deterministic, no AI.
 */

import { BTREE_LIMITS, parseBKeys } from './btree';

export type BPlusBias = 'left' | 'right';

export interface BPlusInput {
  keys: number[];
  order: number;
  bias: BPlusBias;
}

export interface BPlusStep {
  key: number;
  notes: string[];
  /** The tree after this key, one array of nodes per level (each node is its keys); the last level is the leaves. */
  levels: number[][][];
  leafSplits: number;
  internalSplits: number;
}

export interface BPlusResult {
  input: BPlusInput;
  maxKeys: number;
  steps: BPlusStep[];
  levels: number[][][];
  height: number;
  nodes: number;
  leaves: number;
  leafSplits: number;
  internalSplits: number;
  lines: string[];
  answer: string;
}

interface Node {
  keys: number[];
  children: Node[];
}

export function parseBPlus(keys: string, order: number, bias: BPlusBias): { values?: BPlusInput; error?: string } {
  const p = parseBKeys(keys);
  if (p.error) return { error: p.error };
  if (!Number.isInteger(order) || order < BTREE_LIMITS.minOrder || order > BTREE_LIMITS.maxOrder) return { error: `The order must be a whole number from ${BTREE_LIMITS.minOrder} to ${BTREE_LIMITS.maxOrder}.` };
  return { values: { keys: p.keys!, order, bias } };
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

/** The leaves of a levels array, left to right: the leaf chain. */
export const bplusLeafChain = (levels: number[][][]) => levels[levels.length - 1]!.map(show).join(' → ');

export function solveBPlus(input: BPlusInput): BPlusResult {
  const { order: m, bias } = input;
  const maxKeys = m - 1;
  // A split leaf holds m keys: the left keeps ⌈m/2⌉ (bias left) or ⌊m/2⌋.
  const leafLeft = bias === 'left' ? Math.ceil(m / 2) : Math.floor(m / 2);
  // A split internal node holds m keys: L stay left, key L moves up, m − 1 − L go right.
  const innerLeft = bias === 'left' ? Math.ceil((m - 1) / 2) : Math.floor((m - 1) / 2);
  let root: Node = { keys: [], children: [] };
  let leafSplits = 0;
  let internalSplits = 0;
  const steps: BPlusStep[] = [];

  for (const key of input.keys) {
    const notes: string[] = [];
    const path: Node[] = [root];
    const turns: string[] = [];
    while (path[path.length - 1]!.children.length) {
      const n = path[path.length - 1]!;
      // Keys equal to a separator live in the right subtree (the separator was copied from there).
      const i = n.keys.filter((k) => k <= key).length;
      turns.push(i === 0 ? `${key} < ${n.keys[0]}` : i === n.keys.length ? `${key} ≥ ${n.keys[i - 1]}` : `${n.keys[i - 1]} ≤ ${key} < ${n.keys[i]}`);
      path.push(n.children[i]!);
    }
    const leaf = path[path.length - 1]!;
    leaf.keys.push(key);
    leaf.keys.sort((a, b) => a - b);
    notes.push(path.length > 1 ? `Insert ${key}: ${turns.join(', then ')}, so it goes to the leaf, now ${show(leaf.keys)}.` : `Insert ${key} into the root leaf: ${show(leaf.keys)}.`);
    for (let depth = path.length - 1; depth >= 0; depth--) {
      const n = path[depth]!;
      if (n.keys.length <= maxKeys) {
        if (depth === path.length - 1) notes.push(`${n.keys.length} key${n.keys.length === 1 ? '' : 's'} ≤ ${maxKeys}: no split.`);
        break;
      }
      const isLeaf = n.children.length === 0;
      const before = show(n.keys);
      let up: number;
      let left: Node;
      let right: Node;
      if (isLeaf) {
        leafSplits++;
        left = { keys: n.keys.slice(0, leafLeft), children: [] };
        right = { keys: n.keys.slice(leafLeft), children: [] };
        up = right.keys[0]!;
      } else {
        internalSplits++;
        up = n.keys[innerLeft]!;
        left = { keys: n.keys.slice(0, innerLeft), children: n.children.slice(0, innerLeft + 1) };
        right = { keys: n.keys.slice(innerLeft + 1), children: n.children.slice(innerLeft + 1) };
      }
      const how = isLeaf ? `leaf ${before} has ${n.keys.length} keys, more than ${maxKeys}: split into ${show(left.keys)} → ${show(right.keys)} and COPY ${up} up` : `internal node ${before} has ${n.keys.length} keys: split into ${show(left.keys)} and ${show(right.keys)} and MOVE ${up} up`;
      if (depth === 0) {
        root = { keys: [up], children: [left, right] };
        notes.push(`The ${how} into a new root [${up}]. The tree grows one level.`);
      } else {
        const parent = path[depth - 1]!;
        const at = parent.children.indexOf(n);
        parent.keys.splice(at, 0, up);
        parent.children.splice(at, 1, left, right);
        notes.push(`The ${how} into the parent, now ${show(parent.keys)}.`);
      }
    }
    steps.push({ key, notes, levels: levelsOf(root), leafSplits, internalSplits });
  }
  const levels = levelsOf(root);
  const leaves = levels[levels.length - 1]!.length;
  const nodes = levels.reduce((a, r) => a + r.length, 0);
  const lines = [
    `Order ${m}: at most ${m} children and ${maxKeys} keys per node; a split leaf keeps ${leafLeft} and a split internal node keeps ${innerLeft} on the left`,
    ...levels.map((row, i) => `${i === levels.length - 1 ? 'Leaves' : i === 0 ? 'Root' : `Level ${i + 1}`}: ${row.map(show).join('  ')}`),
    `Leaf chain: ${bplusLeafChain(levels)}`,
    `${leafSplits} leaf split${leafSplits === 1 ? '' : 's'} (a key copied up) and ${internalSplits} internal split${internalSplits === 1 ? '' : 's'} (a key moved up)`,
  ];
  const n = input.keys.length;
  const answer = levels.length === 1 ? `Height 1: one leaf, the root, holds the ${n === 1 ? "1 key" : `${n} keys`}; no splits yet.` : `Height ${levels.length} with ${nodes} node${nodes === 1 ? '' : 's'}, ${leaves} of them leaves holding all ${input.keys.length} keys; ${leafSplits + internalSplits} split${leafSplits + internalSplits === 1 ? '' : 's'} (${leafSplits} leaf, ${internalSplits} internal).`;
  return { input, maxKeys, steps, levels, height: levels.length, nodes, leaves, leafSplits, internalSplits, lines, answer };
}
