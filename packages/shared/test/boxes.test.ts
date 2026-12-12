import { describe, expect, it } from 'vitest';
import { binomialBig, parseBoxes, partitionsExact, showBig, solveBoxes, stirlingRow, type BoxBoxes, type BoxObjects } from '../src/boxes';

const solve = (n: number, k: number, objects: BoxObjects, boxes: BoxBoxes, nonEmpty: boolean) => solveBoxes(parseBoxes(String(n), String(k), objects, boxes, nonEmpty).values!);

/** Count by brute force: every assignment of n numbered objects to k numbered boxes, then merge what the case cannot tell apart. */
function brute(n: number, k: number, objects: BoxObjects, boxes: BoxBoxes, nonEmpty: boolean): number {
  const seen = new Set<string>();
  for (let code = 0; code < k ** n; code++) {
    const groups: number[][] = Array.from({ length: k }, () => []);
    let c = code;
    for (let i = 0; i < n; i++) {
      groups[c % k]!.push(i);
      c = Math.floor(c / k);
    }
    if (nonEmpty && groups.some((g) => g.length === 0)) continue;
    const keys = groups.map((g) => (objects === 'distinct' ? g.join(',') : String(g.length)));
    if (boxes === 'identical') keys.sort();
    seen.add(keys.join('|'));
  }
  return seen.size;
}

describe('objects into boxes', () => {
  it('the eight cases for 5 objects and 3 boxes', () => {
    const r = solve(5, 3, 'distinct', 'distinct', false);
    expect(r.answer).toBe('243 ways: 5 different objects into 3 different boxes');
    expect(r.formula).toBe('kⁿ = 3^5');
    expect(r.table.map((c) => Number(c.count))).toEqual([243, 150, 41, 25, 21, 6, 5, 2]);
    expect(solve(5, 3, 'distinct', 'distinct', true).formula).toBe('k! × S(n, k) = 3! × S(5, 3) = 6 × 25');
  });

  it('textbook counts: stars and bars, Stirling numbers and partitions', () => {
    expect(solve(10, 4, 'identical', 'distinct', false).answer).toBe('286 ways: 10 identical objects into 4 different boxes');
    expect(solve(10, 4, 'identical', 'distinct', true).formula).toBe('C(n − 1, k − 1) = C(9, 3)');
    expect(solve(4, 3, 'distinct', 'identical', true).listed).toEqual(['{1}{2}{3 4}', '{1}{2 4}{3}', '{1}{2 3}{4}', '{1 4}{2}{3}', '{1 3}{2}{4}', '{1 2}{3}{4}']);
    expect(solve(4, 3, 'distinct', 'identical', false).formula).toBe('S(n, 0) + S(n, 1) + … + S(n, k), here 0 + 1 + 7 + 6');
    expect(solve(7, 3, 'identical', 'identical', true).listed).toEqual(['5 + 1 + 1', '4 + 2 + 1', '3 + 3 + 1', '3 + 2 + 2']);
    expect(stirlingRow(5).map(Number)).toEqual([0, 1, 15, 25, 10, 1]);
    // Bell numbers: all set partitions of n.
    expect(stirlingRow(5).reduce((a, b) => a + b, 0n)).toBe(52n);
    expect(stirlingRow(10).reduce((a, b) => a + b, 0n)).toBe(115975n);
    // p(n): all partitions of n.
    expect(partitionsExact(10).reduce((a, b) => a + b, 0n)).toBe(42n);
    expect(partitionsExact(50).reduce((a, b) => a + b, 0n)).toBe(204226n);
    expect(binomialBig(52, 5)).toBe(2598960n);
  });

  it('every case matches brute force for small n and k', () => {
    for (let n = 1; n <= 6; n++)
      for (let k = 1; k <= 4; k++)
        for (const objects of ['distinct', 'identical'] as const)
          for (const boxes of ['distinct', 'identical'] as const)
            for (const nonEmpty of [false, true]) {
              const r = solve(n, k, objects, boxes, nonEmpty);
              expect(Number(r.count), `${n} ${k} ${objects} ${boxes} ${nonEmpty}`).toBe(brute(n, k, objects, boxes, nonEmpty));
              if (r.listed) expect(r.listed.length).toBe(Number(r.count));
            }
  });

  it('identities: Σ S(n, j)·k!/(k − j)! = kⁿ, and more boxes than objects', () => {
    for (let n = 1; n <= 12; n++) {
      const S = stirlingRow(n);
      for (let k = 1; k <= 8; k++) {
        let sum = 0n;
        let falling = 1n;
        for (let j = 1; j <= Math.min(n, k); j++) {
          falling *= BigInt(k - j + 1);
          sum += S[j]! * falling;
        }
        expect(sum).toBe(BigInt(k) ** BigInt(n));
      }
    }
    const r = solve(2, 3, 'distinct', 'distinct', true);
    expect(r.count).toBe(0n);
    expect(r.answer).toBe('0 ways: 2 different objects into 3 different boxes, none empty (more boxes than objects, so some box must stay empty)');
    expect(solve(1, 1, 'identical', 'identical', true).answer).toBe('1 way: 1 identical object into 1 identical box, none empty');
  });

  it('large counts stay exact', () => {
    const r = solve(50, 10, 'distinct', 'distinct', false);
    expect(r.count).toBe(10n ** 50n);
    expect(showBig(r.count)).toBe('100,000,000,000,000,000,000,000,000,000,000,000,000,000,000,000,000 (51 digits)');
    expect(r.listed).toBeUndefined();
    expect(showBig(1234567n)).toBe('1,234,567');
  });

  it('parsing and mistakes', () => {
    expect(parseBoxes(' 5 ', '3', 'distinct', 'identical', true).values).toEqual({ n: 5, k: 3, objects: 'distinct', boxes: 'identical', nonEmpty: true });
    expect(parseBoxes('0', '3', 'distinct', 'distinct', false).error).toBe('Type the number of objects n as a whole number, 1 or more.');
    expect(parseBoxes('2.5', '3', 'distinct', 'distinct', false).error).toBe('Type the number of objects n as a whole number, 1 or more.');
    expect(parseBoxes('61', '3', 'distinct', 'distinct', false).error).toBe('Use at most 60 objects.');
    expect(parseBoxes('5', '', 'distinct', 'distinct', false).error).toBe('Type the number of boxes k as a whole number, 1 or more.');
    expect(parseBoxes('5', '99', 'distinct', 'distinct', false).error).toBe('Use at most 60 boxes.');
  });
});
