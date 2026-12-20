/**
 * Optimal binary search tree by dynamic programming, in the Horowitz–Sahni form taught in
 * design and analysis of algorithms: keys a1 < … < an searched with weights p1…pn and the
 * gaps E0…En (unsuccessful searches) with weights q0…qn.
 *   w(i, i) = q_i,  c(i, i) = 0,
 *   w(i, j) = w(i, j − 1) + p_j + q_j,
 *   c(i, j) = min over i < k ≤ j of c(i, k − 1) + c(k, j), plus w(i, j); r(i, j) = the best k
 * (the smallest on a tie). c(0, n) = Σ p_i·level(a_i) + Σ q_i·(level(E_i) − 1), root at level 1,
 * which is the expected number of comparisons times w(0, n). Deterministic, no AI.
 */

export const OPTBST_LIMITS = { maxKeys: 8 } as const;

export interface OptBstInput {
  keys: string[];
  p: number[];
  q: number[];
}

export interface OptBstCell {
  i: number;
  j: number;
  w: number;
  c: number;
  r: number;
  /** Each candidate root k with c(i, k − 1) + c(k, j). */
  tries: { k: number; sum: number }[];
}

export interface OptBstNode {
  key: number;
  depth: number;
  left?: OptBstNode;
  right?: OptBstNode;
  /** Gap indices hanging off this node when a child is empty. */
  leftGap?: number;
  rightGap?: number;
}

export interface OptBstResult {
  input: OptBstInput;
  n: number;
  /** cells[i][j] for 0 ≤ i ≤ j ≤ n. */
  cells: OptBstCell[][];
  /** Diagonals j − i = 0…n for the stepper. */
  diagonals: OptBstCell[][];
  tree: OptBstNode;
  cost: number;
  weight: number;
  average: number;
  levels: number[];
  gapLevels: number[];
  answer: string;
}

const fmt = (n: number) => {
  const s = Number(n.toPrecision(4)).toString();
  return s.startsWith('-') ? `−${s.slice(1)}` : s;
};

const num = (t: string): number | null => {
  const s = t.trim().replace(/−/g, '-');
  if (!/^-?(\d+\.?\d*|\.\d+)$/.test(s)) return null;
  return Number(s);
};

const splitList = (text: string) =>
  text
    .split(/[,;\s]+/)
    .map((x) => x.trim())
    .filter(Boolean);

export function parseOptBst(keysText: string, pText: string, qText: string): { values?: OptBstInput; error?: string } {
  const keys = keysText
    .split(/[,;]+/)
    .map((x) => x.trim())
    .filter(Boolean);
  if (!keys.length || keys.length > OPTBST_LIMITS.maxKeys) return { error: `Type 1 to ${OPTBST_LIMITS.maxKeys} keys separated by commas, in increasing order.` };
  const numeric = keys.every((k) => num(k) !== null);
  for (let i = 0; i < keys.length; i++) {
    for (let j = 0; j < i; j++) if (keys[j]!.toLowerCase() === keys[i]!.toLowerCase()) return { error: `Key "${keys[i]}" appears twice.` };
  }
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1]!;
    const b = keys[i]!;
    const ok = numeric ? num(a)! < num(b)! : a.toLowerCase() < b.toLowerCase();
    if (!ok) return { error: `Keys must be in increasing order: "${b}" should come before "${a}".` };
  }
  const n = keys.length;
  const readNums = (parts: string[]): { v?: number[]; error?: string } => {
    const v: number[] = [];
    for (const t of parts) {
      const x = num(t);
      if (x === null) return { error: `"${t}" is not a number. Use frequencies or probabilities such as 3 or 0.25.` };
      if (x < 0) return { error: 'Probabilities and frequencies cannot be negative.' };
      v.push(x);
    }
    return { v };
  };
  const pParts = splitList(pText);
  if (pParts.length !== n) return { error: `Give one success weight p for each of the ${n} keys; this has ${pParts.length}.` };
  const p = readNums(pParts);
  if (p.error) return { error: p.error };
  const qParts = splitList(qText);
  if (qParts.length && qParts.length !== n + 1) return { error: `Give ${n + 1} failure weights q (one for each gap, from before the first key to after the last) or leave them blank; this has ${qParts.length}.` };
  const q = qParts.length ? readNums(qParts) : { v: Array(n + 1).fill(0) as number[] };
  if (q.error) return { error: q.error };
  if ([...p.v!, ...q.v!].every((x) => x === 0)) return { error: 'At least one p or q must be above zero.' };
  return { values: { keys, p: p.v!, q: q.v! } };
}

/** Round away floating-point dust so ties are found reliably. */
const clean = (x: number) => Math.round(x * 1e9) / 1e9;

export function solveOptBst(input: OptBstInput): OptBstResult {
  const { keys, p, q } = input;
  const n = keys.length;
  const cells: OptBstCell[][] = Array.from({ length: n + 1 }, () => []);
  for (let i = 0; i <= n; i++) cells[i]![i] = { i, j: i, w: q[i]!, c: 0, r: 0, tries: [] };
  for (let d = 1; d <= n; d++) {
    for (let i = 0; i + d <= n; i++) {
      const j = i + d;
      const w = clean(cells[i]![j - 1]!.w + p[j - 1]! + q[j]!);
      const tries: { k: number; sum: number }[] = [];
      let best = Infinity;
      let r = i + 1;
      for (let k = i + 1; k <= j; k++) {
        const sum = clean(cells[i]![k - 1]!.c + cells[k]![j]!.c);
        tries.push({ k, sum });
        if (sum < best - 1e-9) {
          best = sum;
          r = k;
        }
      }
      cells[i]![j] = { i, j, w, c: clean(best + w), r, tries };
    }
  }
  const levels: number[] = Array(n).fill(0);
  const gapLevels: number[] = Array(n + 1).fill(0);
  const build = (i: number, j: number, depth: number): OptBstNode | undefined => {
    if (i === j) {
      gapLevels[i] = depth;
      return undefined;
    }
    const k = cells[i]![j]!.r;
    levels[k - 1] = depth;
    const node: OptBstNode = { key: k, depth };
    node.left = build(i, k - 1, depth + 1);
    if (!node.left) node.leftGap = i;
    node.right = build(k, j, depth + 1);
    if (!node.right) node.rightGap = k;
    return node;
  };
  const tree = build(0, n, 1)!;
  const top = cells[0]![n]!;
  const cost = top.c;
  const weight = top.w;
  const average = weight > 0 ? cost / weight : 0;
  const diagonals = Array.from({ length: n + 1 }, (_, d) => Array.from({ length: n + 1 - d }, (__, i) => cells[i]![i + d]!));
  const answer = `The optimal tree has root ${keys[tree.key - 1]} with cost c(0, ${n}) = ${fmt(cost)} and total weight w(0, ${n}) = ${fmt(weight)}, so a search makes ${fmt(average)} comparisons on average.`;
  return { input, n, cells, diagonals, tree, cost, weight, average, levels, gapLevels, answer };
}

/** The cost of any tree given as the level of every key and gap, for checking. */
export function optBstCostOf(p: number[], q: number[], levels: number[], gapLevels: number[]): number {
  let s = 0;
  p.forEach((x, i) => (s += x * levels[i]!));
  q.forEach((x, i) => (s += x * (gapLevels[i]! - 1)));
  return clean(s);
}

/** The worked line for one cell, as the stepper shows it. */
export function optBstCellText(cell: OptBstCell, keys: string[]): string {
  if (cell.i === cell.j) return `w(${cell.i}, ${cell.i}) = q${cell.i} = ${fmt(cell.w)}, c = 0.`;
  const tries = cell.tries.map((t) => `${keys[t.k - 1]} ${fmt(t.sum)}`).join(', ');
  return `(${cell.i}, ${cell.j}): w = ${fmt(cell.w)}; roots ${tries}; c = ${fmt(cell.c - cell.w)} + ${fmt(cell.w)} = ${fmt(cell.c)}, r = ${keys[cell.r - 1]}.`;
}
