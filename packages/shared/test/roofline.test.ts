import { describe, expect, it } from 'vitest';
import { parseRoofline, rooflineSpeed, solveRoofline } from '../src/roofline';

const base = { peak: '16', bandwidth: '16', scalar: '', kernels: 'A 1/2' };
const run = (f: Partial<typeof base>) => {
  const p = parseRoofline({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solveRoofline(p.values);
};
const error = (f: Partial<typeof base>) => parseRoofline({ ...base, ...f }).error;

describe('Roofline model', () => {
  it('finds the ridge and what limits each loop', () => {
    const r = run({ peak: '64', bandwidth: '16', kernels: 'DAXPY 2/24, Edge 4/1, MatMul 32/2' });
    expect(r.ridge).toBe(4);
    expect(r.rows.map((x) => x.bound)).toEqual(['memory', 'balanced', 'compute']);
    // DAXPY: y = a·x + y is 2 flops, with two 8-byte loads and one 8-byte store.
    expect(r.rows[0]!.roof).toBeCloseTo(16 / 12, 12);
    expect(r.rows[2]!.roof).toBe(64);
    expect(r.answer).toBe('The ridge is at 4 flops per byte. Limited by memory: DAXPY. Limited by the processor: MatMul. Exactly at the ridge: Edge.');
    expect(r.rows[0]!.note).toBe('DAXPY: 2 ÷ 24 = 0.08333 flops per byte. min(64, 16 × 0.08333 = 1.333) = 1.333 GFLOP/s. Memory is the limit. Faster arithmetic does not help; fewer bytes per flop does, up to 48 times.');
  });

  it('adds the ceiling without SIMD and the measured speed', () => {
    const r = run({ peak: '64', bandwidth: '16', scalar: '8', kernels: 'Low 1/4 @ 3, High 8/1 @ 16' });
    expect(r.rows.map((x) => x.scalarRoof)).toEqual([4, 8]);
    expect(r.rows.map((x) => x.reached)).toEqual([0.75, 0.25]);
    expect(r.rows[0]!.note).toContain('It reaches this roof even without SIMD. Measured: 3, which is 75% of the roof.');
    expect(r.rows[1]!.note).toContain('Without SIMD it stops at 8. Measured: 16, which is 25% of the roof.');
  });

  it('agrees with timing the work: arithmetic and transfers overlap, the slower one decides', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 1000; t++) {
      const [peak, bw, flops, bytes] = [1 + rnd() * 500, 1 + rnd() * 200, 1 + Math.floor(rnd() * 60), 1 + Math.floor(rnd() * 60)];
      const n = 1e9;
      const seconds = Math.max((n * flops) / (peak * 1e9), (n * bytes) / (bw * 1e9));
      const row = solveRoofline({ peak, bandwidth: bw, scalar: null, kernels: [{ name: 'x', flops, bytes, measured: null }] }).rows[0]!;
      expect(row.roof).toBeCloseTo((n * flops) / seconds / 1e9, 8);
      expect(row.roof).toBeCloseTo(rooflineSpeed(peak, bw, flops / bytes), 10);
      expect(row.bound === 'memory').toBe(flops / bytes < peak / bw);
    }
  });

  it('explains every mistake', () => {
    expect(error({ peak: '0' })).toBe('The peak speed must be above 0 and at most 1000000 GFLOP/s.');
    expect(error({ bandwidth: '' })).toBe('The memory bandwidth must be above 0 and at most 100000 GB/s.');
    expect(error({ scalar: '16' })).toBe('The speed without SIMD must be above 0 and below the peak. Leave it empty to skip it.');
    expect(error({ kernels: ' ' })).toBe('Type at least one loop, such as DAXPY 2/24.');
    expect(error({ kernels: 'a 1/1,b 1/1,c 1/1,d 1/1,e 1/1,f 1/1,g 1/1' })).toBe('Use at most 6 loops.');
    expect(error({ kernels: 'DAXPY 2' })).toContain('"DAXPY 2" is not readable.');
    expect(error({ kernels: 'Averylongname 1/2' })).toBe('Shorten the name "Averylongname" to 12 characters.');
    expect(error({ kernels: 'A 1/2, a 1/3' })).toBe('The name a is used twice.');
    expect(error({ kernels: 'A 0/2' })).toBe('A needs more than 0 flops and more than 0 bytes.');
    expect(error({ kernels: 'A 1/2000' })).toBe('A has 0.0005 flops per byte. Keep that between 0.001 and 10000.');
    expect(error({ kernels: 'A 1/2 @ 0' })).toBe('The measured speed of A must be above 0.');
    expect(error({ kernels: 'A 1/2 @ 9' })).toBe('A cannot run at 9 GFLOP/s: its roof is 8. Check the peak, the bandwidth or the byte count.');
  });
});
