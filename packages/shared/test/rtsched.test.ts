import { describe, expect, it } from 'vitest';
import { parseRtSched, rtBound, solveRtSched, type RtPolicy } from '../src/rtsched';

const run = (policy: RtPolicy, text: string) => {
  const p = parseRtSched(policy, text);
  if (!p.values) throw new Error(p.error);
  return solveRtSched(p.values);
};

describe('Real-time scheduling: RM and EDF', () => {
  it('Liu–Layland bounds match the textbook table and fall towards ln 2', () => {
    expect(rtBound(1)).toBe(1);
    expect(rtBound(2)).toBeCloseTo(0.8284, 4);
    expect(rtBound(3)).toBeCloseTo(0.7798, 4);
    expect(rtBound(4)).toBeCloseTo(0.7568, 4);
    for (let n = 1; n < 30; n++) expect(rtBound(n + 1)).toBeLessThan(rtBound(n));
    expect(rtBound(1000)).toBeCloseTo(Math.LN2, 3);
  });

  it('above the bound but schedulable by response-time analysis', () => {
    const r = run('rm', '1 4; 2 6; 3 12');
    expect(r.utilisation).toBeCloseTo(0.8333, 4);
    expect(r.hyperperiod).toBe(12);
    expect(r.responses.map((x) => x.response)).toEqual([1, 3, 10]);
    expect(r.responses[2]!.iterations).toEqual([6, 7, 9, 10]);
    expect(r.answer).toBe('U = 0.8333 is above the bound 0.7798, but response-time analysis shows RM still meets every deadline.');
    expect(r.slots.map((s) => s.run).join(',')).toBe('0,1,1,2,0,2,1,1,0,2,-1,-1');
    expect(r.misses).toEqual([]);
    expect(r.lines[4]).toBe('R(T1): 1; 1 ≤ 4, so T1 meets its deadline.');
    expect(r.lines[6]).toBe('R(T3): 6 → 7 → 9 → 10; 10 ≤ 12, so T3 meets its deadline.');
    expect(r.slots[11]!.note).toBe('t = 11: Nothing is ready, so the processor is idle.');
    expect(r.slots[4]!.note).toBe('t = 4: T1 released. T1 runs, shortest period among T1, T3; its job finishes.');
  });

  it('RM fails where EDF succeeds', () => {
    const rm = run('rm', '2 5; 4 7');
    expect(rm.responses[1]).toMatchObject({ response: null, meets: false, iterations: [6, 8] });
    expect(rm.answer).toBe('U = 0.9714 is above the bound 0.8284 and RM fails: T2 can miss its deadline. EDF would meet them all.');
    expect(rm.misses[0]).toEqual({ task: 1, deadline: 7 });
    const edf = run('edf', '2 5; 4 7');
    expect(edf.misses).toEqual([]);
    expect(edf.answer).toBe('U = 0.9714 ≤ 1, so EDF meets every deadline.');
    expect(edf.slots[5]!.note).toBe('t = 5: T1 released. T2 runs, earliest deadline (7) among T1, T2; its job finishes.');
  });

  it('under the bound and overloaded sets', () => {
    expect(run('rm', '1 4; 1 5; 2 10').answer).toBe('U = 0.65 ≤ bound 0.7798, so RM is guaranteed to meet every deadline.');
    const over = run('rm', '2 4; 3 6; 1 3');
    expect(over.utilisation).toBeCloseTo(1.3333, 4);
    expect(over.answer).toMatch(/^U = 1\.333 > 1: the processor is overloaded, and RM misses \d+ deadlines? in the hyperperiod\.$/);
    expect(run('edf', '2 4; 3 6; 1 3').answer).toMatch(/^U = 1\.333 > 1: no scheduler can meet every deadline; EDF misses \d+ in the hyperperiod\.$/);
  });

  it('simulation agrees with the tests on random task sets', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const periods = [2, 3, 4, 5, 6, 8, 10, 12, 15, 20];
    for (let k = 0; k < 300; k++) {
      const n = 1 + Math.floor(rnd() * 4);
      const tasks = Array.from({ length: n }, () => {
        const t = periods[Math.floor(rnd() * periods.length)]!;
        return `${1 + Math.floor(rnd() * Math.min(t, 4))} ${t}`;
      });
      const p = parseRtSched('rm', tasks.join('; '));
      if (!p.values) continue;
      const rm = solveRtSched(p.values);
      const edf = solveRtSched({ ...p.values, policy: 'edf' });
      // Response-time analysis is exact for synchronous release, so the RM timeline misses nothing exactly when it says so.
      expect(rm.misses.length === 0).toBe(rm.rmSchedulable);
      // EDF is optimal on one processor: no misses exactly when U ≤ 1.
      expect(edf.misses.length === 0).toBe(edf.edfSchedulable);
      // Under the Liu–Layland bound RM always passes.
      if (rm.utilisation <= rm.bound) expect(rm.rmSchedulable).toBe(true);
      // Busy time equals total demand when nothing is dropped.
      if (!edf.misses.length) expect(edf.busy).toBeCloseTo(edf.utilisation, 9);
      for (const s of rm.slots) if (s.run >= 0) expect(s.ready).toContain(s.run);
    }
  });

  it('clear mistakes', () => {
    expect(parseRtSched('rm', ' ').error).toBe('Type each task as "C T" (run time, then period), separated by semicolons, such as 1 4; 2 6.');
    expect(parseRtSched('rm', '1 2; 1 2; 1 2; 1 2; 1 2; 1 2; 1 2').error).toBe('Use at most 6 tasks.');
    expect(parseRtSched('rm', '1 4; 2').error).toBe('Task 2 ("2") needs exactly two numbers: run time C and period T.');
    expect(parseRtSched('rm', '1.5 4').error).toBe('Task 1: C and T must be whole numbers of at least 1.');
    expect(parseRtSched('rm', '1 61').error).toBe('Task 1: keep the period at 60 or less.');
    expect(parseRtSched('rm', '5 4').error).toBe('Task 1: the run time C (5) cannot be longer than its period T (4).');
    expect(parseRtSched('rm', '1 7; 1 11; 1 13').error).toBe('The hyperperiod (LCM of the periods) is over 120. Choose periods with more in common, such as 4, 6 and 12.');
  });
});
