/**
 * Minimax with alpha-beta pruning on a complete game tree: every internal node has the same
 * number of children, MAX moves at the root, and the leaves hold the scores for MAX.
 * Children are searched left to right. Deterministic, no AI.
 */

export const ALPHABETA_LIMITS = { minBranch: 2, maxBranch: 4, minDepth: 1, maxDepth: 4, maxLeaves: 81 } as const;

export interface AlphaBetaInput {
  branching: number;
  depth: number;
  leaves: number[];
}

export interface AbNode {
  /** Path label: "root", "1", "2.1", … */
  id: string;
  depth: number;
  max: boolean;
  /** Exact minimax value (full search), or the bound left when the search stopped early. */
  value?: number;
  /** '=' exact; '≥' or '≤' a bound after a cut-off; undefined when never visited. */
  bound?: '=' | '≥' | '≤';
  /** Never visited because an ancestor stopped searching. */
  pruned: boolean;
  /** Plain minimax value, ignoring pruning (always known). */
  minimax: number;
}

export interface AlphaBetaResult {
  input: AlphaBetaInput;
  value: number;
  /** Index (1-based) of the best first move from the root, the leftmost on a tie. */
  bestMove: number;
  /** Nodes level by level, left to right. */
  levels: AbNode[][];
  /** Leaf indexes (0-based) that were never evaluated. */
  prunedLeaves: number[];
  evaluated: number;
  /** Each cut-off, in search order. */
  cuts: string[];
  answer: string;
}

export function parseAlphaBeta(branchingText: string, depthText: string, leavesText: string): { values?: AlphaBetaInput; error?: string } {
  const b = Number(branchingText.trim());
  if (!Number.isInteger(b) || b < ALPHABETA_LIMITS.minBranch || b > ALPHABETA_LIMITS.maxBranch) return { error: `Choose ${ALPHABETA_LIMITS.minBranch} to ${ALPHABETA_LIMITS.maxBranch} moves per position.` };
  const d = Number(depthText.trim());
  if (!Number.isInteger(d) || d < ALPHABETA_LIMITS.minDepth || d > ALPHABETA_LIMITS.maxDepth) return { error: `Choose a depth from ${ALPHABETA_LIMITS.minDepth} to ${ALPHABETA_LIMITS.maxDepth}.` };
  const need = b ** d;
  if (need > ALPHABETA_LIMITS.maxLeaves) return { error: `${b} moves to depth ${d} needs ${need} leaves; the limit is ${ALPHABETA_LIMITS.maxLeaves}.` };
  const parts = leavesText.split(/[\s,]+/).filter(Boolean);
  const leaves: number[] = [];
  for (const p of parts) {
    if (!/^-?\d+(\.\d+)?$/.test(p)) return { error: `"${p}" is not a score. Use whole or decimal numbers, such as 3 or -2.` };
    leaves.push(Number(p));
  }
  if (leaves.length !== need) return { error: `${b} moves to depth ${d} needs exactly ${need} leaf scores; you gave ${leaves.length}.` };
  return { values: { branching: b, depth: d, leaves } };
}

const fmt = (x: number) => (Number.isInteger(x) ? String(x) : String(Number(x.toPrecision(6))));
const show = (x: number) => (x === Infinity ? '+∞' : x === -Infinity ? '−∞' : fmt(x).replace('-', '−'));

export function solveAlphaBeta(input: AlphaBetaInput): AlphaBetaResult {
  const { branching: b, depth: D, leaves } = input;
  // Build every node with its plain minimax value.
  const levels: AbNode[][] = [];
  const build = (depth: number, index: number, id: string): number => {
    const max = depth % 2 === 0;
    let minimax: number;
    if (depth === D) minimax = leaves[index]!;
    else {
      const vals = Array.from({ length: b }, (_, k) => build(depth + 1, index * b + k, depth === 0 ? String(k + 1) : `${id}.${k + 1}`));
      minimax = max ? Math.max(...vals) : Math.min(...vals);
    }
    (levels[depth] ??= [])[index] = { id, depth, max, pruned: true, minimax };
    return minimax;
  };
  build(0, 0, 'root');

  const cuts: string[] = [];
  const search = (depth: number, index: number, alpha: number, beta: number): number => {
    const node = levels[depth]![index]!;
    node.pruned = false;
    if (depth === D) {
      node.value = leaves[index]!;
      node.bound = '=';
      return node.value;
    }
    let best = node.max ? -Infinity : Infinity;
    for (let k = 0; k < b; k++) {
      const v = search(depth + 1, index * b + k, alpha, beta);
      if (node.max) {
        best = Math.max(best, v);
        alpha = Math.max(alpha, best);
      } else {
        best = Math.min(best, v);
        beta = Math.min(beta, best);
      }
      if (alpha >= beta && k < b - 1) {
        const skipped = Array.from({ length: b - 1 - k }, (_, j) => levels[depth + 1]![index * b + k + 1 + j]!.id).join(', ');
        cuts.push(
          node.max
            ? `At ${node.id} (MAX): value so far ${show(best)} ≥ β = ${show(beta)}, so MIN above will never allow this; skip ${skipped}.`
            : `At ${node.id} (MIN): value so far ${show(best)} ≤ α = ${show(alpha)}, so MAX above already has something better; skip ${skipped}.`,
        );
        node.value = best;
        node.bound = node.max ? '≥' : '≤';
        return best;
      }
    }
    node.value = best;
    // Searched to the end, but a child may only have returned a bound (it was cut off inside a
    // narrow window), so the result can itself be a bound: say which way it can still move.
    node.bound = best === node.minimax ? '=' : best < node.minimax ? '≥' : '≤';
    return best;
  };
  const value = search(0, 0, -Infinity, Infinity);

  const leafLevel = levels[D]!;
  const prunedLeaves = leafLevel.map((n, i) => (n.pruned ? i : -1)).filter((i) => i >= 0);
  const firstLevel = D === 0 ? [] : levels[1]!;
  const bestMove = D === 0 ? 0 : firstLevel.findIndex((n) => n.minimax === value) + 1;
  const evaluated = leaves.length - prunedLeaves.length;
  const answer = `Minimax value ${show(value)}: best first move is ${bestMove}. Alpha-beta evaluated ${evaluated} of ${leaves.length} leaves.`;
  return { input, value, bestMove, levels, prunedLeaves, evaluated, cuts, answer };
}

/** "5", "≥ 5", "≤ 3" or "pruned", for showing a node. */
export function showAbNode(n: AbNode): string {
  if (n.pruned) return 'pruned';
  return n.bound === '=' ? show(n.value!) : `${n.bound} ${show(n.value!)}`;
}
