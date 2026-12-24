import { describe, expect, it } from 'vitest';
import { QUICKSELECT_LIMITS, parseQuickselect, quickselectShow, solveQuickselect, type QuickselectPivot } from '../src/quickselect';
import { practiceSet } from '../src/labPractice';

const run = (list: string, k: string, pivot: QuickselectPivot = 'last') => {
  const p = parseQuickselect(list, k, pivot);
  if (!p.values) throw new Error(p.error);
  return solveQuickselect(p.values);
};

describe('Quickselect: k-th smallest', () => {
  it('finds the median of 7 2 9 4 1 8 5 with one partition', () => {
    const r = run('7 2 9 4 1 8 5', '4');
    expect(r.value).toBe(5);
    expect(r.rounds).toHaveLength(1);
    expect(r.rounds[0]).toMatchObject({ lo: 0, hi: 6, pivotValue: 5, pivotFrom: 6, pivotAt: 3, comparisons: 6, smaller: 3, decision: 'found' });
    expect(r.rounds[0]!.after).toEqual([2, 4, 1, 5, 9, 8, 7]);
    expect(r.comparisons).toBe(6);
    expect(r.worst).toBe(21);
    expect(r.endedOnOne).toBe(false);
    expect(r.answer).toBe('The 4th smallest of 7 values is 5. Quickselect with the last value as pivot found it in 1 partition and 6 comparisons; the worst case for 7 values is 21.');
    expect(r.steps).toEqual(['Partition 1: positions 1 to 7, pivot 5 (the last one). 6 comparisons find 3 smaller values, so the pivot lands at position 4. That is the position wanted, so 5 is the 4th smallest.']);
  });

  it('a sorted list with the last value as pivot is the worst case, n(n − 1)/2', () => {
    const r = run('1 2 3 4 5 6', '1');
    expect(r.value).toBe(1);
    expect(r.rounds.map((x) => x.comparisons)).toEqual([5, 4, 3, 2, 1]);
    expect(r.comparisons).toBe(15);
    expect(r.worst).toBe(15);
    expect(r.endedOnOne).toBe(true);
    expect(r.answer).toBe('The smallest of 6 values is 1. Quickselect with the last value as pivot found it in 5 partitions and 15 comparisons, the worst case for 6 values.');
    expect(r.steps[4]).toBe('Partition 5: positions 1 to 2, pivot 2 (the last one). 1 comparison finds 1 smaller value, so the pivot lands at position 2. Position 1 is wanted and 1 < 2, so keep the left part, position 1 alone.');
    expect(r.steps[5]).toBe('Only position 1 is left, so 1 is the smallest.');
  });

  it('first and middle pivots follow their own partitions', () => {
    const first = run('12 3 5 7 4 19 26', '3', 'first');
    expect(first.value).toBe(5);
    expect(first.rounds.map((x) => [x.pivotValue, x.pivotAt, x.decision])).toEqual([
      [12, 4, 'left'],
      [3, 0, 'right'],
      [5, 2, 'found'],
    ]);
    expect(first.rounds.map((x) => x.after.join(' '))).toEqual(['3 5 7 4 12 19 26', '3 5 7 4 12 19 26', '3 4 5 7 12 19 26']);
    expect(first.answer).toBe('The 3rd smallest of 7 values is 5. Quickselect with the first value as pivot found it in 3 partitions and 11 comparisons; the worst case for 7 values is 21.');
    const mid = run('9 4 7 1 8 2 6 3 5', '5', 'middle');
    expect(mid.rounds.map((x) => [x.pivotFrom, x.pivotValue, x.pivotAt])).toEqual([
      [4, 8, 7],
      [3, 5, 4],
    ]);
    expect(mid.answer).toBe('The 5th smallest of 9 values is 5. Quickselect with the middle value as pivot found it in 2 partitions and 14 comparisons; the worst case for 9 values is 36.');
  });

  it('equal values, negatives and two values', () => {
    expect(run('5 5 2 5 1', '3').value).toBe(5);
    expect(run('5 5 2 5 1', '2').value).toBe(2);
    const neg = run('−4, 3, -10, 0', '1', 'middle');
    expect(neg.value).toBe(-10);
    expect(neg.answer).toContain('is −10.');
    expect(run('3 8', '2').answer).toBe('The 2nd smallest of 2 values is 8. Quickselect with the last value as pivot found it in 1 partition and 1 comparison, the worst case for 2 values.');
    expect(quickselectShow(-7)).toBe('−7');
  });

  it('agrees with sorting on random lists, for every k and pivot rule, and keeps the partition property', () => {
    let seed = 12345;
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    for (let trial = 0; trial < 300; trial++) {
      const n = 2 + Math.floor(rnd() * 9);
      const values = Array.from({ length: n }, () => Math.floor(rnd() * 41) - 20);
      const sorted = [...values].sort((x, y) => x - y);
      for (const pivot of ['last', 'first', 'middle'] as const) {
        for (let k = 1; k <= n; k++) {
          const r = solveQuickselect({ values, k, pivot });
          expect(r.value).toBe(sorted[k - 1]);
          expect(r.comparisons).toBeLessThanOrEqual((n * (n - 1)) / 2);
          expect(r.comparisons).toBe(r.rounds.reduce((s, x) => s + (x.hi - x.lo), 0));
          for (const x of r.rounds) {
            expect([...x.after].sort((p, q) => p - q)).toEqual(sorted);
            expect(x.after[x.pivotAt]).toBe(sorted[x.pivotAt]);
            for (let i = x.lo; i < x.pivotAt; i++) expect(x.after[i]!).toBeLessThan(x.pivotValue);
            for (let i = x.pivotAt + 1; i <= x.hi; i++) expect(x.after[i]!).toBeGreaterThanOrEqual(x.pivotValue);
            expect(x.lo <= r.target && r.target <= x.hi).toBe(true);
          }
          expect(values).toEqual(r.input.values);
        }
      }
    }
  });

  it('explains every mistake', () => {
    const L = QUICKSELECT_LIMITS;
    expect(L.maxCount).toBe(10);
    expect(parseQuickselect('7', '1', 'last').error).toBe('Type 2 to 10 whole numbers separated by commas or spaces, such as 7 2 9 4.');
    expect(parseQuickselect('', '1', 'last').error).toBe('Type 2 to 10 whole numbers separated by commas or spaces, such as 7 2 9 4.');
    expect(parseQuickselect('1 2 3 4 5 6 7 8 9 10 11', '1', 'last').error).toBe('Type 2 to 10 whole numbers separated by commas or spaces, such as 7 2 9 4.');
    expect(parseQuickselect('7 2.5 9', '1', 'last').error).toBe('"2.5" is not a whole number. Use values such as 7, −3 or 12.');
    expect(parseQuickselect('7 x 9', '1', 'last').error).toBe('"x" is not a whole number. Use values such as 7, −3 or 12.');
    expect(parseQuickselect('7 1000 9', '1', 'last').error).toBe('Keep every value between −99 and 999.');
    expect(parseQuickselect('7 -100 9', '1', 'last').error).toBe('Keep every value between −99 and 999.');
    expect(parseQuickselect('7 2 9', '0', 'last').error).toBe('Type k as a whole number from 1 to 3 (the list has 3 values).');
    expect(parseQuickselect('7 2 9', '4', 'last').error).toBe('Type k as a whole number from 1 to 3 (the list has 3 values).');
    expect(parseQuickselect('7 2 9', '1.5', 'last').error).toBe('Type k as a whole number from 1 to 3 (the list has 3 values).');
    expect(parseQuickselect(' 7, 2; 9 ', ' 2 ', 'first').values).toEqual({ values: [7, 2, 9], k: 2, pivot: 'first' });
    expect(parseQuickselect('-0 4', '1', 'last').values!.values).toEqual([0, 4]);
  });

  it('practice questions are answerable and repeatable', () => {
    const a = practiceSet(11, 30, ['quickselect']);
    const b = practiceSet(11, 30, ['quickselect']);
    expect(a.map((q) => q.answer)).toEqual(b.map((q) => q.answer));
    expect(new Set(a.map((q) => q.ask)).size).toBe(3);
    for (const q of a) {
      expect(q.kind).toBe('number');
      expect(Number.isInteger(Number(q.answer))).toBe(true);
      expect(q.working.length).toBeGreaterThan(0);
    }
  });
});
