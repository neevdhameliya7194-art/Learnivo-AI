import { describe, expect, it } from 'vitest';
import { parseRowBounds, rowBoundsRange, solveRowBounds, type RowBoundsMode, type RowBoundsOp } from '../src/rowbounds';

const run = (m: number, n: number, mode: RowBoundsMode = 'none') => {
  const p = parseRowBounds(String(m), String(n), mode);
  if (!p.values) throw new Error(p.error);
  return solveRowBounds(p.values);
};
const bounds = (m: number, n: number, mode: RowBoundsMode, id: RowBoundsOp) => {
  const row = run(m, n, mode).rows.find((x) => x.id === id)!;
  return [row.min, row.max];
};

/** Every way to pick `size` items out of 0..universe−1. */
function subsets(universe: number, size: number): number[][] {
  const out: number[][] = [];
  const go = (start: number, chosen: number[]) => {
    if (chosen.length === size) {
      out.push([...chosen]);
      return;
    }
    for (let v = start; v < universe; v++) go(v + 1, [...chosen, v]);
  };
  go(0, []);
  return out;
}

/** Every list of `length` values drawn from 0..domain−1. */
function lists(length: number, domain: number): number[][] {
  let out: number[][] = [[]];
  for (let i = 0; i < length; i++) out = out.flatMap((l) => Array.from({ length: domain }, (_, v) => [...l, v]));
  return out;
}

describe('Result sizes: fewest and most rows', () => {
  it('textbook: R with 12 rows and S with 5', () => {
    const r = run(12, 5);
    expect(bounds(12, 5, 'none', 'union')).toEqual([12, 17]);
    expect(bounds(12, 5, 'none', 'intersect')).toEqual([0, 5]);
    expect(bounds(12, 5, 'none', 'minus')).toEqual([7, 12]);
    expect(bounds(12, 5, 'none', 'product')).toEqual([60, 60]);
    expect(bounds(12, 5, 'none', 'join')).toEqual([0, 60]);
    expect(bounds(12, 5, 'none', 'divide')).toEqual([0, 2]);
    expect(r.answer).toBe('R has 12 rows and S has 5. With no constraint on the join column B, the natural join R ⋈ S has between 0 and 60 rows, the left outer join between 12 and 60 and the full outer join between 12 and 60. The union has between 12 and 17 rows, the intersection between 0 and 5 and R − S between 7 and 12.');
  });

  it('a foreign key fixes the join at |R| rows (the classic exam question)', () => {
    expect(bounds(12, 5, 'fk', 'join')).toEqual([12, 12]);
    expect(bounds(12, 5, 'fk', 'left')).toEqual([12, 12]);
    expect(bounds(12, 5, 'key', 'join')).toEqual([0, 12]);
    expect(run(12, 5, 'fk').answer).toBe('R has 12 rows and S has 5. With B the key of S and a NOT NULL foreign key in R, the natural join R ⋈ S has exactly 12 rows, the left outer join exactly 12 and the full outer join between 12 and 16. The union has between 12 and 17 rows, the intersection between 0 and 5 and R − S between 7 and 12.');
  });

  it('set operations against every pair of relations drawn from seven possible rows', () => {
    for (let m = 1; m <= 4; m++) {
      for (let n = 1; n <= 3; n++) {
        const seen = { union: [Infinity, -Infinity], intersect: [Infinity, -Infinity], minus: [Infinity, -Infinity] };
        for (const r of subsets(7, m)) {
          for (const s of subsets(7, n)) {
            const both = r.filter((x) => s.includes(x)).length;
            for (const [id, v] of [['union', m + n - both], ['intersect', both], ['minus', m - both]] as const) {
              seen[id][0] = Math.min(seen[id][0]!, v);
              seen[id][1] = Math.max(seen[id][1]!, v);
            }
          }
        }
        for (const id of ['union', 'intersect', 'minus'] as const) expect(bounds(m, n, 'none', id), `${id} ${m} ${n}`).toEqual(seen[id]);
      }
    }
  });

  it('joins against every way of filling the join column, with and without the key and foreign key', () => {
    for (let m = 1; m <= 3; m++) {
      for (let n = 1; n <= 3; n++) {
        const domain = m + n;
        for (const mode of ['none', 'key', 'fk'] as const) {
          const seen: Record<string, number[]> = { product: [Infinity, -Infinity], join: [Infinity, -Infinity], left: [Infinity, -Infinity], right: [Infinity, -Infinity], full: [Infinity, -Infinity] };
          for (const rb of lists(m, domain)) {
            for (const sb of lists(n, domain)) {
              if (mode !== 'none' && new Set(sb).size !== n) continue;
              if (mode === 'fk' && rb.some((v) => !sb.includes(v))) continue;
              const pairs = rb.reduce((t, v) => t + sb.filter((w) => w === v).length, 0);
              const loneR = rb.filter((v) => !sb.includes(v)).length;
              const loneS = sb.filter((v) => !rb.includes(v)).length;
              const got = { product: m * n, join: pairs, left: pairs + loneR, right: pairs + loneS, full: pairs + loneR + loneS };
              for (const [id, v] of Object.entries(got)) {
                seen[id]![0] = Math.min(seen[id]![0]!, v);
                seen[id]![1] = Math.max(seen[id]![1]!, v);
              }
            }
          }
          for (const id of ['product', 'join', 'left', 'right', 'full'] as const) expect(bounds(m, n, mode, id), `${id} ${m} ${n} ${mode}`).toEqual(seen[id]);
        }
      }
    }
  });

  it('division, selection and projection against every small relation', () => {
    // R(A, B) is a set of pairs with A and B in 0..3; S(B) is a set of B values.
    for (let m = 1; m <= 4; m++) {
      for (let n = 1; n <= 3; n++) {
        let low = Infinity;
        let high = -Infinity;
        for (const r of subsets(16, m)) {
          const pairs = r.map((x) => [Math.floor(x / 4), x % 4] as const);
          for (const s of subsets(4, n)) {
            const q = [0, 1, 2, 3].filter((a) => s.every((b) => pairs.some(([pa, pb]) => pa === a && pb === b))).length;
            low = Math.min(low, q);
            high = Math.max(high, q);
          }
        }
        expect(bounds(m, n, 'none', 'divide'), `divide ${m} ${n}`).toEqual([low, high]);
      }
    }
    for (let m = 1; m <= 4; m++) {
      // Projection of m distinct (A, B) rows on A, duplicates removed.
      const sizes = subsets(16, m).map((r) => new Set(r.map((x) => Math.floor(x / 4))).size);
      expect([Math.min(...sizes), Math.max(...sizes)]).toEqual(bounds(m, 2, 'none', 'project'));
      expect(bounds(m, 2, 'none', 'select')).toEqual([0, m]);
    }
    expect(bounds(4, 2, 'none', 'project')).toEqual([1, 4]);
  });

  it('edge cases: one row each, and S larger than R', () => {
    expect(bounds(1, 1, 'none', 'full')).toEqual([1, 2]);
    expect(bounds(1, 5, 'none', 'full')).toEqual([5, 6]);
    expect(bounds(3, 8, 'none', 'minus')).toEqual([0, 3]);
    expect(bounds(3, 8, 'none', 'divide')).toEqual([0, 0]);
    expect(bounds(3, 8, 'fk', 'right')).toEqual([8, 10]);
    expect(run(1, 1, 'fk').answer).toBe('R has 1 row and S has 1. With B the key of S and a NOT NULL foreign key in R, the natural join R ⋈ S has exactly 1 row, the left outer join exactly 1 and the full outer join exactly 1. The union has between 1 and 2 rows, the intersection between 0 and 1 and R − S between 0 and 1.');
  });

  it('range wording', () => {
    expect(rowBoundsRange(4, 4)).toBe('exactly 4');
    expect(rowBoundsRange(0, 9)).toBe('between 0 and 9');
  });

  it('explains every mistake', () => {
    expect(parseRowBounds('', '5', 'none').error).toBe('Type the number of rows in R as a whole number from 1 to 1000.');
    expect(parseRowBounds('0', '5', 'none').error).toBe('Type the number of rows in R as a whole number from 1 to 1000.');
    expect(parseRowBounds('2.5', '5', 'none').error).toBe('Type the number of rows in R as a whole number from 1 to 1000.');
    expect(parseRowBounds('12', 'x', 'key').error).toBe('Type the number of rows in S as a whole number from 1 to 1000.');
    expect(parseRowBounds('12', '1001', 'key').error).toBe('Type the number of rows in S as a whole number from 1 to 1000.');
    expect(parseRowBounds(' 12 ', ' 5 ', 'fk').values).toEqual({ m: 12, n: 5, mode: 'fk' });
  });
});
