import { describe, expect, it } from 'vitest';
import { checkMutex, MUTEX_ALGOS, mutexLine, parsePeterson, solvePeterson, type MutexAlgo } from '../src/peterson';

const run = (...a: Parameters<typeof parsePeterson>) => {
  const p = parsePeterson(...a);
  if (!p.values) throw new Error(p.error);
  return solvePeterson(p.values);
};

const ALGOS = Object.keys(MUTEX_ALGOS) as MutexAlgo[];

describe("Peterson's algorithm and failed attempts", () => {
  it('Peterson: both want in, the one who set turn last waits; leaving lets the other in', () => {
    const r = run('peterson', 'P0 P0 P1 P1 P0 P1 P0 P1 P0 P1', '0');
    expect(r.rows[5]!.note).toBe('P1 sets turn = 0, giving way to P0.');
    expect(r.rows[6]!.note).toBe('P0 tests flag[1] && turn == 1 is false (flag[1] = true, turn = 0), so it enters the critical section.');
    expect(r.rows[7]!.note).toBe('P1 tests flag[0] && turn == 0 is true (flag[0] = true, turn = 0), so it busy-waits.');
    expect(r.rows[8]!.note).toBe('P0 leaves the critical section and sets flag[0] = false.');
    expect(r.rows[9]!.note).toBe('P1 tests flag[0] && turn == 0 is false (flag[0] = false, turn = 0), so it enters the critical section.');
    expect(r.answer).toBe('P0 entered the critical section 1 time and P1 1 time, with 1 busy-wait step. No problem in this run.');
    expect(r.rows[7]!.line).toBe('while (flag[0] && turn == 0) wait');
  });

  it('setting both flags first deadlocks', () => {
    const r = run('flags', 'P0 P0 P1 P1 P0 P1', '0');
    expect(r.rows[3]!.note).toBe('P1 sets flag[1] = true. Both processes now wait for each other for ever: deadlock.');
    expect(r.answer).toBe('P0 entered the critical section 0 times and P1 0 times, with 2 busy-wait steps. Problems: deadlock from step 4.');
  });

  it('testing before setting lets both in', () => {
    const r = run('testset', '0 1 0 1 0 1', '0');
    expect(r.rows[5]!.note).toBe('P1 sets flag[1] = true. It is now in the critical section. Both processes are in the critical section: mutual exclusion is broken!');
    expect(r.bothInside).toBe(6);
  });

  it('strict alternation makes a process wait while the other is not trying', () => {
    const r = run('turn', 'P0 P0 P0 P0 P0', '0');
    expect(r.rows[2]!.note).toBe('P0 leaves the critical section and sets turn = 1.');
    expect(r.rows[4]!.note).toBe('P0 tests turn != 0 is true (turn = 1), so it busy-waits. P1 is not even trying, yet P0 must wait: progress is violated.');
    expect(r.answer).toBe('P0 entered the critical section 1 time and P1 0 times, with 1 busy-wait step. Problems: a needless wait at step 5.');
  });

  it('the state-space search gives the textbook verdicts', () => {
    const v = (a: MutexAlgo) => {
      const c = checkMutex(a);
      return [c.mutualExclusion, c.deadlockFree, c.progress];
    };
    expect(v('peterson')).toEqual([true, true, true]);
    expect(v('flags')).toEqual([true, false, true]);
    expect(v('testset')).toEqual([false, true, true]);
    expect(v('turn')).toEqual([true, true, false]);
    expect(checkMutex('peterson').states).toBe(34);
  });

  it('agrees with trying every order of up to 8 steps', () => {
    for (const a of ALGOS) {
      const c = checkMutex(a);
      let me = false;
      let dl = false;
      let pr = false;
      for (let len = 1; len <= 8; len++)
        for (let bits = 0; bits < 1 << len; bits++)
          for (const turn of [0, 1] as const) {
            const steps = Array.from({ length: len }, (_, k) => ((bits >> k) & 1) as 0 | 1);
            const r = solvePeterson({ algo: a, steps, turn });
            me ||= r.bothInside > 0;
            dl ||= r.deadlock > 0;
            pr ||= r.needlessWait > 0;
            expect(r.entries[0] + r.entries[1]).toBeLessThanOrEqual(len);
          }
      expect([!me, !dl, !pr]).toEqual([c.mutualExclusion, c.deadlockFree, c.progress]);
    }
  });

  it('fills i and j into the code lines', () => {
    expect(mutexLine('peterson', 2, 1)).toBe('turn = 0');
    expect(mutexLine('turn', 1, 1)).toBe('while (turn != 1) wait');
    expect(mutexLine('turn', 2, 0)).toBe('critical section; turn = 1');
  });

  it('clear mistakes', () => {
    expect(parsePeterson('peterson', ' ', '0').error).toBe('Type the order the processes run in, such as P0 P1 P0 P1.');
    expect(parsePeterson('peterson', 'P0 P2', '0').error).toBe('"P2" is not a process. Use P0 and P1 (or just 0 and 1).');
    expect(parsePeterson('peterson', Array(41).fill('P0').join(' '), '0').error).toBe('Use at most 40 steps.');
    expect(parsePeterson('peterson', 'P0', '2').error).toBe('turn starts as 0 or 1.');
    expect(parsePeterson('peterson', 'p1, 0', 'P1').values).toEqual({ algo: 'peterson', steps: [1, 0], turn: 1 });
  });
});
