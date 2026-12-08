import { describe, expect, it } from 'vitest';
import { parseDsuOps, runDsu, type DsuOp } from '../src/unionfind';

const ops = (text: string, n = 8) => parseDsuOps(text, n).ops!;
const both = { byRank: true, compress: true };

describe('disjoint sets (union-find)', () => {
  it('union by rank with path compression, step by step', () => {
    const r = runDsu(8, ops('union 0 1; union 2 3; union 0 2; union 4 5; union 6 7; union 4 6; union 0 4; find 7'), both).result!;
    expect(r.steps[0]!.lines).toEqual(['find(0): 0 is its own parent, so it is the root.', 'find(1): 1 is its own parent, so it is the root.', 'Ranks are equal (0 and 0): 1 goes under 0, and the rank of 0 becomes 1.']);
    expect(r.steps[2]!.lines[2]).toBe('Ranks are equal (1 and 1): 2 goes under 0, and the rank of 0 becomes 2.');
    expect(r.steps[2]!.parent).toEqual([0, 0, 0, 2, 4, 5, 6, 7]);
    expect(r.steps[6]!.lines[2]).toBe('Ranks are equal (2 and 2): 4 goes under 0, and the rank of 0 becomes 3.');
    expect(r.steps[6]!.parent).toEqual([0, 0, 0, 2, 0, 4, 4, 6]);
    // find(7) climbs 7 → 6 → 4 → 0 and flattens the path.
    expect(r.steps[7]!.lines).toEqual(['find(7): 7 → 6 → 4 → 0, so the root is 0.', 'Path compression: 7, 6 now point straight to 0.']);
    expect(r.parent).toEqual([0, 0, 0, 2, 0, 4, 0, 0]);
    expect(r.rank).toEqual([3, 0, 1, 0, 2, 0, 1, 0]);
    expect(r.countLine).toBe('1 set: {0, 1, 2, 3, 4, 5, 6, 7}. The tallest tree has height 2.');
  });
  it('lower rank goes under higher, and a repeated union changes nothing', () => {
    const r = runDsu(5, ops('union 0 1; union 2 0; union 1 2; find 4', 5), both).result!;
    expect(r.steps[1]!.lines[2]).toBe('Rank of 0 is 1 and rank of 2 is 0: the root of lower rank, 2, goes under 0. No rank changes.');
    expect(r.steps[2]!.lines[2]).toBe('1 and 2 are already in the same set (root 0), so nothing changes.');
    expect(r.steps[2]!.sets).toBe(3);
    expect(r.countLine).toBe('3 sets: {0, 1, 2} {3} {4}. The tallest tree has height 1.');
    expect(r.groups.map((g) => g.root)).toEqual([0, 3, 4]);
  });
  it('without rank or compression a chain can grow tall', () => {
    const plain = { byRank: false, compress: false };
    const r = runDsu(5, ops('union 1 0; union 2 1; union 3 2; union 4 3; find 0', 5), plain).result!;
    expect(r.steps[1]!.lines[2]).toBe('The root of the second, 1, goes under the root of the first, 2.');
    expect(r.parent).toEqual([1, 2, 3, 4, 4]);
    expect(r.height).toBe(4);
    expect(r.steps[4]!.lines).toEqual(['find(0): 0 → 1 → 2 → 3 → 4, so the root is 4.']);
    // The same operations with both improvements stay flat.
    expect(runDsu(5, ops('union 1 0; union 2 1; union 3 2; union 4 3; find 0', 5), both).result!.height).toBe(1);
    // Compression alone flattens the path that find walked.
    const c = runDsu(5, ops('union 1 0; union 2 1; union 3 2; union 4 3; find 0', 5), { byRank: false, compress: true }).result!;
    expect(c.parent).toEqual([4, 4, 4, 4, 4]);
  });
  it('reading the operations', () => {
    expect(ops('u 0 1\nf 1\n2,3\n(4, 5)\nunion(6,7)\n3')).toEqual([
      { kind: 'union', a: 0, b: 1 },
      { kind: 'find', a: 1 },
      { kind: 'union', a: 2, b: 3 },
      { kind: 'union', a: 4, b: 5 },
      { kind: 'union', a: 6, b: 7 },
      { kind: 'find', a: 3 },
    ]);
    expect(parseDsuOps('', 8).error).toContain('Type the operations');
    expect(parseDsuOps('join 1 2', 8).error).toBe('"join 1 2" is not an operation. Write union 0 1 or find 3.');
    expect(parseDsuOps('find 1 2', 8).error).toBe('"find 1 2": find takes one element, like find 3.');
    expect(parseDsuOps('union 1', 8).error).toBe('"union 1": union takes two elements, like union 0 1.');
    expect(parseDsuOps('union 1 8', 8).error).toBe('"union 1 8": the elements are 0 to 7, so 8 is not one of them.');
    expect(parseDsuOps(Array.from({ length: 31 }, () => 'find 0').join(';'), 8).error).toContain('at most 30');
    expect(runDsu(1, [], both).error).toContain('from 2 to 16');
    expect(runDsu(17, [], both).error).toContain('from 2 to 16');
    expect(runDsu(4, ops('union 2 2', 4), both).result!.steps[0]!.lines[1]).toBe('2 and 2 are already in the same set (root 2), so nothing changes.');
  });
  it('random operations agree with a simple labelling, in all four settings', () => {
    let seed = 17;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 500; t++) {
      const n = 2 + Math.floor(rnd() * 15);
      const list: DsuOp[] = Array.from({ length: 1 + Math.floor(rnd() * 30) }, () =>
        rnd() < 0.7 ? { kind: 'union', a: Math.floor(rnd() * n), b: Math.floor(rnd() * n) } : { kind: 'find', a: Math.floor(rnd() * n) },
      );
      const label = Array.from({ length: n }, (_, i) => i);
      for (const o of list) {
        if (o.kind !== 'union') continue;
        const [x, y] = [label[o.a]!, label[o.b]!];
        if (x !== y) for (let i = 0; i < n; i++) if (label[i] === y) label[i] = x;
      }
      const want = new Set(label).size;
      for (const options of [both, { byRank: true, compress: false }, { byRank: false, compress: true }, { byRank: false, compress: false }]) {
        const r = runDsu(n, list, options).result!;
        expect(r.groups).toHaveLength(want);
        expect(r.steps[r.steps.length - 1]!.sets).toBe(want);
        for (const g of r.groups) {
          expect(new Set(g.members.map((m) => label[m])).size).toBe(1);
          expect(r.parent[g.root]).toBe(g.root);
        }
        // With union by rank, a tree of rank k has at least 2^k nodes and height at most k.
        if (options.byRank) {
          for (const g of r.groups) expect(g.members.length).toBeGreaterThanOrEqual(2 ** r.rank[g.root]!);
          expect(r.height).toBeLessThanOrEqual(Math.floor(Math.log2(n)));
        }
      }
    }
  });
});
