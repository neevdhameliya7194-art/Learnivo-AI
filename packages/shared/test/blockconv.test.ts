import { describe, expect, it } from 'vitest';
import { blockCost, circular, parseBlockConv, showBlock, solveBlockConv, type BlockConvMethod } from '../src/blockconv';

const base = { x: '1 2 −1 2 3 −2 −3 −1 1 1 2 −1', h: '1 2 3', n: '5', method: 'add' as BlockConvMethod };
const direct = (x: number[], h: number[]) => {
  const y = Array(x.length + h.length - 1).fill(0) as number[];
  x.forEach((a, i) => h.forEach((b, j) => (y[i + j]! += a * b)));
  return y;
};

describe('overlap-add and overlap-save', () => {
  it('circular convolution by hand', () => {
    // [1 2 3 4] with [1 1]: 1+4, 2+1, 3+2, 4+3
    expect(circular([1, 2, 3, 4], [1, 1])).toEqual([5, 3, 5, 7]);
  });

  it('overlap-add by hand', () => {
    const r = solveBlockConv(parseBlockConv(base).values!);
    expect([r.m, r.fresh, r.steps.length]).toEqual([3, 3, 4]);
    // 1 2 −1 with 1 2 3 = 1, 4, 6, 4, −3
    expect(r.steps[0]!.out).toEqual([1, 4, 6, 4, -3]);
    // 2 3 −2 with 1 2 3 = 2, 7, 10, 5, −6
    expect(r.steps[1]!.out).toEqual([2, 7, 10, 5, -6]);
    expect(r.steps[1]!.y.slice(0, 9)).toEqual([1, 4, 6, 6, 4, 10, 5, -6, null]);
    expect(r.steps[1]!.note).toBe('Block 2: 3 new values and 2 zeros. y[3] to y[4] get the end of block 1 added. y[3] to y[5] are final.');
    expect(r.answer).toBe('4 blocks of 5 give the 14 results, 3 new ones from each block.');
  });

  it('overlap-save by hand', () => {
    const r = solveBlockConv(parseBlockConv({ ...base, method: 'save' }).values!);
    expect(r.steps[0]!.block).toEqual([0, 0, 1, 2, -1]);
    expect(r.steps[1]!.block).toEqual([2, -1, 2, 3, -2]);
    expect(r.steps[0]!.out.slice(2)).toEqual([1, 4, 6]);
    expect(r.steps[1]!.out.slice(2)).toEqual([6, 4, 10]);
    expect(r.steps[1]!.note).toBe('Block 2: the last 2 values are used again, then 3 new values. The first 2 results are thrown away; the others are y[3] to y[5].');
    expect(r.steps).toHaveLength(5);
  });

  it('both give the ordinary convolution, and results called final never change (random)', () => {
    let seed = 5;
    const int = (n: number) => (seed = (seed * 16807) % 2147483647) % n;
    for (let t = 0; t < 1000; t++) {
      const h = Array.from({ length: 1 + int(6) }, () => int(19) - 9);
      const x = Array.from({ length: 1 + int(24) }, () => int(19) - 9);
      const n = h.length + int(17 - h.length);
      const want = direct(x, h);
      for (const method of ['add', 'save'] as const) {
        const r = solveBlockConv({ x, h, n, method });
        r.y.forEach((v, i) => expect(v).toBeCloseTo(want[i]!, 9));
        expect(r.y).toHaveLength(want.length);
        for (const s of r.steps) for (let i = 0; i < Math.min(s.ready, want.length); i++) expect(s.y[i]).toBeCloseTo(want[i]!, 9);
        for (const s of r.steps) expect(s.note).not.toMatch(/undefined|NaN/);
      }
    }
  });

  it('cost for each result', () => {
    // 4·(1024·10 + 1024)/(1024 − 255) = 45056/769
    expect(blockCost(256, 1024).blocks).toBeCloseTo(58.59, 2);
    expect(blockCost(256, 1024).direct).toBe(256);
    expect(blockCost(3, 8).blocks).toBeGreaterThan(3);
    expect(showBlock(-0.5)).toBe('−0.5');
  });

  it('mistakes', () => {
    const e = (o: Partial<typeof base>) => parseBlockConv({ ...base, ...o }).error;
    expect(e({ x: '' })).toBe('Type the values of x.');
    expect(e({ h: '1 '.repeat(7) })).toBe('Use at most 6 values for h.');
    expect(e({ x: '1 a' })).toBe('“a” in x is not a number from −99 to 99.');
    expect(e({ h: '100' })).toBe('“100” in h is not a number from −99 to 99.');
    expect(e({ n: '17' })).toBe('The block length N must be a whole number from 1 to 16.');
    expect(e({ n: '2' })).toBe('N must be at least 3, the length of h. Otherwise no result is right.');
  });
});
