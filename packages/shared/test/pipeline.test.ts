import { describe, expect, it } from 'vitest';
import { amdahl, parseDelays, pipelineSpeedup, stallSpeedup, type PipelineResult, type SpeedupResult } from '../src/pipeline';

describe('pipelining numericals', () => {
  it('five stages of 10, 8, 10, 10 and 7 ns with a 1 ns latch (Hennessy and Patterson style)', () => {
    const r = pipelineSpeedup([10, 8, 10, 10, 7], 1, 100) as SpeedupResult;
    expect(r.cycle).toBe(11);
    expect(r.unpipelined).toBe(4500);
    expect(r.pipelinedTotal).toBe(104 * 11);
    expect(r.speedup).toBeCloseTo(4500 / 1144, 10);
    expect(r.limit).toBeCloseTo(45 / 11, 10);
    expect(r.answer).toBe('Speedup = 3.934');
  });
  it('equal stages and no latch approach a speedup of k', () => {
    const r = pipelineSpeedup([2, 2, 2, 2], 0, 1_000_000) as SpeedupResult;
    expect(r.speedup).toBeGreaterThan(3.9999);
    expect(r.speedup).toBeLessThan(4);
    expect(r.efficiency).toBeCloseTo(r.speedup / 4, 12);
    // One instruction gains nothing.
    expect((pipelineSpeedup([2, 2, 2, 2], 0, 1) as SpeedupResult).speedup).toBe(1);
  });
  it('speedup rises with the number of instructions and never passes the limit', () => {
    let last = 0;
    for (const n of [1, 2, 5, 10, 100, 10000]) {
      const r = pipelineSpeedup([5, 9, 4, 7], 0.5, n) as SpeedupResult;
      expect(r.speedup).toBeGreaterThan(last);
      expect(r.speedup).toBeLessThan(r.limit);
      last = r.speedup;
    }
  });
  it('stalls: 20% branches with a 3-cycle penalty on 5 stages', () => {
    const r = stallSpeedup(5, 20, 3) as PipelineResult;
    expect(r.answer).toBe('Average CPI = 1.6; speedup over no pipeline = 3.125');
    expect((stallSpeedup(5, 0, 3) as PipelineResult).value).toBe(5);
  });
  it("Amdahl's law", () => {
    expect((amdahl(40, 10) as PipelineResult).value).toBe(1.563); // 1 / (0.6 + 0.04)
    expect((amdahl(90, 1e9) as PipelineResult).value).toBe(10);
    expect((amdahl(100, 8) as PipelineResult).value).toBe(8);
    expect((amdahl(50, 0.5) as { error: string }).error).toMatch(/1 or more/);
  });
  it('reads stage delays and explains mistakes', () => {
    expect(parseDelays('10, 8 10;7').delays).toEqual([10, 8, 10, 7]);
    expect(parseDelays('10').error).toMatch(/at least 2 stages/);
    expect(parseDelays('10, x').error).toBe('"x" is not a stage delay. Use positive numbers in nanoseconds.');
    expect((pipelineSpeedup([1, 2], 0, 0) as { error: string }).error).toMatch(/number of instructions/);
  });
});
