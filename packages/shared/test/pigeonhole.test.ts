import { describe, expect, it } from 'vitest';
import { parsePigeonhole, solvePigeonhole } from '../src/pigeonhole';

const run = (...a: Parameters<typeof parsePigeonhole>) => {
  const p = parsePigeonhole(...a);
  if (!p.values) throw new Error(p.error);
  return solvePigeonhole(p.values);
};

/** Brute force: the smallest possible largest box over every way to put n items in k boxes. */
function bruteMinMax(n: number, k: number): number {
  let best = Infinity;
  const rec = (left: number, boxes: number, maxSoFar: number) => {
    if (boxes === 1) {
      best = Math.min(best, Math.max(maxSoFar, left));
      return;
    }
    for (let c = 0; c <= left; c++) rec(left - c, boxes - 1, Math.max(maxSoFar, c));
  };
  rec(n, k, 0);
  return best;
}

describe('Pigeonhole principle', () => {
  it('13 people and 12 months: two share a month', () => {
    const r = run('13', '12', '2');
    expect(r.guaranteed).toBe(2);
    expect(r.needed).toBe(13);
    expect(r.enough).toBe(true);
    expect(r.highBoxes).toBe(1);
    expect(r.low).toBe(1);
    expect(r.answer).toBe('Putting 13 items into 12 boxes, some box must hold at least ⌈13/12⌉ = 2. To be sure one box holds 2, you need 12 × (2 − 1) + 1 = 13 items, so 13 is enough.');
    expect(r.proof).toBe('If every box held at most 1, the 12 boxes would hold at most 12 × 1 = 12 items, fewer than 13. So some box holds 2 or more.');
    expect(r.tight).toBe('The even spread puts 2 in 1 box and 1 in the other 11, so no box has to hold more than 2.');
    expect(r.verdict).toBe('13 ≥ 13, so 13 items are enough: some box holds at least 2 ≥ 2.');
  });

  it('cards: 9 cards guarantee 3 of one suit, 8 do not', () => {
    expect(run('9', '4', '3').needed).toBe(9);
    const r = run('8', '4', '3');
    expect(r.enough).toBe(false);
    expect(r.guaranteed).toBe(2);
    expect(r.spread).toEqual([2, 2, 2, 2]);
    expect(r.tight).toBe('Putting 2 in each of the 4 boxes shows that no box has to hold more than 2.');
    expect(r.verdict).toBe('8 < 9, so 8 items are not enough: they can be spread with at most 2 in a box, and 2 < 3.');
  });

  it('100 students over 7 days', () => {
    const r = run('100', '7', '15');
    expect(r.guaranteed).toBe(15);
    expect(r.needed).toBe(99);
    expect(r.highBoxes).toBe(2);
    expect(r.spread).toEqual([15, 15, 14, 14, 14, 14, 14]);
    expect(r.spread.reduce((a, b) => a + b, 0)).toBe(100);
  });

  it('agrees with brute force for small n and k', () => {
    for (let n = 1; n <= 9; n++)
      for (let k = 1; k <= 4; k++) {
        const res = solvePigeonhole({ n, k, r: 1 });
        expect(res.guaranteed).toBe(bruteMinMax(n, k));
        for (let r = 1; r <= 5; r++) {
          // needed is the least n whose forced maximum reaches r.
          const s = solvePigeonhole({ n, k, r });
          expect(s.enough).toBe(bruteMinMax(n, k) >= r);
          let least = 1;
          while (bruteMinMax(least, k) < r) least++;
          expect(s.needed).toBe(least);
        }
      }
  });

  it('the spread always adds up when every box is drawn', () => {
    for (const [n, k] of [[17, 5], [20, 20], [3, 8], [1000, 13]] as const) {
      const r = solvePigeonhole({ n, k, r: 2 });
      expect(r.spread.reduce((a, b) => a + b, 0)).toBe(n);
      expect(Math.max(...r.spread)).toBe(r.guaranteed);
    }
  });

  it('edge cases: one box, more boxes than items, r = 1, big numbers', () => {
    expect(run('5', '1', '5').guaranteed).toBe(5);
    expect(run('5', '1', '5').answer).toContain('into 1 box,');
    const few = run('3', '8', '2');
    expect(few.guaranteed).toBe(1);
    expect(few.tight).toBe('The even spread puts 1 in 3 boxes and 0 in the other 5, so no box has to hold more than 1.');
    expect(run('1', '1', '1').needed).toBe(1);
    const big = run('100,000', '10000', '11');
    expect(big.needed).toBe(100001);
    expect(big.enough).toBe(false);
    expect(big.spread).toHaveLength(20);
    expect(big.answer).toContain('⌈100,000/10,000⌉ = 10');
  });

  it('rejects bad input with friendly messages', () => {
    expect(parsePigeonhole('0', '3', '2').error).toBe('The number of items is a whole number from 1 to 100,000.');
    expect(parsePigeonhole('2.5', '3', '2').error).toBe('The number of items is a whole number from 1 to 100,000.');
    expect(parsePigeonhole('10', '', '2').error).toBe('The number of boxes is a whole number from 1 to 10,000.');
    expect(parsePigeonhole('10', '10001', '2').error).toBe('The number of boxes is a whole number from 1 to 10,000.');
    expect(parsePigeonhole('10', '3', '0').error).toBe('The number wanted in one box is a whole number from 1 to 100,000.');
    expect(parsePigeonhole('10', '3', 'x').error).toBe('The number wanted in one box is a whole number from 1 to 100,000.');
  });
});
