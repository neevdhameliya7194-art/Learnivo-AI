/**
 * Merkle trees for replica repair (anti-entropy), as used by replicated databases. Each replica
 * hashes its blocks (leaves), then hashes pairs of hashes up to one root. Two replicas compare
 * roots first; only where two hashes differ do they compare the two children, so equal subtrees
 * are skipped. The blocks whose leaf hashes differ are the ones to repair.
 *
 * The hash is a toy 16-bit hash (32-bit FNV-1a folded to 16 bits, shown as 4 hex digits) so the
 * values fit on a phone; real systems use SHA-256. With 16 bits two different blocks can collide,
 * and the lab reports it when that hides a difference. Leaf hash = H(block); parent = H(left + right)
 * of the two hex strings. Deterministic, no AI.
 */

export const MERKLE_LIMITS = { sizes: [2, 4, 8, 16], maxLen: 20 } as const;

export interface MerkleInput {
  a: string[];
  b: string[];
  /** 1-based block whose audit path (Merkle proof) is shown, for replica A. */
  leaf: number;
}

export interface MerkleNode {
  /** Level 0 = leaves; the root is at level log2(n). */
  level: number;
  /** 0-based position within the level. */
  pos: number;
  /** 1-based first and last block under this node. */
  from: number;
  to: number;
  label: string;
  hashA: string;
  hashB: string;
}

export interface MerkleStep {
  node: MerkleNode;
  equal: boolean;
  note: string;
}

export interface MerkleProofItem {
  level: number;
  side: 'left' | 'right';
  label: string;
  hash: string;
  /** Hash of the path node after combining with this sibling. */
  combined: string;
}

export interface MerkleResult {
  input: MerkleInput;
  n: number;
  depth: number;
  /** levels[0] = leaves ... levels[depth] = [root]. */
  levels: MerkleNode[][];
  steps: MerkleStep[];
  /** Blocks (1-based) found to differ by the comparison. */
  found: number[];
  /** Blocks whose contents really differ. */
  actual: number[];
  comparisons: number;
  proof: MerkleProofItem[];
  proofOk: boolean;
  answer: string;
}

export function merkleHash(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  const folded = ((h >>> 16) ^ (h & 0xffff)) & 0xffff;
  return folded.toString(16).padStart(4, '0');
}

const label = (from: number, to: number) => (from === to ? `${from}` : `${from}–${to}`);

function split(text: string): string[] {
  return text.split(/[\s,]+/).filter(Boolean);
}

export function parseMerkle(aText: string, bText: string, leafText: string): { values?: MerkleInput; error?: string } {
  const L = MERKLE_LIMITS;
  const a = split(aText);
  const b = split(bText);
  if (!a.length) return { error: 'Type the blocks of replica A, separated by spaces, such as ana bob cy dev.' };
  if (!b.length) return { error: 'Type the blocks of replica B, separated by spaces.' };
  for (const t of [...a, ...b]) if (t.length > L.maxLen) return { error: `"${t.slice(0, 12)}…" is too long; keep each block to ${L.maxLen} characters.` };
  if (!(L.sizes as readonly number[]).includes(a.length)) return { error: `Replica A has ${a.length} block${a.length === 1 ? '' : 's'}; use 2, 4, 8 or 16 so that the tree is full.` };
  if (b.length !== a.length) return { error: `Replica B has ${b.length} block${b.length === 1 ? '' : 's'} but replica A has ${a.length}; both need the same number.` };
  const leaf = leafText.trim() ? Number(leafText.trim()) : NaN;
  if (!Number.isInteger(leaf) || leaf < 1 || leaf > a.length) return { error: `The block to prove must be a whole number from 1 to ${a.length}.` };
  return { values: { a, b, leaf } };
}

/** Hash comparisons of a top-down Merkle comparison, from the tree shape alone (no collisions). */
export function merkleCompareCount(n: number, diffs: number[]): number {
  const depth = Math.round(Math.log2(n));
  let count = 0;
  const visit = (level: number, pos: number) => {
    count++;
    const size = 2 ** level;
    const from = pos * size + 1;
    const differs = diffs.some((d) => d >= from && d < from + size);
    if (differs && level > 0) {
      visit(level - 1, 2 * pos);
      visit(level - 1, 2 * pos + 1);
    }
  };
  visit(depth, 0);
  return count;
}

export function solveMerkle(input: MerkleInput): MerkleResult {
  const { a, b, leaf } = input;
  const n = a.length;
  const depth = Math.round(Math.log2(n));
  const levels: MerkleNode[][] = [a.map((x, i) => ({ level: 0, pos: i, from: i + 1, to: i + 1, label: label(i + 1, i + 1), hashA: merkleHash(x), hashB: merkleHash(b[i]!) }))];
  for (let l = 1; l <= depth; l++) {
    const below = levels[l - 1]!;
    const row: MerkleNode[] = [];
    for (let p = 0; p < below.length / 2; p++) {
      const L = below[2 * p]!;
      const R = below[2 * p + 1]!;
      row.push({ level: l, pos: p, from: L.from, to: R.to, label: label(L.from, R.to), hashA: merkleHash(L.hashA + R.hashA), hashB: merkleHash(L.hashB + R.hashB) });
    }
    levels.push(row);
  }

  // Top-down comparison, level by level (breadth first).
  const steps: MerkleStep[] = [];
  const found: number[] = [];
  let frontier: MerkleNode[] = [levels[depth]![0]!];
  while (frontier.length) {
    const next: MerkleNode[] = [];
    for (const node of frontier) {
      const equal = node.hashA === node.hashB;
      const where = node.level === depth ? 'Root' : node.level === 0 ? `Block ${node.label}` : `Node ${node.label}`;
      let note: string;
      if (equal) {
        note = `${where}: A ${node.hashA}, B ${node.hashB}, equal. ${node.level === 0 ? 'This block is in sync.' : `Skip blocks ${node.label}: nothing below can differ (unless two hashes collide).`}`;
      } else if (node.level === 0) {
        found.push(node.from);
        note = `${where}: A ${node.hashA}, B ${node.hashB}, different. Block ${node.label} must be repaired (A has "${a[node.from - 1]}", B has "${b[node.from - 1]}").`;
      } else {
        const kids = levels[node.level - 1]!;
        next.push(kids[2 * node.pos]!, kids[2 * node.pos + 1]!);
        note = `${where}: A ${node.hashA}, B ${node.hashB}, different. Something in blocks ${node.label} differs, so compare its two children ${kids[2 * node.pos]!.label} and ${kids[2 * node.pos + 1]!.label}.`;
      }
      steps.push({ node, equal, note });
    }
    frontier = next;
  }
  found.sort((x, y) => x - y);
  const actual = a.map((x, i) => (x !== b[i] ? i + 1 : 0)).filter(Boolean);

  // Audit path for block `leaf` in replica A.
  const proof: MerkleProofItem[] = [];
  let pos = leaf - 1;
  let cur = levels[0]![pos]!.hashA;
  for (let l = 0; l < depth; l++) {
    const sib = levels[l]![pos ^ 1]!;
    const side = pos % 2 === 0 ? 'right' : 'left';
    cur = side === 'right' ? merkleHash(cur + sib.hashA) : merkleHash(sib.hashA + cur);
    proof.push({ level: l, side, label: sib.label, hash: sib.hashA, combined: cur });
    pos = Math.floor(pos / 2);
  }
  const proofOk = cur === levels[depth]![0]!.hashA;

  const comparisons = steps.length;
  const list = (xs: number[]) => (xs.length === 1 ? `${xs[0]}` : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
  let answer: string;
  if (!found.length && !actual.length) answer = `The roots match (${levels[depth]![0]!.hashA}): all ${n} blocks are in sync after 1 hash comparison.`;
  else if (found.length) answer = `${found.length === 1 ? 'Block' : 'Blocks'} ${list(found)} ${found.length === 1 ? 'differs' : 'differ'}: ${found.length} of ${n} to repair, found with ${comparisons} hash comparisons (comparing every block would take ${n}).`;
  else answer = `The roots match, but ${actual.length === 1 ? 'block' : 'blocks'} ${list(actual)} really ${actual.length === 1 ? 'differs' : 'differ'}: a hash collision hid ${actual.length === 1 ? 'it' : 'them'}. Real systems use 256-bit hashes so this practically never happens.`;
  if (found.length && actual.length !== found.length) answer += ` A hash collision hid block${actual.length - found.length === 1 ? '' : 's'} ${list(actual.filter((x) => !found.includes(x)))}.`;
  return { input, n, depth, levels, steps, found, actual, comparisons, proof, proofOk, answer };
}
