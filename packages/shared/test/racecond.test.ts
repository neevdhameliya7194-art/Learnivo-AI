import { describe, expect, it } from 'vitest';
import { parseRace, raceOutcomes, raceSerial, solveRace, type RaceOp } from '../src/racecond';

const form = { start: '5', ops: '+1 -1', schedule: 'T1 T1 T2 T2 T1 T2', lock: false };
const run = (f: Partial<typeof form> = {}) => {
  const p = parseRace({ ...form, ...f });
  if (!p.values) throw new Error(p.error);
  return solveRace(p.values);
};

describe('Race condition on a shared variable', () => {
  it('the textbook counter++ and counter−− example: 4, 5 or 6', () => {
    const r = run();
    expect(r.final).toBe(4);
    expect(r.outcomes.map((o) => o.value)).toEqual([4, 5, 6]);
    expect(r.outcomes.map((o) => o.serial)).toEqual([false, true, false]);
    // Only the interleavings where one thread's load follows the other's store are right: 2 of C(6, 3) = 20.
    expect([r.total, r.wrong]).toEqual([20, 18]);
    expect(r.rows[5]!.note).toBe('T2 stores 4 in x. x was changed to 6 after T2 loaded it, and that change is now lost.');
    expect(r.answer).toBe('This schedule ends with x = 4. One thread at a time gives 5, so it is wrong: an update was lost.');
  });

  it('counts every interleaving exactly, against listing them all', () => {
    const f = (v: number, o: RaceOp) => (o.op === '+' ? v + o.k : o.op === '-' ? v - o.k : v * o.k);
    const cases: RaceOp[][] = [[{ op: '+', k: 1 }, { op: '*', k: 2 }], [{ op: '+', k: 1 }, { op: '+', k: 1 }, { op: '+', k: 1 }], [{ op: '-', k: 3 }, { op: '*', k: 2 }, { op: '+', k: 7 }]];
    for (const ops of cases) {
      const found = new Map<number, number>();
      const list = (left: number[], order: number[]) => {
        if (left.every((n) => n === 0)) {
          let x = 10;
          const reg = ops.map(() => 0);
          const pc = ops.map(() => 0);
          for (const i of order) {
            if (pc[i] === 0) reg[i] = x;
            else if (pc[i] === 1) reg[i] = f(reg[i]!, ops[i]!);
            else x = reg[i]!;
            pc[i]!++;
          }
          found.set(x, (found.get(x) ?? 0) + 1);
          // The step-by-step run of the same order ends the same way.
          const s = solveRace({ start: 10, ops, schedule: order, lock: false });
          expect(s.final).toBe(x);
          // With no lost update the result is always one a serial order gives.
          if (!s.lost) expect(s.correct).toBe(true);
          return;
        }
        left.forEach((n, i) => n && list(left.map((v, j) => (j === i ? v - 1 : v)), [...order, i]));
      };
      list(ops.map(() => 3), []);
      const mine = raceOutcomes(10, ops);
      expect([...mine].sort((a, b) => a[0] - b[0])).toEqual([...found].sort((a, b) => a[0] - b[0]));
    }
  });

  it('four threads: 12!/(3!)⁴ interleavings, and n increments end between 1 and n', () => {
    const r = run({ start: '0', ops: '+1 +1 +1 +1', schedule: '' });
    expect(r.total).toBe(369600);
    expect(r.outcomes.map((o) => o.value)).toEqual([1, 2, 3, 4]);
    expect(r.outcomes.at(-1)!.ways).toBe(24);
    expect(r.final).toBe(4);
  });

  it('with a lock every schedule gives a serial result', () => {
    let seed = 9;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 200; t++) {
      const n = 2 + Math.floor(rnd() * 3);
      const ops = Array.from({ length: n }, (): RaceOp => ({ op: (['+', '-', '*'] as const)[Math.floor(rnd() * 3)]!, k: Math.floor(rnd() * 9) }));
      const schedule = Array.from({ length: 15 }, () => Math.floor(rnd() * n));
      const r = solveRace({ start: 7, ops, schedule, lock: true });
      expect(raceSerial(7, ops).has(r.final)).toBe(true);
      expect(r.lost).toBe(0);
      expect(r.rows.filter((q) => q.action === 'store')).toHaveLength(n);
    }
    const w = run({ lock: true });
    expect(w.rows[2]!.note).toBe('T2 wants the lock, but T1 holds it. T2 waits.');
    expect(w.final).toBe(5);
  });

  it('turns after a thread has finished do nothing', () => {
    const r = run({ schedule: '1 1 1 1' });
    expect(r.rows[3]!.note).toBe('T1 has already finished, so this turn does nothing.');
    expect(r.rows).toHaveLength(7);
    expect(r.answer).toBe('This schedule ends with x = 5. One thread at a time gives 5, so it is a correct result.');
    expect(run({ start: '1', ops: '+1 *2', schedule: '' }).answer).toContain('gives 3 or 4,');
  });

  it('explains every mistake', () => {
    const err = (f: Partial<typeof form>) => parseRace({ ...form, ...f }).error;
    expect(err({ start: '1.5' })).toBe('x must start as a whole number from −1000 to 1000.');
    expect(err({ ops: '+1' })).toBe('Give 2 to 4 threads, one operation each, such as +1 +1.');
    expect(err({ ops: '+1 /2' })).toBe('"/2" is not an operation. Use +, − or * and a whole number up to 999, such as +1 or *2.');
    expect(err({ schedule: 'T1 T3' })).toBe('"T3" is not one of the threads. Use T1 to T2.');
    expect(err({ schedule: '1 '.repeat(41) })).toBe('Use at most 40 turns.');
  });
});
