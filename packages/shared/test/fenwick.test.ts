import { describe, expect, it } from 'vitest';
import { parseFenwickOps, parseFenwickValues, runFenwick, type FenwickOp } from '../src/fenwick';

const A = [3, 2, -1, 6, 5, 4, -3, 3];
const ops = (text: string, n = 8) => parseFenwickOps(text, n).ops!;

describe('Fenwick tree (binary indexed tree)', () => {
  it('builds the tree: cell i holds the sum of the lowbit(i) elements ending at i', () => {
    const r = runFenwick(A, []);
    expect(r.cells.map((c) => c.value)).toEqual([3, 5, -1, 10, 5, 9, -3, 19]);
    expect(r.cells.map((c) => [c.from, c.to])).toEqual([[1, 1], [1, 2], [3, 3], [1, 4], [5, 5], [5, 6], [7, 7], [1, 8]]);
    expect(r.cells.map((c) => c.lowbit)).toEqual([1, 2, 1, 4, 1, 2, 1, 8]);
    expect(r.cells[5]!.binary).toBe('0110');
    expect(r.changed).toBe(false);
  });
  it('a prefix sum walks down by the lowest set bit', () => {
    const r = runFenwick(A, ops('sum 7'));
    expect(r.steps[0]!.result).toBe(16);
    expect(r.steps[0]!.visited).toBe(3);
    expect(r.steps[0]!.lines).toEqual([
      'tree[7] = −3 covers position 7. 7 − 1 = 6.',
      'tree[6] = 9 covers positions 5 to 6. 6 − 2 = 4.',
      'tree[4] = 10 covers positions 1 to 4. 4 − 4 = 0, so stop.',
      'Sum of the first 7 = −3 + 9 + 10 = 16.',
    ]);
    expect(runFenwick(A, ops('sum 8')).steps[0]!.lines).toEqual(['tree[8] = 19 covers positions 1 to 8. 8 − 8 = 0, so stop.', 'Sum of the first 8 = 19.']);
  });
  it('a range is two prefix sums, and an update walks up', () => {
    const r = runFenwick(A, ops('range 3 6; add 3 4; range 3 6; range 1 2'));
    expect(r.steps[0]!.result).toBe(14);
    expect(r.steps[0]!.lines[r.steps[0]!.lines.length - 1]).toBe('Sum of positions 3 to 6 = sum(6) − sum(2) = 19 − 5 = 14.');
    expect(r.steps[1]!.lines).toEqual([
      'tree[3] covers position 3: −1 becomes 3. 3 + 1 = 4.',
      'tree[4] covers positions 1 to 4: 10 becomes 14. 4 + 4 = 8.',
      'tree[8] covers positions 1 to 8: 19 becomes 23. 8 + 8 = 16, past 8, so stop.',
      'Element 3 is now 3. 3 cells changed.',
    ]);
    expect(r.steps[1]!.text).toBe('add(3, 4)');
    expect(r.steps[2]!.result).toBe(18);
    expect(r.steps[3]!.lines[r.steps[3]!.lines.length - 1]).toBe('Positions 1 to 2 is just sum(2) = 5.');
    expect(r.finalValues).toEqual([3, 2, 3, 6, 5, 4, -3, 3]);
    expect(r.finalCells.map((c) => c.value)).toEqual([3, 5, 3, 14, 5, 9, -3, 23]);
    expect(r.changed).toBe(true);
  });
  it('reading mistakes', () => {
    expect(parseFenwickValues('').error).toContain('Type the array');
    expect(parseFenwickValues('1, 2.5').error).toBe('"2.5" is not a whole number from −9999 to 9999.');
    expect(parseFenwickValues(Array.from({ length: 17 }, () => '1').join(' ')).error).toContain('at most 16');
    expect(parseFenwickValues('3 2,−1;6').values).toEqual([3, 2, -1, 6]);
    expect(parseFenwickOps('total 3', 8).error).toBe('"total 3" is not an operation. Write sum 5, range 3 6 or add 4 2.');
    expect(parseFenwickOps('sum 9', 8).error).toBe('"sum 9": positions run from 1 to 8, so 9 is not one of them.');
    expect(parseFenwickOps('sum 0', 8).error).toContain('so 0 is not one of them');
    expect(parseFenwickOps('sum 2 3', 8).error).toContain('sum takes one position');
    expect(parseFenwickOps('range 3', 8).error).toContain('range takes two positions');
    expect(parseFenwickOps('range 6 3', 8).error).toContain('write the smaller position first');
    expect(parseFenwickOps('range 3 9', 8).error).toContain('so 9 is not one of them');
    expect(parseFenwickOps('add 4', 8).error).toContain('add takes a position and an amount');
    expect(parseFenwickOps('', 8).ops).toEqual([]);
    expect(ops('prefix(5)\nupdate 4, -2\nrange(3, 6)')).toEqual([
      { kind: 'sum', k: 5 },
      { kind: 'add', i: 4, delta: -2 },
      { kind: 'range', l: 3, r: 6 },
    ]);
  });
  it('random arrays and operations agree with plain addition', () => {
    let seed = 23;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 500; t++) {
      const n = 1 + Math.floor(rnd() * 16);
      const values = Array.from({ length: n }, () => Math.floor(rnd() * 41) - 20);
      const list: FenwickOp[] = Array.from({ length: Math.floor(rnd() * 20) }, () => {
        const a = 1 + Math.floor(rnd() * n);
        const b = 1 + Math.floor(rnd() * n);
        const pick = rnd();
        return pick < 0.35 ? { kind: 'sum', k: a } : pick < 0.65 ? { kind: 'range', l: Math.min(a, b), r: Math.max(a, b) } : { kind: 'add', i: a, delta: Math.floor(rnd() * 21) - 10 };
      });
      const r = runFenwick(values, list);
      const plain = [...values];
      const sum = (l: number, rr: number) => plain.slice(l - 1, rr).reduce((x, y) => x + y, 0);
      list.forEach((o, i) => {
        if (o.kind === 'sum') expect(r.steps[i]!.result).toBe(sum(1, o.k));
        else if (o.kind === 'range') expect(r.steps[i]!.result).toBe(sum(o.l, o.r));
        else plain[o.i - 1] = plain[o.i - 1]! + o.delta;
        // Never more than log2(n) + 1 cells per walk (two walks for a range).
        expect(r.steps[i]!.visited).toBeLessThanOrEqual((o.kind === 'range' ? 2 : 1) * (Math.floor(Math.log2(n)) + 1));
      });
      expect(r.finalValues).toEqual(plain);
      for (const c of r.finalCells) expect(c.value).toBe(sum(c.from, c.to));
      for (const c of r.cells) expect(c.value).toBe(values.slice(c.from - 1, c.to).reduce((x, y) => x + y, 0));
    }
  });
});
