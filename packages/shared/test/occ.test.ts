import { describe, expect, it } from 'vitest';
import { occTest, parseOcc, solveOcc, type OccRules, type OccTxn } from '../src/occ';

const run = (text: string, rules: OccRules = 'two') => {
  const p = parseOcc(text, rules);
  if (!p.values) throw new Error(p.error);
  return solveOcc(p.values);
};

function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

describe('Optimistic concurrency control', () => {
  it('a read of an item written by an overlapping transaction rolls it back', () => {
    const r = run('T1 1 4 6 R:A,B W:A\nT2 2 7 9 R:A W:B');
    expect(r.committed).toEqual(['T1']);
    expect(r.aborted).toEqual(['T2']);
    expect(r.verdicts[0]!.text).toBe('T1 is validated first (at 4): nothing to check against, so it commits.');
    expect(r.verdicts[1]!.checks[0]!.test).toBe(0);
    expect(r.answer).toBe('T1 commits (serial order T1); T2 is rolled back. Fails against T1: T1 wrote A while T2 was reading (T2 started at 2, T1 finished at 6), so T2 may have read an old value.');
  });

  it('tests 1 and 2 let all three commit, in validation order', () => {
    const r = run('T3 6 9 10 R:A W:C\nT1 1 3 5 R:A W:A\nT2 2 6 8 R:B W:B');
    expect(r.verdicts.map((v) => v.txn.name)).toEqual(['T1', 'T2', 'T3']);
    expect(r.verdicts[2]!.checks.map((c) => c.test)).toEqual([1, 2]);
    expect(r.verdicts[2]!.checks[0]!.text).toBe('Test 1 against T1: T1 finished at 5, before T3 started at 6.');
    expect(r.verdicts[2]!.checks[1]!.text).toBe('Test 2 against T2: T2 finished at 8, before T3 validated at 9, and T2 wrote {B}, nothing T3 read.');
    expect(r.answer).toBe('All 3 transactions commit; the equivalent serial order is the validation order T1 → T2 → T3.');
  });

  it('an overlapping write phase needs test 3', () => {
    const two = run('T1 1 3 8 R:A W:A\nT2 2 5 7 R:B W:B', 'two');
    expect(two.aborted).toEqual(['T2']);
    expect(two.verdicts[1]!.checks[0]!.text).toBe('Fails against T1: T1 finishes at 8, not before T2 validates at 5 (tests 1 and 2 both need T1 to have finished).');
    const three = run('T1 1 3 8 R:A W:A\nT2 2 5 7 R:B W:B', 'three');
    expect(three.aborted).toEqual([]);
    expect(three.verdicts[1]!.checks[0]!.text).toBe('Test 3 against T1: T1 is still writing (until 8) when T2 validates at 5, but T1 writes {A}, nothing T2 reads or writes.');
    const clash = run('T1 1 3 8 R:A W:A\nT2 2 5 7 R:B W:A', 'three');
    expect(clash.verdicts[1]!.checks[0]!.text).toBe('Fails against T1: T1 is still writing (until 8) when T2 validates at 5, and both touch A.');
  });

  it('a rolled-back transaction is ignored by later ones; equal finish and start counts as test 1; empty sets', () => {
    const r = run('T1 1 3 5 R:A W:A\nT2 2 4 6 R:A W:B\nT3 3 7 9 R:B W:C');
    expect(r.committed).toEqual(['T1', 'T3']);
    expect(r.verdicts[2]!.checks.map((c) => c.other)).toEqual(['T1']);
    expect(r.answer.startsWith('T1 and T3 commit (serial order T1 → T3); T2 is rolled back.')).toBe(true);
    const eq = run('T1 1 3 5 R:A W:A\nT2 5 6 7 R:A W:A');
    expect(eq.verdicts[1]!.checks[0]!.text).toBe('Test 1 against T1: T1 finished at 5, just as T2 started at 5.');
    const ro = run('T1 1 3 3 R:A W:-\nT2 2 4 4 R: W:');
    expect(ro.verdicts[1]!.checks[0]!.test).toBe(2);
    expect(ro.verdicts[1]!.checks[0]!.text).toContain('T1 wrote ∅');
  });

  it('500 random schedules: every commit is justified pair by pair, every rollback has a reason, and test 3 only adds', () => {
    const r = seeded(17);
    const int = (a: number, b: number) => a + Math.floor(r() * (b - a + 1));
    const items = ['A', 'B', 'C', 'D'];
    const sub = () => items.filter(() => r() < 0.35);
    for (let t = 0; t < 500; t++) {
      const n = int(2, 6);
      const vals = [...new Set(Array.from({ length: 30 }, () => int(2, 40)))].slice(0, n);
      const txns: OccTxn[] = vals.map((v, i) => ({ name: `T${i + 1}`, start: int(0, v - 1), validation: v, finish: v + int(0, 6), reads: sub(), writes: sub() }));
      for (const rules of ['two', 'three'] as const) {
        const res = solveOcc({ txns, rules });
        const byName = new Map(txns.map((x) => [x.name, x]));
        const ok = (ti: OccTxn, tj: OccTxn) =>
          tj.finish <= ti.start ||
          (tj.finish < ti.validation && !tj.writes.some((x) => ti.reads.includes(x))) ||
          (rules === 'three' && tj.finish >= ti.validation && !tj.writes.some((x) => ti.reads.includes(x) || ti.writes.includes(x)));
        const committed = res.committed.map((x) => byName.get(x)!);
        for (const ti of committed) for (const tj of committed) if (tj.validation < ti.validation) expect(ok(ti, tj)).toBe(true);
        for (const name of res.aborted) {
          const ti = byName.get(name)!;
          expect(committed.some((tj) => tj.validation < ti.validation && !ok(ti, tj))).toBe(true);
        }
        expect(res.committed.length + res.aborted.length).toBe(n);
      }
      for (const ti of txns) for (const tj of txns) if (tj.validation < ti.validation && occTest(ti, tj, 'two').test > 0) expect(occTest(ti, tj, 'three').test).toBeGreaterThan(0);
    }
  });

  it('reports every mistake', () => {
    expect(parseOcc(' ', 'two').error).toBe('Type one transaction per line: name, start, validation and finish times, then R: and W: sets, such as T1 1 4 6 R:A,B W:A.');
    expect(parseOcc(Array.from({ length: 9 }, (_, i) => `T${i} ${i} ${i + 20} ${i + 30} R:A W:A`).join('\n'), 'two').error).toBe('Use at most 8 transactions.');
    expect(parseOcc('T1 1 4 R:A W:A', 'two').error).toBe('Line 1: write name, start, validation and finish times, then R: and W: sets, such as T1 1 4 6 R:A,B W:A (use R:- for an empty set).');
    expect(parseOcc('1T 1 4 6 R:A W:A', 'two').error).toBe('Line 1: a transaction name is a letter then up to 3 letters or digits, such as T1.');
    expect(parseOcc('T1 1 4 6 R:A W:A\nT1 2 5 6 R:A W:A', 'two').error).toBe('Line 2: T1 is listed twice.');
    expect(parseOcc('T1 1 4 1000 R:A W:A', 'two').error).toBe('Line 1: times go from 0 to 999.');
    expect(parseOcc('T1 4 4 6 R:A W:A', 'two').error).toBe('Line 1: T1 must start before it is validated.');
    expect(parseOcc('T1 1 4 3 R:A W:A', 'two').error).toBe('Line 1: T1 cannot finish before it is validated.');
    expect(parseOcc('T1 1 4 6 R:A W:A\nT2 2 4 6 R:A W:A', 'two').error).toBe('Line 2: T2 and T1 are both validated at 4; validation times must differ.');
    expect(parseOcc('T1 1 4 6 R:A,1 W:A', 'two').error).toBe('Line 1: read items are names such as A or X1, separated by commas.');
    expect(parseOcc('T1 1 4 6 R:A W:A,%', 'two').error).toBe('Line 1: write items are names such as A or X1, separated by commas.');
    expect(parseOcc('T1 1 4 6 R:A,B,C,D,E,F,G,H,I W:A', 'two').error).toBe('Line 1: use at most 8 read items.');
    expect(parseOcc('t1 1 4 6 r: a , b w: a,a', 'two').values!.txns[0]).toEqual({ name: 't1', start: 1, validation: 4, finish: 6, reads: ['a', 'b'], writes: ['a'] });
  });
});
