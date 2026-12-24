import { describe, expect, it } from 'vitest';
import { MULTICORE_LIMITS, multicoreAmdahl, multicoreGustafson, parseMulticore, solveMulticore } from '../src/multicore';

const run = (percent: string, processors: string) => {
  const p = parseMulticore(percent, processors);
  if (!p.values) throw new Error(p.error);
  return solveMulticore(p.values);
};

describe('Multicore speedup: Amdahl and Gustafson', () => {
  it('textbook: 90% parallel on 8 processors', () => {
    const r = run('90', '8');
    expect(r.amdahl).toBeCloseTo(1 / 0.2125, 10);
    expect(r.limit).toBeCloseTo(10, 10);
    expect(r.gustafson).toBeCloseTo(7.3, 10);
    expect(r.efficiency).toBeCloseTo(0.588235, 5);
    expect(r.halfAt).toBeCloseTo(9, 10);
    expect(r.answer).toBe('With 90% of the work parallel on 8 processors, Amdahl’s law gives a speedup of 4.706 (efficiency 58.82%), and no number of processors can pass 10. For a job that grows with the machine, Gustafson’s law gives a scaled speedup of 7.3.');
    expect(r.steps).toEqual([
      'Parallel part p = 0.9, so the serial part is 1 − 0.9 = 0.1',
      'Amdahl: speedup = 1 / (0.1 + 0.9 / 8) = 1 / 0.2125 = 4.706',
      'Efficiency = speedup / processors = 4.706 / 8 = 58.82%',
      'Limit with endless processors = 1 / serial part = 1 / 0.1 = 10',
      'Gustafson: scaled speedup = 0.1 + 0.9 × 8 = 7.3',
      'Half of the limit (5) is reached with p / (1 − p) = 9 processors',
    ]);
  });

  it('well-known values: 95% parallel tops out at 20, and 50% parallel can never double', () => {
    expect(run('95', '1024').limit).toBeCloseTo(20, 10);
    expect(run('95', '1024').amdahl).toBeCloseTo(19.6357, 3);
    expect(run('50', '1024').amdahl).toBeLessThan(2);
    expect(run('50', '2').amdahl).toBeCloseTo(4 / 3, 10);
  });

  it('timing a job directly gives the same speedups', () => {
    let seed = 2026;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let t = 0; t < 400; t++) {
      const p = Math.floor(rnd() * 1001) / 1000;
      const n = 1 + Math.floor(rnd() * 1024);
      const r = solveMulticore({ parallel: p, processors: n });
      // Fixed job: 1 hour on one processor.
      const serialTime = 1 - p;
      const sharedTime = p / n;
      expect(r.amdahl).toBeCloseTo(1 / (serialTime + sharedTime), 9);
      // Scaled job: 1 hour on n processors would take serial + p × n hours on one.
      expect(r.gustafson).toBeCloseTo((serialTime + p * n) / 1, 9);
      expect(r.amdahl).toBeLessThanOrEqual(n + 1e-9);
      expect(r.amdahl).toBeLessThanOrEqual(r.limit + 1e-9);
      expect(r.gustafson).toBeGreaterThanOrEqual(r.amdahl - 1e-9);
      expect(r.efficiency).toBeLessThanOrEqual(1 + 1e-9);
      // Karp–Flatt: the serial fraction recovered from the measured speedup.
      if (n > 1) expect((1 / r.amdahl - 1 / n) / (1 - 1 / n)).toBeCloseTo(1 - p, 9);
      if (r.halfAt !== undefined) expect(multicoreAmdahl(p, r.halfAt)).toBeCloseTo(r.limit / 2, 9);
    }
  });

  it('more processors never slow the job down, and the table doubles to 1024', () => {
    const r = run('80', '4');
    expect(r.table.map((x) => x.processors)).toEqual([1, 2, 4, 8, 16, 32, 64, 128, 256, 512, 1024]);
    for (let i = 1; i < r.table.length; i++) {
      expect(r.table[i]!.amdahl).toBeGreaterThan(r.table[i - 1]!.amdahl);
      expect(r.table[i]!.gustafson).toBeGreaterThan(r.table[i - 1]!.gustafson);
    }
    expect(r.table[0]).toEqual({ processors: 1, amdahl: 1, gustafson: 1 });
    expect(r.table[2]!.amdahl).toBeCloseTo(2.5, 10);
  });

  it('edge cases: nothing parallel, everything parallel, one processor', () => {
    const none = run('0', '16');
    expect(none.amdahl).toBe(1);
    expect(none.gustafson).toBe(1);
    expect(none.halfAt).toBeUndefined();
    expect(none.answer).toBe('With 0% of the work parallel on 16 processors, Amdahl’s law gives a speedup of 1 (efficiency 6.25%), and no number of processors can pass 1. For a job that grows with the machine, Gustafson’s law gives a scaled speedup of 1.');
    const all = run('100', '16');
    expect(all.amdahl).toBe(16);
    expect(all.limit).toBe(Infinity);
    expect(all.steps[3]).toBe('Nothing is serial, so the speedup has no limit: it equals the number of processors');
    expect(all.answer).toBe('With 100% of the work parallel on 16 processors, Amdahl’s law gives a speedup of 16 (efficiency 100%), and there is no ceiling because nothing is serial. For a job that grows with the machine, Gustafson’s law gives a scaled speedup of 16.');
    expect(run('90', '1').answer).toContain('on 1 processor, Amdahl’s law gives a speedup of 1 (efficiency 100%)');
  });

  it('helpers and input forms', () => {
    expect(multicoreAmdahl(0.75, 4)).toBeCloseTo(16 / 7, 10);
    expect(multicoreGustafson(0.75, 4)).toBeCloseTo(3.25, 10);
    expect(parseMulticore(' 87.5% ', ' 12 ').values).toEqual({ parallel: 0.875, processors: 12 });
    expect(MULTICORE_LIMITS.maxProcessors).toBe(1024);
  });

  it('explains every mistake', () => {
    expect(parseMulticore('', '8').error).toBe('Type the parallel part as a percentage from 0 to 100, such as 90.');
    expect(parseMulticore('abc', '8').error).toBe('Type the parallel part as a percentage from 0 to 100, such as 90.');
    expect(parseMulticore('-5', '8').error).toBe('Type the parallel part as a percentage from 0 to 100, such as 90.');
    expect(parseMulticore('120', '8').error).toBe('Type the parallel part as a percentage from 0 to 100, such as 90.');
    expect(parseMulticore('90', '0').error).toBe('Type the number of processors as a whole number from 1 to 1024.');
    expect(parseMulticore('90', '2.5').error).toBe('Type the number of processors as a whole number from 1 to 1024.');
    expect(parseMulticore('90', '2000').error).toBe('Type the number of processors as a whole number from 1 to 1024.');
  });
});
