import { describe, expect, it } from 'vitest';
import { conjugatePartition, durfeeSide, listPartitions, parsePartition, solvePartition, type PartitionRule } from '../src/partitions';

const run = (n: number, rule: PartitionRule = 'all', k = 1) => {
  const p = parsePartition({ n: String(n), rule, k: String(k) });
  if (!p.values) throw new Error(p.error);
  return solvePartition(p.values);
};

describe('Integer partitions', () => {
  it('the seven partitions of 5', () => {
    const r = run(5);
    expect(r.list.map((p) => p.join('+'))).toEqual(['5', '4+1', '3+2', '3+1+1', '2+2+1', '2+1+1+1', '1+1+1+1+1']);
    expect(r.answer).toBe('p(5) = 7: 5 can be split in 7 ways.');
    expect(r.lines[0]).toBe('Table: p(5) = 6 without a part 5, plus 1 with one = 7.');
  });

  it('p(n) against published values and Euler’s pentagonal recurrence', () => {
    expect(run(20).sequence).toEqual([1, 1, 2, 3, 5, 7, 11, 15, 22, 30, 42, 56, 77, 101, 135, 176, 231, 297, 385, 490, 627]);
    const p = [1];
    for (let n = 1; n <= 20; n++) {
      let sum = 0;
      for (let j = 1; (j * (3 * j - 1)) / 2 <= n; j++) for (const g of [(j * (3 * j - 1)) / 2, (j * (3 * j + 1)) / 2]) if (g <= n) sum += (j % 2 ? 1 : -1) * p[n - g]!;
      p.push(sum);
      expect(run(n).total).toBe(sum);
      expect(run(n).list).toHaveLength(sum);
    }
  });

  it('every list is right and the famous equalities hold for each n', () => {
    for (let n = 1; n <= 20; n++) {
      const all = listPartitions(n);
      expect(new Set(all.map(String)).size).toBe(all.length);
      for (const p of all) {
        expect(p.reduce((a, b) => a + b, 0)).toBe(n);
        expect(p.every((x, i) => i === 0 || x <= p[i - 1]!)).toBe(true);
        expect(conjugatePartition(conjugatePartition(p))).toEqual(p);
        expect(durfeeSide(p)).toBe(durfeeSide(conjugatePartition(p)));
        const d = durfeeSide(p);
        expect(p[d - 1]! >= d && !((p[d] ?? 0) >= d + 1)).toBe(true);
      }
      expect(run(n, 'odd').list.length).toBe(run(n, 'distinct').list.length);
      expect(run(n, 'self').lines[0]).toContain(`that is ${run(n, 'self').list.length}.`);
      for (let k = 1; k <= n; k++) {
        const r = run(n, 'parts', k);
        expect(r.list.length).toBe(run(n, 'largest', k).list.length);
        expect(r.list.length).toBe(r.ways[k]![n]! - r.ways[k - 1]![n]!);
      }
    }
  });

  it('answers in words', () => {
    expect(run(8, 'distinct').answer).toBe('6 of the 22 partitions of 8 are into different parts.');
    expect(run(8, 'odd').lines[0]).toBe('Euler’s theorem: as many partitions into odd parts (6) as into different parts (6).');
    expect(run(7, 'parts', 3).answer).toBe('4 of the 15 partitions of 7 are into exactly 3 parts.');
    expect(run(7, 'largest', 7).answer).toBe('1 of the 15 partitions of 7 has largest part 7.');
    expect(run(9, 'self').answer).toBe('2 of the 30 partitions of 9 equal their own conjugate.');
    expect(run(2, 'self').answer).toBe('0 of the 2 partitions of 2 equal their own conjugate.');
    expect(run(1).answer).toBe('p(1) = 1: 1 can be split in 1 way.');
  });

  it('explains every mistake', () => {
    expect(parsePartition({ n: '21', rule: 'all', k: '' }).error).toBe('n must be a whole number from 1 to 20.');
    expect(parsePartition({ n: '', rule: 'all', k: '' }).error).toBe('n must be a whole number from 1 to 20.');
    expect(parsePartition({ n: '6', rule: 'parts', k: '7' }).error).toBe('k must be a whole number from 1 to 6.');
    expect(parsePartition({ n: '6', rule: 'odd', k: 'x' }).values).toEqual({ n: 6, rule: 'odd', k: 0 });
  });
});
