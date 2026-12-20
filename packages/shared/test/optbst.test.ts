import { describe, expect, it } from 'vitest';
import { optBstCellText, optBstCostOf, parseOptBst, solveOptBst } from '../src/optbst';

const run = (...a: Parameters<typeof parseOptBst>) => {
  const p = parseOptBst(...a);
  if (!p.values) throw new Error(p.error);
  return solveOptBst(p.values);
};

/** Every tree shape on keys 1…n as key and gap levels (root at level 1). */
function allTrees(lo: number, hi: number, depth: number): { levels: Map<number, number>; gaps: Map<number, number> }[] {
  if (lo > hi) return [{ levels: new Map(), gaps: new Map([[lo - 1, depth]]) }];
  const out: { levels: Map<number, number>; gaps: Map<number, number> }[] = [];
  for (let k = lo; k <= hi; k++) {
    for (const l of allTrees(lo, k - 1, depth + 1)) {
      for (const r of allTrees(k + 1, hi, depth + 1)) {
        out.push({ levels: new Map([...l.levels, ...r.levels, [k, depth]]), gaps: new Map([...l.gaps, ...r.gaps]) });
      }
    }
  }
  return out;
}

describe('Optimal binary search tree', () => {
  it('the Horowitz–Sahni example (do, if, int, while)', () => {
    const r = run('do, if, int, while', '3 3 1 1', '2 3 1 1 1');
    expect(r.cells[0]![4]).toMatchObject({ w: 16, c: 32, r: 2 });
    expect(r.answer).toBe('The optimal tree has root if with cost c(0, 4) = 32 and total weight w(0, 4) = 16, so a search makes 2 comparisons on average.');
    expect(r.levels).toEqual([2, 1, 2, 3]);
    expect(r.gapLevels).toEqual([3, 3, 3, 4, 4]);
    expect(optBstCellText(r.cells[0]![2]!, r.input.keys)).toBe('(0, 2): w = 12; roots do 7, if 8; c = 7 + 12 = 19, r = do.');
    expect(r.diagonals.map((d) => d.length)).toEqual([5, 4, 3, 2, 1]);
  });

  it('only successful searches when q is left blank', () => {
    const r = run('10, 20, 30', '0.5 0.1 0.05', '');
    expect(r.tree.key).toBe(1);
    expect(r.cost).toBeCloseTo(0.5 * 1 + 0.1 * 2 + 0.05 * 3, 9);
  });

  it('the tree it draws costs exactly c(0, n), and no other tree costs less (brute force)', () => {
    let seed = 3;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 60; t++) {
      const n = 1 + Math.floor(rnd() * 6);
      const p = Array.from({ length: n }, () => Math.floor(rnd() * 10));
      const q = Array.from({ length: n + 1 }, () => Math.floor(rnd() * 6));
      if ([...p, ...q].every((x) => x === 0)) p[0] = 1;
      const keys = Array.from({ length: n }, (_, i) => String(i + 1));
      const r = solveOptBst({ keys, p, q });
      expect(optBstCostOf(p, q, r.levels, r.gapLevels)).toBe(r.cost);
      let best = Infinity;
      for (const tr of allTrees(1, n, 1)) {
        const cost = optBstCostOf(
          p,
          q,
          keys.map((_, i) => tr.levels.get(i + 1)!),
          q.map((_, i) => tr.gaps.get(i)!),
        );
        best = Math.min(best, cost);
      }
      expect(r.cost).toBe(best);
    }
  });

  it('probabilities as decimals', () => {
    const r = run('a, b, c, d', '0.1 0.2 0.4 0.3', '');
    expect(r.cost).toBeCloseTo(1.7, 9);
    expect(r.input.keys[r.tree.key - 1]).toBe('c');
  });

  it('explains every mistake', () => {
    expect(parseOptBst(' , ', '1', '').error).toBe('Type 1 to 8 keys separated by commas, in increasing order.');
    expect(parseOptBst('a,b,c,d,e,f,g,h,i', '1 1 1 1 1 1 1 1 1', '').error).toBe('Type 1 to 8 keys separated by commas, in increasing order.');
    expect(parseOptBst('a, b, A', '1 1 1', '').error).toBe('Key "A" appears twice.');
    expect(parseOptBst('do, if, case', '1 1 1', '').error).toBe('Keys must be in increasing order: "case" should come before "if".');
    expect(parseOptBst('10, 9', '1 1', '').error).toBe('Keys must be in increasing order: "9" should come before "10".');
    expect(parseOptBst('a, b', '1', '').error).toBe('Give one success weight p for each of the 2 keys; this has 1.');
    expect(parseOptBst('a, b', '1 x', '').error).toBe('"x" is not a number. Use frequencies or probabilities such as 3 or 0.25.');
    expect(parseOptBst('a, b', '1 −2', '').error).toBe('Probabilities and frequencies cannot be negative.');
    expect(parseOptBst('a, b', '1 2', '1 1').error).toBe('Give 3 failure weights q (one for each gap, from before the first key to after the last) or leave them blank; this has 2.');
    expect(parseOptBst('a, b', '0 0', '0 0 0').error).toBe('At least one p or q must be above zero.');
  });
});
