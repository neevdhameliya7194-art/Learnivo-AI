import { describe, expect, it } from 'vitest';
import { analyseRecovery, analyseSerializability, type Schedule } from '../src/txn';
import { parseTwoPl, solveTwoPl, type TwoPlMode, type TwoPlResult } from '../src/twopl';

const run = (text: string, mode: TwoPlMode) => {
  const p = parseTwoPl(text, mode);
  if (!p.values) throw new Error(p.error);
  return solveTwoPl(p.values);
};

const asSchedule = (r: TwoPlResult): Schedule => {
  const ops = r.executed.map((o, i) => ({ ...o, step: i + 1 }));
  return { ops, txns: [...new Set(ops.map((o) => o.txn))], items: [...new Set(ops.flatMap((o) => (o.item ? [o.item] : [])))] };
};

/** Replays the lock events and checks no two transactions ever hold clashing locks. */
function checkLocks(r: TwoPlResult) {
  const table = new Map<string, Map<number, 'S' | 'X'>>();
  for (const e of r.events) {
    const lock = /^T(\d+) gets an? (S|X) lock on (\w+)/.exec(e.text);
    const up = /^T(\d+) upgrades its lock on (\w+)/.exec(e.text);
    const un = /^T(\d+) unlocks (\w+)/.exec(e.text);
    if (lock) {
      const m = table.get(lock[3]!) ?? new Map();
      m.set(Number(lock[1]), lock[2] as 'S' | 'X');
      table.set(lock[3]!, m);
    } else if (up) table.get(up[2]!)!.set(Number(up[1]), 'X');
    else if (un) table.get(un[2]!)!.delete(Number(un[1]));
    else if (e.kind === 'end') for (const m of table.values()) m.delete(e.txn);
    for (const m of table.values()) if (m.size > 1) expect([...m.values()].every((x) => x === 'S')).toBe(true);
  }
}

describe('Two-phase locking', () => {
  it('strict 2PL makes T2 wait for T1 to commit', () => {
    const r = run('R1(A) W1(A) R2(A) W2(A) R1(B) W1(B) R2(B) W2(B) C1 C2', 'strict');
    expect(r.answer).toBe('Strict 2PL: all 10 steps ran with 1 wait.');
    expect(r.executed.map((o) => o.text)).toEqual(['R1(A)', 'W1(A)', 'R1(B)', 'W1(B)', 'Commit T1', 'R2(A)', 'W2(A)', 'R2(B)', 'W2(B)', 'Commit T2']);
    expect(r.events[4]!.text).toBe('T2 wants an S lock on A for R2(A) but T1 holds an X lock: T2 waits');
  });

  it('basic 2PL releases before commit, so T2 reads uncommitted data', () => {
    const r = run('R1(A) W1(A) R2(A) W2(A) R1(B) W1(B) R2(B) W2(B) C1 C2', 'basic');
    expect(r.executed.map((o) => o.text).slice(4, 6)).toEqual(['R2(A)', 'W2(A)']);
    expect(r.events[9]!.text).toBe('T1 unlocks A (it holds every lock it needs and no longer uses A)');
    expect(analyseRecovery(asSchedule(r)).strict).toBe(false);
    expect(analyseSerializability(asSchedule(r)).conflictSerializable).toBe(true);
  });

  it('deadlocks are found from the wait-for graph', () => {
    const r = run('R1(A) R2(B) W1(B) W2(A) C1 C2', 'strict');
    expect(r.deadlock).toEqual([2, 1, 2]);
    expect(r.answer).toBe('Strict 2PL: deadlock (T2 → T1 → T2) after 2 operations.');
    expect(r.events.at(-1)!.text).toContain('Deadlock: T2 waits for T1, T1 waits for T2.');
    // Two readers that both want to upgrade also deadlock.
    expect(run('R1(A) R2(A) W1(A) W2(A) C1 C2', 'rigorous').deadlock).toEqual([2, 1, 2]);
  });

  it('a lock holder that never commits leaves the other waiting; rigorous never unlocks early', () => {
    const r = run('W1(A) R2(A) C2', 'strict');
    expect(r.stuck).toEqual([2]);
    expect(r.answer).toBe('Strict 2PL: T2 still waiting at the end.');
    const g = run('R1(A) R2(A) R3(B) W1(B) C3 C1 C2', 'rigorous');
    expect(g.events.some((e) => e.kind === 'unlock')).toBe(false);
    expect(run('R1(A) R2(A) R3(B) W1(B) C3 C1 C2', 'basic').events.filter((e) => e.kind === 'unlock')).toHaveLength(4);
  });

  it('on random schedules: two phases, no clashing locks, serializable results, strict ones are strict', () => {
    let seed = 17;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    let finished = 0;
    for (let t = 0; t < 400; t++) {
      const n = 2 + Math.floor(rnd() * 2);
      const progs = Array.from({ length: n }, (_, i) => [...Array.from({ length: 1 + Math.floor(rnd() * 3) }, () => `${rnd() < 0.5 ? 'R' : 'W'}${i + 1}(${'ABC'[Math.floor(rnd() * 3)]})`), `C${i + 1}`]);
      const ops: string[] = [];
      while (progs.some((p) => p.length)) {
        const live = progs.filter((p) => p.length);
        ops.push(live[Math.floor(rnd() * live.length)]!.shift()!);
      }
      const mode = (['basic', 'strict', 'rigorous'] as const)[t % 3]!;
      const r = run(ops.join(' '), mode);
      checkLocks(r);
      // Two-phase: no lock or upgrade after a transaction's first unlock.
      for (const tx of r.schedule.txns) {
        const ev = r.events.filter((e) => e.txn === tx);
        const first = ev.findIndex((e) => e.kind === 'unlock');
        if (first >= 0) expect(ev.slice(first).some((e) => e.kind === 'lock' || e.kind === 'upgrade')).toBe(false);
      }
      // Each transaction's operations run in its own order.
      for (const tx of r.schedule.txns) {
        const mine = r.executed.filter((o) => o.txn === tx).map((o) => o.text);
        expect(mine).toEqual(r.schedule.ops.filter((o) => o.txn === tx).map((o) => o.text).slice(0, mine.length));
      }
      if (!r.deadlock && !r.stuck.length) {
        finished++;
        expect(r.executed).toHaveLength(r.schedule.ops.length);
        const s = asSchedule(r);
        expect(analyseSerializability(s).conflictSerializable).toBe(true);
        if (mode !== 'basic') expect(analyseRecovery(s).strict).toBe(true);
      }
    }
    expect(finished).toBeGreaterThan(150);
  });

  it('clear mistakes', () => {
    expect(parseTwoPl('', 'strict').error).toBe('Type a schedule, for example R1(A) W1(A) R2(A) W2(A) C1 C2.');
    expect(parseTwoPl('R1(A) X2', 'strict').error).toBe('"X2" is not an operation. Write a read as R1(A), a write as W2(B), a commit as C1 and an abort as A1.');
    expect(parseTwoPl('C1 R1(A)', 'strict').error).toBe('T1 has already committed (step 1), so R1(A) cannot come after it.');
  });
});
