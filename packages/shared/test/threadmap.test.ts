import { describe, expect, it } from 'vitest';
import { THREADMAP_EXAMPLES, parseThreadMap, runThreads, solveThreadMap, type ThreadMapFields } from '../src/threadmap';

const base = THREADMAP_EXAMPLES[0]!.fields;
const run = (f: Partial<ThreadMapFields> = {}) => {
  const p = parseThreadMap({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solveThreadMap(p.values);
};
const err = (f: Partial<ThreadMapFields>) => parseThreadMap({ ...base, ...f }).error;
let seed = 83;
const rnd = (n: number) => Math.floor(((seed = (seed * 48271) % 2147483647) / 2147483647) * n);
const random = () => Array.from({ length: 1 + rnd(6) }, () => Array.from({ length: 1 + 2 * rnd(3) }, () => 1 + rnd(7)));
const sum = (v: number[]) => v.reduce((a, b) => a + b, 0);

describe('Thread models', () => {
  it('many-to-one: one blocked thread stops all, so the end is the sum of every time, I/O too', () => {
    expect(run().end).toBe(4 + 6 + 2 + 3 + 2 + 3 + 5);
    for (let t = 0; t < 200; t++) {
      const th = random();
      for (const cores of [1, 3]) expect(runThreads(th, 1, cores).end).toBe(sum(th.flat()));
    }
  });

  it('worked by hand: one-to-one on one core', () => {
    // T1 0–4, T2 4–7, T3 7–12; T2 is ready at 9 and T1 at 10, so T2 12–15 and T1 15–17.
    const r = run({ model: 'each' });
    expect(r.finish).toEqual([17, 15, 12]);
    expect(r.wasted).toBe(0);
  });

  it('one-to-one with a core for everyone ends with the longest thread, and never wastes a core', () => {
    for (let t = 0; t < 200; t++) {
      const th = random();
      expect(runThreads(th, th.length, th.length).end).toBe(Math.max(...th.map(sum)));
      for (const cores of [1, 2]) expect(runThreads(th, th.length, cores).wasted).toBe(0);
    }
  });

  it('every schedule is a legal one', () => {
    for (let t = 0; t < 300; t++) {
      const [th, k, cores] = [random(), 1 + rnd(4), 1 + rnd(3)];
      const r = runThreads(th, k, cores);
      th.forEach((parts, i) => {
        const mine = r.segments.filter((s) => s.thread === i);
        // The pieces follow each other without gaps, and the work is exactly what was typed.
        mine.forEach((s, j) => expect(s.from).toBe(j ? mine[j - 1]!.to : 0));
        expect(mine.at(-1)!.to).toBe(r.finish[i]);
        expect(mine.filter((s) => s.kind === 'cpu' || s.kind === 'io').map((s) => s.to - s.from)).toEqual(parts);
      });
      let wasted = 0;
      for (let now = 0; now < r.end; now++) {
        const at = (...kinds: string[]) => r.segments.filter((s) => s.from <= now && now < s.to && kinds.includes(s.kind)).length;
        expect(at('cpu')).toBeLessThanOrEqual(cores);
        expect(at('cpu', 'io')).toBeLessThanOrEqual(k);
        const waiting = at('kernel', 'core');
        // Nobody waits unless the cores or the kernel threads are used up.
        if (waiting) expect(at('cpu') === cores || at('cpu', 'io') === k).toBe(true);
        wasted += Math.min(waiting, cores - at('cpu'));
      }
      expect(r.wasted).toBe(wasted);
      const cpu = sum(th.map((p) => sum(p.filter((_, j) => j % 2 === 0))));
      expect(r.busy).toBeCloseTo((100 * cpu) / (cores * r.end), 9);
    }
  });

  it('a pool as large as the number of threads is one-to-one; a pool of 1 is many-to-one', () => {
    const r = run({ model: 'pool', pool: '3', cores: 2 });
    expect(r.end).toBe(run({ model: 'each', cores: 2 }).end);
    expect(run({ model: 'pool', pool: '1' }).finish).toEqual(run().finish);
  });

  it('clear mistakes', () => {
    expect(err({ threads: '' })).toBe('Type 1 to 6 threads, one on each line.');
    expect(err({ threads: '4 x 2' })).toBe('Thread 1: "x" is not a whole number from 1 to 20.');
    expect(err({ threads: '4\n4 2' })).toBe('Thread 2 must start and end with CPU time, so it needs an odd count of numbers: CPU, I/O, CPU.');
    expect(err({ threads: '1 1 1 1 1 1 1 1 1' })).toBe('Thread 1: use at most 7 numbers.');
    expect(err({ threads: '20 20 20\n20 20 21' })).toBe('Thread 2: "21" is not a whole number from 1 to 20.');
    expect(err({ threads: '20 20 20\n20 20 20\n5' })).toBe('All times together may be at most 120.');
    expect(err({ model: 'pool', pool: '9' })).toBe('The pool must have 1 to 6 kernel threads.');
  });
});
