import { describe, expect, it } from 'vitest';
import { LCA_EXAMPLES, parseLca, solveLca } from '../src/lcalift';

const run = (...a: Parameters<typeof parseLca>) => {
  const p = parseLca(...a);
  if (!p.values) throw new Error(p.error);
  return solveLca(p.values);
};
const ex = (i: number) => run(LCA_EXAMPLES[i]!.edges, LCA_EXAMPLES[i]!.u, LCA_EXAMPLES[i]!.v);

describe('Lowest common ancestor by binary lifting', () => {
  it('the three examples', () => {
    expect(ex(0).answer).toBe('The lowest common ancestor of H and I is B. The path between them has 6 edges.');
    expect(ex(1).answer).toBe('The lowest common ancestor of B and G is B. The path between them has 3 edges.');
    expect(ex(2).answer).toBe('The lowest common ancestor of H and P is B. The path between them has 11 edges.');
    expect(run('A-B', 'B', 'B')).toMatchObject({ distance: 0, jumps: 0 });
  });

  it('agrees with marking all ancestors on 400 random trees, and the table holds true ancestors', () => {
    let seed = 21;
    const rnd = (n: number) => ((seed = (seed * 1103515245 + 12345) % 2147483648) >>> 8) % n;
    for (let t = 0; t < 400; t++) {
      const n = 2 + rnd(14);
      const parent = Array.from({ length: n }, (_, i) => (i ? Math.max(0, i - 1 - rnd(3)) : -1));
      const nodes = parent.map((_, i) => `N${i.toString(36).toUpperCase()}`);
      const [u, v] = [rnd(n), rnd(n)];
      const r = solveLca({ nodes, parent, u, v });
      const line = (x: number) => {
        const out: number[] = [];
        for (let at = x; at !== -1; at = parent[at]!) out.push(at);
        return out;
      };
      const [lu, lv] = [line(u), line(v)];
      const want = lu.find((x) => lv.includes(x))!;
      expect(r.lca).toBe(want);
      expect(r.distance).toBe(lu.indexOf(want) + lv.indexOf(want));
      r.up.forEach((row, k) => row.forEach((a, x) => expect(a).toBe(line(x)[2 ** k] ?? -1)));
      expect(r.steps.at(-1)).toMatchObject({ u: want, v: want });
    }
  });

  it('clear mistakes', () => {
    const bad = (e: string, u = 'A', v = 'B') => parseLca(e, u, v).error;
    expect(bad('')).toBe('Type the tree as parent-child pairs, such as A-B, A-C, B-D.');
    expect(bad('A>B')).toBe('"A>B" is not a parent-child pair. Write A-B, with names of one or two letters or digits.');
    expect(bad('A-A')).toBe('A cannot be its own parent.');
    expect(bad('A-B, C-B')).toBe('B has two parents. In a tree every node has at most one.');
    expect(bad('A-B, C-D, D-C')).toBe('C is its own ancestor. A tree has no circles.');
    expect(bad('A-B, C-D')).toBe('There are 2 roots (A, C). A tree has one.');
    expect(bad('A-B', 'A', 'Z')).toBe('"Z" is not a node of this tree.');
    expect(bad(Array.from({ length: 15 }, (_, i) => `A-${i}`).join(','))).toBe('Use at most 15 nodes.');
  });
});
