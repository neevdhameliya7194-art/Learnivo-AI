import { describe, expect, it } from 'vitest';
import { fmtNetEntry, parseNetGraph, solveNetGraph } from '../src/netgraph';

const run = (n: string, br: string, tree = '') => {
  const p = parseNetGraph(n, br, tree);
  if (!p.values) throw new Error(p.error);
  return solveNetGraph(p.values);
};

/** Brute force: count the sets of n − 1 branches with no loop (each is a spanning tree). */
function countTrees(nodes: number, br: { from: number; to: number }[]): number {
  let count = 0;
  const pick = (start: number, chosen: number[]) => {
    if (chosen.length === nodes - 1) {
      const parent = Array.from({ length: nodes + 1 }, (_, k) => k);
      const find = (x: number): number => (parent[x] === x ? x : (parent[x] = find(parent[x]!)));
      for (const i of chosen) {
        const a = find(br[i]!.from);
        const b = find(br[i]!.to);
        if (a === b) return;
        parent[a] = b;
      }
      count++;
      return;
    }
    for (let i = start; i < br.length; i++) pick(i + 1, [...chosen, i]);
  };
  pick(0, []);
  return count;
}

describe('Network graph matrices', () => {
  it('a bridge-like graph: 4 nodes, 6 branches, tree b1 b2 b3', () => {
    const r = run('4', '1-2 2-3 3-4 1-3 2-4 1-4', '1 2 3');
    expect(r.twigs).toEqual([1, 2, 3]);
    expect(r.links).toEqual([4, 5, 6]);
    expect(r.incidence).toEqual([
      [1, 0, 0, 1, 0, 1],
      [-1, 1, 0, 0, 1, 0],
      [0, -1, 1, -1, 0, 0],
    ]);
    // Loop of b4 (1→3): back along the tree 3→2→1 against b2 and b1.
    expect(r.tieSet).toEqual([
      [-1, -1, 0, 1, 0, 0],
      [0, -1, -1, 0, 1, 0],
      [-1, -1, -1, 0, 0, 1],
    ]);
    expect(r.cutSet).toEqual([
      [1, 0, 0, 1, 0, 1],
      [0, 1, 0, 1, 1, 1],
      [0, 0, 1, 0, 1, 1],
    ]);
    expect(r.trees).toBe(16);
    expect(r.orthogonalAB && r.orthogonalQB).toBe(true);
    expect(r.answer).toBe('4 nodes and 6 branches: a tree has 3 twigs (b1, b2, b3) and leaves 3 links (b4, b5, b6), so there are 3 fundamental loops and 3 fundamental cut-sets. The graph has 16 different trees.');
    expect(fmtNetEntry(-1)).toBe('−1');
  });

  it('chooses a tree automatically and handles parallel branches', () => {
    const r = run('2', '1-2 1-2 2-1');
    expect(r.autoTree).toBe(true);
    expect(r.twigs).toEqual([1]);
    expect(r.tieSet).toEqual([
      [-1, 1, 0],
      [1, 0, 1],
    ]);
    expect(r.cutSet).toEqual([[1, 1, -1]]);
    expect(r.trees).toBe(3);
    expect(r.answer).toBe('2 nodes and 3 branches: a tree has 1 twig (b1) and leaves 2 links (b2, b3), so there are 2 fundamental loops and 1 fundamental cut-set. The graph has 3 different trees.');
    const t = run('3', '1-2 2-3');
    expect(t.links).toEqual([]);
    expect(t.answer).toBe('3 nodes and 2 branches: a tree has 2 twigs (b1, b2) and leaves 0 links, so there are 0 fundamental loops and 2 fundamental cut-sets. The graph has 1 different tree.');
  });

  it('random connected graphs: orthogonality, identity blocks, Q = [I | F] and B = [−Fᵀ | I], and the tree count by brute force', () => {
    let seed = 3;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let t = 0; t < 200; t++) {
      const n = 2 + Math.floor(rnd() * 5);
      const br: string[] = [];
      for (let k = 2; k <= n; k++) {
        const j = 1 + Math.floor(rnd() * (k - 1));
        br.push(rnd() < 0.5 ? `${j}-${k}` : `${k}-${j}`);
      }
      const extra = Math.floor(rnd() * 5);
      for (let e = 0; e < extra; e++) {
        const a = 1 + Math.floor(rnd() * n);
        let b = 1 + Math.floor(rnd() * n);
        if (b === a) b = (a % n) + 1;
        br.push(`${a}-${b}`);
      }
      // Shuffle so the tree is not always the first branches.
      for (let i = br.length - 1; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1));
        [br[i], br[j]] = [br[j]!, br[i]!];
      }
      const r = run(String(n), br.join(' '));
      expect(r.orthogonalAB).toBe(true);
      expect(r.orthogonalQB).toBe(true);
      expect(r.twigs.length).toBe(n - 1);
      expect(r.trees).toBe(countTrees(n, r.input.branches));
      r.cutSet.forEach((row, i) => r.twigs.forEach((tw, j) => expect(row[tw - 1]).toBe(i === j ? 1 : 0)));
      r.tieSet.forEach((row, i) => r.links.forEach((lk, j) => expect(row[lk - 1]).toBe(i === j ? 1 : 0)));
      // F = Q on the link columns; B on the twig columns = −Fᵀ.
      r.tieSet.forEach((row, i) => r.twigs.forEach((tw, j) => expect(row[tw - 1]).toBe(-r.cutSet[j]![r.links[i]! - 1]! || 0)));
    }
  });

  it('clear mistakes', () => {
    expect(parseNetGraph('1', '1-2', '').error).toBe('The number of nodes is a whole number from 2 to 8.');
    expect(parseNetGraph('3', '', '').error).toBe('Type each branch as from-to, such as 1-2 2-3 3-1.');
    expect(parseNetGraph('3', '1-2 2+3', '').error).toBe('"2+3" is not a branch. Type each branch as from-to, such as 1-2.');
    expect(parseNetGraph('3', '1-2 2-4', '').error).toBe('Branch 2 (2-4) names a node outside 1 to 3.');
    expect(parseNetGraph('3', '1-2 2-2', '').error).toBe('Branch 2 (2-2) starts and ends at the same node; a self-loop has no place in these matrices.');
    expect(parseNetGraph('4', '1-2 2-1', '').error).toBe('The graph is not connected: nodes 3, 4 cannot be reached from node 1.');
    expect(parseNetGraph('3', '1-2 2-3 3-1', 'a').error).toBe('List the tree branches by number, such as 1 2 4, or leave it empty to choose one automatically.');
    expect(parseNetGraph('3', '1-2 2-3 3-1', '1 4').error).toBe('There is no branch 4; branches are numbered 1 to 3.');
    expect(parseNetGraph('3', '1-2 2-3 3-1', '1 1').error).toBe('A tree branch is listed twice.');
    expect(parseNetGraph('3', '1-2 2-3 3-1', '1').error).toBe('A tree of 3 nodes has exactly 2 twigs; you listed 1.');
    expect(parseNetGraph('3', '1-2 2-1 2-3', '1 2').error).toBe('Branches 1, 2 make a loop, so they are not a tree.');
    expect(parseNetGraph('8', Array.from({ length: 15 }, () => '1-2').join(' '), '').error).toBe('Use at most 14 branches.');
    expect(parseNetGraph('3', '1->2, 2→3; 3>1', '').values?.branches).toHaveLength(3);
  });
});
