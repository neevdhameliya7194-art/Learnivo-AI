import { describe, expect, it } from 'vitest';
import { parsePrefix, prefixCost, PREFIX_NETS, prefixStages, solvePrefix } from '../src/prefixadd';

const base = { a: '181', b: '75', cin: 0 as 0 | 1, bits: 8 as 4 | 8 | 16, net: 'kogge' as const };

describe('parallel-prefix adders', () => {
  it('cells, stages and load of the known networks', () => {
    // Kogge–Stone n·log₂n − n + 1; Sklansky n/2·log₂n; Brent–Kung 2n − 2 − log₂n in 2·log₂n − 1 stages
    for (const n of [4, 8, 16]) {
      const l = Math.log2(n);
      expect(prefixCost('kogge', n)).toEqual({ cells: n * l - n + 1, stages: l, fan: 2 });
      expect(prefixCost('sklansky', n)).toEqual({ cells: (n / 2) * l, stages: l, fan: n / 2 });
      expect(prefixCost('brent', n)).toMatchObject({ cells: 2 * n - 2 - l, stages: 2 * l - 1 });
      expect(prefixCost('serial', n)).toEqual({ cells: n - 1, stages: n - 1, fan: 1 });
    }
    expect(prefixStages('brent', 8)).toEqual([
      [{ at: 1, from: 0 }, { at: 3, from: 2 }, { at: 5, from: 4 }, { at: 7, from: 6 }],
      [{ at: 3, from: 1 }, { at: 7, from: 5 }],
      [{ at: 7, from: 3 }],
      [{ at: 5, from: 3 }],
      [{ at: 2, from: 1 }, { at: 4, from: 3 }, { at: 6, from: 5 }],
    ]);
  });

  it('groups always touch, end at bit 0 and never read a cell of the same stage', () => {
    for (const { id } of PREFIX_NETS) {
      for (const n of [4, 8, 16] as const) {
        const r = solvePrefix({ a: 0, b: 0, cin: 0, bits: n, net: id });
        r.stages.forEach((cells, k) => cells.forEach((c) => expect(c.from).toBe(r.rows[k]![c.at]!.low - 1)));
        expect(r.rows.at(-1)!.every((x) => x.low === 0)).toBe(true);
      }
    }
  });

  it('adds correctly: all 4-bit sums, many wider ones, and every group against its own bits', () => {
    for (const { id } of PREFIX_NETS) {
      for (let a = 0; a < 16; a++) for (let b = 0; b < 16; b++) for (const cin of [0, 1] as const) expect(solvePrefix({ a, b, cin, bits: 4, net: id }).total).toBe(a + b + cin);
      let seed = 17;
      const int = (n: number) => (seed = (seed * 16807) % 2147483647) % n;
      for (let t = 0; t < 200; t++) {
        const bits = t % 2 ? 8 : 16;
        const [a, b, cin] = [int(2 ** bits), int(2 ** bits), int(2) as 0 | 1];
        const r = solvePrefix({ a, b, cin, bits, net: id });
        expect(r.total).toBe(a + b + cin);
        for (const row of r.rows) {
          row.forEach((x, i) => {
            const w = 2 ** (i - x.low + 1);
            const part = (v: number) => Math.floor(v / 2 ** x.low) % w;
            const s = part(a) + part(b) + (x.low === 0 ? cin : 0);
            expect(x.g).toBe(s >= w ? 1 : 0);
            if (x.low > 0) expect(x.p).toBe(s === w - 1 ? 1 : 0);
          });
        }
      }
    }
  });

  it('text and mistakes', () => {
    const r = solvePrefix(parsePrefix(base).values!);
    expect(r.answer).toBe('181 + 75 = 256. All carries are known after 3 stages with 17 cells.');
    expect(r.sum).toBe(0);
    expect(r.steps).toHaveLength(5);
    expect(r.steps[1]!.note).toBe('Stage 1: 7 cells at the same time. For example [7:7] and [6:6] give [7:6] with G = 0, P = 1. 2 of 8 carries are known.');
    expect(solvePrefix({ ...r.input, net: 'brent' }).steps[3]!.note).toBe('Stage 3: 1 cell. [7:4] and [3:0] give [7:0] with G = 1, P = 0. 4 of 8 carries are known.');
    expect(parsePrefix({ ...base, a: '256' }).error).toBe('a must be a whole number from 0 to 255 (8 bits).');
    expect(parsePrefix({ ...base, b: '1.5' }).error).toBe('b must be a whole number from 0 to 255 (8 bits).');
    expect(parsePrefix({ ...base, b: '16', bits: 4 }).error).toBe('a must be a whole number from 0 to 15 (4 bits).');
  });
});
