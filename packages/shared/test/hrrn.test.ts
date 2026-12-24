import { describe, expect, it } from 'vitest';
import { parseHrrn, solveHrrn, type HrrnProc } from '../src/hrrn';

const run = (t: string) => {
  const p = parseHrrn(t);
  if (!p.values) throw new Error(p.error);
  return solveHrrn(p.values);
};

describe('Highest Response Ratio Next', () => {
  it('the textbook five-process example', () => {
    const r = run('A:0,3 B:2,6 C:4,4 D:6,5 E:8,2');
    expect(r.run.finish).toEqual([3, 9, 13, 20, 15]);
    expect(r.answer).toBe('HRRN runs A, B, C, E, D. Mean waiting time 4, mean turnaround time 8.');
    expect(r.fcfs.meanTurnaround).toBeCloseTo(8.6, 12);
    expect(r.sjf.meanTurnaround).toBeCloseTo(7.6, 12);
    expect(r.steps[3]!.note).toBe('Time 13: D (7 + 5)/5 = 2.4, E (5 + 2)/2 = 3.5. E is highest and runs until 15.');
  });

  it('a long job does not starve behind a stream of short ones', () => {
    const r = run('L:0,3 X:1,6 S1:2,2 S2:4,2 S3:6,2 S4:8,2 S5:10,2 S6:12,2');
    expect(r.run.waiting[1]).toBe(4);
    expect(r.sjf.waiting[1]).toBe(14);
  });

  it('idle time and ties', () => {
    const r = run('A:5,2 B:0,2 C:5,2');
    expect(r.run.bars).toEqual([
      { name: 'B', start: 0, end: 2 },
      { name: 'A', start: 5, end: 7 },
      { name: 'C', start: 7, end: 9 },
    ]);
    expect(r.steps[1]!.note).toBe('Time 5: A (0 + 2)/2 = 1, C (0 + 2)/2 = 1. A tie, so the earlier arrival, A, runs until 7.');
  });

  it('matches a tick-by-tick simulation on 300 random inputs', () => {
    let seed = 21;
    const rnd = (n: number) => Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * n);
    for (let k = 0; k < 300; k++) {
      const procs: HrrnProc[] = Array.from({ length: 1 + rnd(7) }, (_, i) => ({ name: `P${i}`, arrival: rnd(20), burst: 1 + rnd(9) }));
      const r = solveHrrn(procs);
      const done: Record<string, number> = {};
      let cur: HrrnProc | null = null;
      let left = 0;
      for (let t = 0; Object.keys(done).length < procs.length; t++) {
        if (cur && left === 0) {
          done[cur.name] = t;
          cur = null;
        }
        if (!cur) {
          const ready = procs.filter((p) => p.arrival <= t && !(p.name in done));
          // Compare ratios as fractions, so rounding plays no part.
          ready.sort((a, b) => (t - b.arrival + b.burst) * a.burst - (t - a.arrival + a.burst) * b.burst || a.arrival - b.arrival || procs.indexOf(a) - procs.indexOf(b));
          if (ready[0]) [cur, left] = [ready[0], ready[0].burst];
        }
        if (cur) left--;
      }
      expect(procs.map((p) => done[p.name])).toEqual(r.run.finish);
      expect(Math.min(...r.run.waiting)).toBeGreaterThanOrEqual(0);
    }
  });

  it('clear mistakes', () => {
    expect(parseHrrn('').error).toBe('Type each process as name:arrival,burst, such as A:0,3 B:2,6.');
    expect(parseHrrn('A:0').error).toBe('"A:0" should look like A:0,3 (name, colon, arrival, comma, burst; no spaces inside).');
    expect(parseHrrn('A:0,0').error).toBe('A needs a burst of at least 1.');
    expect(parseHrrn('A:0,201').error).toBe('Times go up to 200.');
    expect(parseHrrn('A:0,1 A:1,1').error).toBe('The name A is used twice.');
    expect(parseHrrn(Array.from({ length: 9 }, (_, i) => `P${i}:0,1`).join(' ')).error).toBe('Use at most 8 processes.');
  });
});
