import { describe, expect, it } from 'vitest';
import { compareDeadPrev, parseDeadPrev, solveDeadPrev, type DeadPrevScheme } from '../src/deadprev';

const run = (scheme: DeadPrevScheme, order: string, steps: string) => {
  const p = parseDeadPrev(scheme, order, steps);
  if (!p.values) throw new Error(p.error);
  return compareDeadPrev(p.values);
};

describe('Wait-die and wound-wait', () => {
  it('the classic deadlock is broken by both schemes', () => {
    const wd = run('wait-die', 'T1 T2', 'X1(A) X2(B) X1(B) X2(A) C1 C2');
    expect(wd.rows[2]!.note).toBe('T1 (ts 1) is older than T2 (ts 2), so it waits for B.');
    expect(wd.rows[3]!.note).toBe('T2 is rolled back (it is younger than T1 (ts 1), which holds A, so it dies) and releases its locks. T1\'s waiting request X(B) is now granted.');
    expect(wd.rows[3]!.locks).toBe('A: X(T1); B: X(T1)');
    expect(wd.answer).toBe('Wait-die: T2 is rolled back; T1 commits.');
    expect(wd.rows[5]!.note).toBe('T2 was rolled back, so this step is skipped (it restarts later with its old timestamp).');
    const ww = run('wound-wait', 'T1 T2', 'X1(A) X2(B) X1(B) X2(A) C1 C2');
    expect(ww.rows[2]!.note).toBe('T2 is rolled back (wounded by the older T1 (ts 1), which wants B) and releases its locks. T1 gets an exclusive lock on B.');
    expect(ww.answer).toBe('Wound-wait: T2 is rolled back; T1 commits.');
    expect(ww.otherAborted).toEqual(['T2']);
  });

  it('an older requester waits under wait-die but wounds under wound-wait', () => {
    const wd = run('wait-die', 'T1 T2 T3', 'X2(A) X1(A) X3(A) C2 C1');
    expect(wd.rows.map((r) => r.status)).toEqual([
      { T1: 'active', T2: 'active', T3: 'active' },
      { T1: 'waiting', T2: 'active', T3: 'active' },
      { T1: 'waiting', T2: 'active', T3: 'aborted' },
      { T1: 'active', T2: 'committed', T3: 'aborted' },
      { T1: 'committed', T2: 'committed', T3: 'aborted' },
    ]);
    expect(wd.answer).toBe('Wait-die: T3 is rolled back; T1 and T2 commit.');
    const ww = run('wound-wait', 'T1 T2 T3', 'X2(A) X1(A) X3(A) C2 C1');
    expect(ww.rows[1]!.locks).toBe('A: X(T1)');
    expect(ww.rows[2]!.note).toBe('T3 (ts 3) is younger than T1 (ts 1), so it waits for A.');
    expect(ww.answer).toBe('Wound-wait: T2 is rolled back; T1 commits; T3 has not committed yet.');
    expect(ww.otherAborted).toEqual(['T3']);
  });

  it('the age order, not the number, decides; shared locks share; upgrades', () => {
    const r = run('wait-die', 'T3 T1', 'S1(A) S3(A) X3(A) C1 C3');
    expect(r.rows[1]!.locks).toBe('A: S(T1, T3)');
    expect(r.rows[2]!.note).toBe('T3 (ts 1) is older than T1 (ts 2), so it waits for A.');
    expect(r.rows[3]!.note).toBe('T1 commits and releases all its locks. T3\'s waiting request X(A) is now granted.');
    expect(r.answer).toBe('Wait-die: no transaction is rolled back; T3 and T1 commit.');
    const up = run('wound-wait', 'T1', 'S1(A) X1(A) S1(A)');
    expect(up.rows[1]!.note).toBe('T1 gets an exclusive lock on A (upgraded from shared).');
    expect(up.rows[2]!.note).toBe('T1 already holds an exclusive lock on A.');
  });

  it('on random schedules waits only point the allowed way and never form a cycle', () => {
    let seed = 17;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 400; t++) {
      const n = 2 + Math.floor(rnd() * 4);
      const steps: string[] = [];
      for (let k = 0; k < 6 + Math.floor(rnd() * 14); k++) {
        const tx = 1 + Math.floor(rnd() * n);
        const u = rnd();
        steps.push(u < 0.15 ? `C${tx}` : `${u < 0.55 ? 'S' : 'X'}${tx}(${'ABC'[Math.floor(rnd() * 3)]})`);
      }
      const used = [...new Set(steps.map((s) => Number(s.match(/\d+/)![0])))];
      const order = used.sort(() => rnd() - 0.5).map((x) => `T${x}`);
      for (const scheme of ['wait-die', 'wound-wait'] as const) {
        const r = solveDeadPrev(parseDeadPrev(scheme, order.join(' '), steps.join(' ')).values!);
        const ts = (x: string) => order.indexOf(x);
        for (const row of r.rows) {
          for (const w of row.waits) {
            expect(w.to.length).toBeGreaterThan(0);
            for (const h of w.to) expect(scheme === 'wait-die' ? ts(w.from) < ts(h) : ts(w.from) > ts(h)).toBe(true);
          }
          // Nobody who is finished or rolled back still holds a lock.
          for (const [tx, st] of Object.entries(row.status)) if (st === 'aborted' || st === 'committed') expect(row.locks.includes(`${tx},`) || row.locks.includes(`${tx})`)).toBe(false);
        }
      }
    }
  });

  it('clear mistakes', () => {
    expect(parseDeadPrev('wait-die', 'T1', '').error).toBe('Type the steps, such as S1(A) X2(A) C1 C2.');
    expect(parseDeadPrev('wait-die', 'T1', 'R1(A)').error).toBe('"R1(A)" is not a step. Write S1(A) for a shared lock, X1(A) for an exclusive lock, C1 for a commit.');
    expect(parseDeadPrev('wait-die', 'T1', 'S1(A) '.repeat(31)).error).toBe('Use at most 30 steps.');
    expect(parseDeadPrev('wait-die', '1 2 3 4 5 6 7', 'C1 C2 C3 C4 C5 C6 C7').error).toBe('Use at most 6 transactions.');
    expect(parseDeadPrev('wait-die', 'T1 x', 'C1').error).toBe('"x" is not a transaction. List them oldest first, such as T1 T2 T3.');
    expect(parseDeadPrev('wait-die', 'T1 1', 'C1').error).toBe('T1 is listed twice in the age order.');
    expect(parseDeadPrev('wait-die', 'T1 T2', 'C1').error).toBe('T2 is in the age order but has no steps.');
    expect(parseDeadPrev('wait-die', 'T1', 'C1 C2').error).toBe('Put T2 in the age order too (oldest first).');
    expect(parseDeadPrev('wound-wait', '2, 1', 's1(a) x2(a) c1 c2').values?.order).toEqual(['T2', 'T1']);
  });
});
