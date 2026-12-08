/**
 * Disjoint sets (union-find): a forest stored as a parent array, with union by rank and
 * path compression that can each be switched off. Every find shows the path it climbs and every
 * union shows which root goes under which and why. Deterministic, no AI.
 */

export const DSU_LIMITS = { maxElements: 16, maxOps: 30 } as const;

export type DsuOp = { kind: 'union'; a: number; b: number } | { kind: 'find'; a: number };
export interface DsuOptions {
  byRank: boolean;
  compress: boolean;
}
export interface DsuStep {
  op: DsuOp;
  /** "union(1, 2)" or "find(3)". */
  text: string;
  lines: string[];
  parent: number[];
  rank: number[];
  /** Number of sets after this operation. */
  sets: number;
}
export interface DsuResult {
  n: number;
  options: DsuOptions;
  steps: DsuStep[];
  parent: number[];
  rank: number[];
  /** Each set as its members in order, sets ordered by smallest member, with its root. */
  groups: { root: number; members: number[] }[];
  /** Longest path from any element to its root, in edges. */
  height: number;
  countLine: string;
}

export function parseDsuOps(text: string, n: number): { ops?: DsuOp[]; error?: string } {
  const parts = text
    .split(/[\n;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (!parts.length) return { error: 'Type the operations, one per line, like union 0 1 or find 3.' };
  if (parts.length > DSU_LIMITS.maxOps) return { error: `Use at most ${DSU_LIMITS.maxOps} operations.` };
  const ops: DsuOp[] = [];
  for (const p of parts) {
    const m = /^(union|unite|merge|u|find|f)?\s*\(?\s*(\d{1,3})(?:\s*[, ]\s*(\d{1,3}))?\s*\)?$/i.exec(p);
    if (!m) return { error: `"${p}" is not an operation. Write union 0 1 or find 3.` };
    const word = (m[1] ?? '').toLowerCase();
    const a = Number(m[2]);
    const b = m[3] === undefined ? undefined : Number(m[3]);
    const isFind = word === 'find' || word === 'f' || (word === '' && b === undefined);
    if (isFind && b !== undefined) return { error: `"${p}": find takes one element, like find 3.` };
    if (!isFind && b === undefined) return { error: `"${p}": union takes two elements, like union 0 1.` };
    for (const x of [a, b]) if (x !== undefined && x >= n) return { error: `"${p}": the elements are 0 to ${n - 1}, so ${x} is not one of them.` };
    ops.push(isFind ? { kind: 'find', a } : { kind: 'union', a, b: b! });
  }
  return { ops };
}

export function runDsu(n: number, ops: DsuOp[], options: DsuOptions): { result?: DsuResult; error?: string } {
  if (!Number.isInteger(n) || n < 2 || n > DSU_LIMITS.maxElements) return { error: `The number of elements must be a whole number from 2 to ${DSU_LIMITS.maxElements}.` };
  const parent = Array.from({ length: n }, (_, i) => i);
  const rank = new Array<number>(n).fill(0);
  let sets = n;
  const climb = (x: number): number[] => {
    const path = [x];
    while (parent[path[path.length - 1]!] !== path[path.length - 1]) path.push(parent[path[path.length - 1]!]!);
    return path;
  };
  const find = (x: number, lines: string[]): number => {
    const path = climb(x);
    const root = path[path.length - 1]!;
    lines.push(path.length === 1 ? `find(${x}): ${x} is its own parent, so it is the root.` : `find(${x}): ${path.join(' → ')}, so the root is ${root}.`);
    if (options.compress) {
      const moved = path.slice(0, -2);
      for (const y of moved) parent[y] = root;
      if (moved.length) lines.push(`Path compression: ${moved.join(', ')} now point${moved.length === 1 ? 's' : ''} straight to ${root}.`);
    }
    return root;
  };
  const steps: DsuStep[] = [];
  for (const op of ops) {
    const lines: string[] = [];
    if (op.kind === 'find') {
      find(op.a, lines);
    } else {
      const ra = find(op.a, lines);
      const rb = op.b === op.a ? ra : find(op.b, lines);
      if (ra === rb) {
        lines.push(`${op.a} and ${op.b} are already in the same set (root ${ra}), so nothing changes.`);
      } else {
        let top = ra;
        let under = rb;
        if (options.byRank) {
          if (rank[ra]! < rank[rb]!) {
            top = rb;
            under = ra;
          }
          if (rank[ra] === rank[rb]) {
            lines.push(`Ranks are equal (${rank[ra]} and ${rank[rb]}): ${under} goes under ${top}, and the rank of ${top} becomes ${rank[top]! + 1}.`);
            rank[top] = rank[top]! + 1;
          } else {
            lines.push(`Rank of ${top} is ${rank[top]} and rank of ${under} is ${rank[under]}: the root of lower rank, ${under}, goes under ${top}. No rank changes.`);
          }
        } else {
          lines.push(`The root of the second, ${under}, goes under the root of the first, ${top}.`);
        }
        parent[under] = top;
        sets -= 1;
      }
    }
    steps.push({ op, text: op.kind === 'find' ? `find(${op.a})` : `union(${op.a}, ${op.b})`, lines, parent: [...parent], rank: [...rank], sets });
  }
  const byRoot = new Map<number, number[]>();
  let height = 0;
  for (let i = 0; i < n; i++) {
    const path = climb(i);
    height = Math.max(height, path.length - 1);
    const root = path[path.length - 1]!;
    byRoot.set(root, [...(byRoot.get(root) ?? []), i]);
  }
  const groups = [...byRoot.entries()].map(([root, members]) => ({ root, members })).sort((x, y) => x.members[0]! - y.members[0]!);
  return {
    result: {
      n,
      options,
      steps,
      parent: [...parent],
      rank: [...rank],
      groups,
      height,
      countLine: `${groups.length} set${groups.length === 1 ? '' : 's'}: ${groups.map((g) => `{${g.members.join(', ')}}`).join(' ')}. The tallest tree has height ${height}.`,
    },
  };
}
